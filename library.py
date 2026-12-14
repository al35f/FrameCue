"""FrameCue library. One SQLite transaction per write, content-addressed artwork."""
import base64
from contextlib import contextmanager
import hashlib
import io
import json
from pathlib import Path
import re
import sqlite3
import time
import uuid
import zipfile

STATIC = Path(__file__).resolve().parent / "static"
MAX_IMAGE = 2 * 1024 * 1024
MAX_ARCHIVE = 256 * 1024 * 1024
MAX_VIDEO = 128 * 1024 * 1024
HISTORY = 20
FIELDS = {"title": 160, "body": 40000, "negative": 8000, "category": 50,
          "model": 64, "ratio": 12, "tags": 300}
ID = re.compile(r"[0-9a-f]{32}")
HASH = re.compile(r"[0-9a-f]{64}")


class Conflict(Exception):
    """A different window has already saved this prompt."""


def require(test):
    if not test:
        raise ValueError("invalid input")


def dumps(data):
    return json.dumps(data, ensure_ascii=False, separators=(",", ":"))


def clean(obj):
    require(isinstance(obj, dict))
    doc = {}
    for key, limit in FIELDS.items():
        val = obj.get(key, "")
        require(isinstance(val, str) and len(val) <= limit and "\0" not in val)
        doc[key] = val.strip()
    require(doc["title"] and doc["body"])
    require(re.fullmatch(r"[1-9]\d{0,3}:[1-9]\d{0,3}", doc["ratio"]))
    seconds = obj.get("seconds")
    require(type(seconds) is int and 1 <= seconds <= 3600)
    doc["seconds"] = seconds
    if obj.get("video") is not None:
        video = obj["video"]
        require(isinstance(video, str) and HASH.fullmatch(video))
        doc["video"] = video
    if "shots" in obj:
        shots = obj["shots"]
        duration = obj.get("duration", seconds)
        require(type(duration) in (int, float) and 0 < duration <= 3600)
        require(isinstance(shots, list) and 1 <= len(shots) <= 60)
        doc["duration"], doc["shots"] = duration, []
        last = -1
        for shot in shots:
            require(isinstance(shot, dict))
            start, text = shot.get("start"), shot.get("text")
            require(type(start) in (int, float) and last < start < duration)
            require((last >= 0 or start == 0) and isinstance(text, str) and len(text) <= 2000)
            doc["shots"].append({"start": start, "text": text})
            last = start
    for key in ("favorite", "archived"):
        require(type(obj.get(key, False)) is bool)
        doc[key] = obj.get(key, False)
    # Built-in samples carry an optional English translation.
    if "en" in obj:
        require(isinstance(obj["en"], dict))
        doc["en"] = {}
        for key in ("title", "body", "tags", "negative"):
            val = obj["en"].get(key, "")
            require(isinstance(val, str) and len(val) <= FIELDS[key])
            doc["en"][key] = val
        require(doc["en"]["title"] and doc["en"]["body"])
    return doc


def put_image(db, data):
    require(16 <= len(data) <= MAX_IMAGE and data[:4] == b"RIFF" and data[8:12] == b"WEBP")
    key = hashlib.sha256(data).hexdigest()
    db.execute("INSERT OR IGNORE INTO art VALUES(?,?)", (key, data))
    return key


def put_video(db, data):
    require(16 <= len(data) <= MAX_VIDEO)
    if data[4:8] == b"ftyp":
        mime = "video/mp4"
    elif data[:4] == b"\x1aE\xdf\xa3":
        mime = "video/webm"
    else:
        raise ValueError("unrecognized video")
    key = hashlib.sha256(data).hexdigest()
    db.execute("INSERT OR IGNORE INTO clips VALUES(?,?,?)", (key, mime, data))
    return key


def unpack(row):
    return dict(json.loads(row["doc"]), id=row["id"], rev=row["rev"],
                updated=row["updated"], image=row["image"])


def record(db, key, rev, doc, image, updated=None):
    db.execute("INSERT INTO entries VALUES(?,?,?,?,?)",
               (key, rev, updated or time.time_ns() // 1_000_000, dumps(doc), image))


def collect(db):
    db.execute("""DELETE FROM art WHERE hash NOT IN
                (SELECT image FROM entries WHERE image IS NOT NULL)""")
    refs = {json.loads(r[0]).get("video") for r in db.execute("SELECT doc FROM entries")}
    for row in db.execute("SELECT hash FROM clips").fetchall():
        if row[0] not in refs:
            db.execute("DELETE FROM clips WHERE hash=?", (row[0],))


class Library:
    def __init__(self, path, samples=True):
        self.path = Path(path)
        self.path.parent.mkdir(exist_ok=True, parents=True)
        with self.connection(write=True) as db:
            db.execute("CREATE TABLE IF NOT EXISTS art(hash TEXT PRIMARY KEY, bytes BLOB NOT NULL)")
            db.execute("CREATE TABLE IF NOT EXISTS clips(hash TEXT PRIMARY KEY, mime TEXT, bytes BLOB NOT NULL)")
            db.execute("""CREATE TABLE IF NOT EXISTS entries(
                id TEXT, rev INTEGER, updated INTEGER, doc TEXT,
                image TEXT REFERENCES art(hash), PRIMARY KEY(id,rev))""")
            if db.execute("PRAGMA user_version").fetchone()[0] == 0:
                if samples:
                    self.seed(db)
                db.execute("PRAGMA user_version=1")

    @contextmanager
    def connection(self, write=False):
        db = sqlite3.connect(self.path, isolation_level=None, timeout=10)
        db.row_factory = sqlite3.Row
        try:
            db.execute("PRAGMA foreign_keys=ON")
            db.execute("BEGIN IMMEDIATE" if write else "BEGIN")
            yield db
            db.commit()
        finally:
            db.close()

    def seed(self, db):
        now = time.time_ns() // 1_000_000
        for i, obj in enumerate(json.loads((STATIC / "samples.json").read_text("utf-8"))):
            filename = obj["art"]
            image = put_image(db, (STATIC / "art" / (filename + ".webp")).read_bytes())
            key = uuid.uuid5(uuid.NAMESPACE_URL, "framecue:sample:" + filename).hex
            record(db, key, 1, clean(obj), image, now - i)

    @staticmethod
    def latest(db):
        return [unpack(row) for row in db.execute("""SELECT e.* FROM entries e
            JOIN (SELECT id,MAX(rev) AS rev FROM entries GROUP BY id) USING(id,rev)
            ORDER BY updated DESC,id""")]

    def items(self):
        with self.connection() as db:
            return self.latest(db)

    def history(self, key):
        with self.connection() as db:
            return [unpack(row) for row in db.execute(
                "SELECT * FROM entries WHERE id=? ORDER BY rev DESC", (key,))]

    def image(self, key):
        with self.connection() as db:
            row = db.execute("SELECT bytes FROM art WHERE hash=?", (key,)).fetchone()
            return row[0] if row else None

    def batch(self, entries):
        require(isinstance(entries, list) and 1 <= len(entries) <= 500)
        added = 0
        with self.connection(write=True) as db:
            existing = {(d["title"], d["body"]) for d in self.latest(db)}
            for entry in entries:
                doc = clean(entry)
                require("video" not in doc)
                pair = doc["title"], doc["body"]
                if pair not in existing:
                    record(db, uuid.uuid4().hex, 1, doc, None)
                    existing.add(pair)
                    added += 1
        return {"added": added, "skipped": len(entries) - added}

    def change(self, obj, video=None):
        require(isinstance(obj, dict))
        action = obj.get("action")
        key = obj.get("id")
        with self.connection(write=True) as db:
            if key is None:
                require(action == "save")
                key, rev, image = uuid.uuid4().hex, 0, None
            else:
                require(isinstance(key, str) and ID.fullmatch(key))
                row = db.execute("SELECT * FROM entries WHERE id=? ORDER BY rev DESC LIMIT 1",
                                 (key,)).fetchone()
                if not row or row["rev"] != obj.get("rev"):
                    raise Conflict()
                rev, image, doc = row["rev"], row["image"], json.loads(row["doc"])
            if action == "delete":
                require(doc["archived"])
                db.execute("DELETE FROM entries WHERE id=?", (key,))
                collect(db)
                return {}
            if action in ("archived", "favorite"):
                doc[action] = not doc[action]
                # Flags are library metadata, not edits to the text.
                db.execute("UPDATE entries SET doc=?,rev=? WHERE id=? AND rev=?",
                           (dumps(doc), rev + 1, key, rev))
                return {"id": key}
            if action == "restore":
                require(type(obj.get("fromRev")) is int)
                old = db.execute("SELECT * FROM entries WHERE id=? AND rev=?",
                                 (key, obj["fromRev"])).fetchone()
                require(old)
                image = old["image"]
                doc = dict(json.loads(old["doc"]), favorite=doc["favorite"], archived=doc["archived"])
            elif action == "save":
                doc = clean(obj.get("doc"))
                if video is not None:
                    doc["video"] = put_video(db, video)
                elif "video" in doc:
                    require(db.execute("SELECT 1 FROM clips WHERE hash=?", (doc["video"],)).fetchone())
                if "photo" in obj:
                    photo = obj["photo"]
                    require(photo is None or isinstance(photo, str))
                    image = None if photo is None else put_image(db, base64.b64decode(photo, validate=True))
            else:
                raise ValueError("unknown action")
            record(db, key, rev + 1, doc, image)
            db.execute("""DELETE FROM entries WHERE id=? AND rev NOT IN
                       (SELECT rev FROM entries WHERE id=? ORDER BY rev DESC LIMIT ?)""",
                       (key, key, HISTORY + 1))
            collect(db)
            return {"id": key}

    def export(self, stream):
        # Current versions only. Never include deleted content or internal paths.
        with self.connection() as db, zipfile.ZipFile(stream, "w") as archive:
            items = self.latest(db)
            fmt = 2 if any("video" in p or "shots" in p for p in items) else 1
            archive.writestr("library.json", dumps({"framecue": fmt, "items": items}))
            for key in sorted({item["video"] for item in items if "video" in item}):
                size = db.execute("SELECT length(bytes) FROM clips WHERE hash=?", (key,)).fetchone()[0]
                if stream.tell() + size > MAX_ARCHIVE:
                    raise OverflowError()
                video = db.execute("SELECT bytes FROM clips WHERE hash=?", (key,)).fetchone()[0]
                archive.writestr("clips/" + key, video)
            for key in sorted({item["image"] for item in items if item["image"]}):
                data = db.execute("SELECT bytes FROM art WHERE hash=?", (key,)).fetchone()[0]
                archive.writestr("art/" + key + ".webp", data)
        if stream.tell() > MAX_ARCHIVE:
            raise OverflowError()

    def merge(self, data):
        try:
            return self._merge(data)
        except (KeyError, zipfile.BadZipFile, RuntimeError, EOFError, RecursionError) as exc:
            raise ValueError("invalid backup") from exc

    def _merge(self, data):
        require(len(data) <= MAX_ARCHIVE)
        added = 0
        with self.connection(write=True) as db, zipfile.ZipFile(io.BytesIO(data)) as archive:
            infos = archive.infolist()
            require(sum(i.file_size for i in infos) <= MAX_ARCHIVE)
            require(all(i.compress_type == zipfile.ZIP_STORED and not i.flag_bits & 1 for i in infos))
            require(len({i.filename for i in infos}) == len(infos))
            payload = json.loads(archive.read("library.json"))
            require(isinstance(payload, dict) and payload.get("framecue") in (1, 2))
            items = payload.get("items")
            require(isinstance(items, list))
            known = {row[0] for row in db.execute("SELECT DISTINCT id FROM entries")}
            checked = set()
            for item in items:
                doc = clean(item)
                key, img, stamp = item["id"], item.get("image"), item.get("updated")
                require(isinstance(key, str) and ID.fullmatch(key))
                require(type(stamp) is int and 0 < stamp < 10**14)
                if key in known:
                    continue
                if "video" in doc:
                    name = "clips/" + doc["video"]
                    if name not in checked:
                        require(archive.getinfo(name).file_size <= MAX_VIDEO)
                        require(put_video(db, archive.read(name)) == doc["video"])
                        checked.add(name)
                if img is not None:
                    require(isinstance(img, str) and HASH.fullmatch(img))
                    if img not in checked:
                        name = "art/" + img + ".webp"
                        require(archive.getinfo(name).file_size <= MAX_IMAGE)
                        require(put_image(db, archive.read(name)) == img)
                        checked.add(img)
                record(db, key, 1, doc, img, stamp)
                known.add(key)
                added += 1
        return {"added": added, "skipped": len(items) - added}
