import base64
import io
import json
from pathlib import Path
import tempfile
import threading
import unittest
from urllib.error import HTTPError
from urllib.request import Request, urlopen
import zipfile

from app import serve
from library import Conflict, HISTORY, Library, STATIC


class StoreTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.path = Path(temp.name) / "library.db"
        self.db = Library(self.path, samples=False)
        self.doc = {"title": "山间茶", "body": "0–3 秒\n{{色泽|金黄}}", "ratio": "9:16", "seconds": 10}

    def create(self):
        return self.db.change({"action": "save", "doc": self.doc})["id"]

    def test_samples_english_and_images(self):
        db = Library(self.path.with_name("new.db"))
        self.assertEqual(len(db.items()), 6)
        for p in db.items():
            self.assertTrue(p["en"]["body"])
            self.assertEqual(db.image(p["image"])[8:12], b"WEBP")

    def test_persistence_and_flags(self):
        key = self.create()
        self.db.change({"action": "favorite", "id": key, "rev": 1})
        self.db.change({"action": "archived", "id": key, "rev": 2})
        item, = Library(self.path).items()
        self.assertEqual(item["body"], self.doc["body"])
        self.assertTrue(item["favorite"] and item["archived"])
        self.assertEqual(len(self.db.history(key)), 1)
        self.db.change({"action": "archived", "id": key, "rev": 3})
        self.assertFalse(self.db.items()[0]["archived"])

    def test_stale_writes_fail(self):
        key = self.create()
        edit = {"action": "save", "doc": self.doc, "id": key, "rev": 1}
        self.db.change(edit)
        with self.assertRaises(Conflict):
            self.db.change(edit)

    def test_revision_limit_and_revert(self):
        key = self.create()
        for rev in range(1, 25):
            self.db.change({"action": "save", "id": key, "rev": rev,
                            "doc": dict(self.doc, title=f"v{rev+1}")})
        revisions = self.db.history(key)
        self.assertEqual(len(revisions), HISTORY+1)
        self.db.change({"action": "restore", "id": key, "rev": 25, "fromRev": 11})
        self.assertEqual(self.db.items()[0]["title"], "v11")
        self.assertEqual(self.db.history(key)[1]["title"], "v25")

    def test_archive_before_delete_and_no_reseeding(self):
        key = self.create()
        with self.assertRaises(ValueError):
            self.db.change({"action": "delete", "id": key, "rev": 1})
        self.db.change({"action": "archived", "id": key, "rev": 1})
        self.db.change({"action": "delete", "id": key, "rev": 2})
        self.assertEqual(Library(self.path).items(), [])

    def test_round_trip_images_and_non_destructive_merge(self):
        image = (STATIC / "art/tea.webp").read_bytes()
        key = self.db.change({"action": "save", "doc": self.doc,
                              "photo": base64.b64encode(image).decode()})["id"]
        stream = io.BytesIO()
        self.db.export(stream)
        copy = Library(self.path.with_name("copy.db"), samples=False)
        self.assertEqual(copy.merge(stream.getvalue()), {"added": 1, "skipped": 0})
        self.assertEqual(copy.items(), self.db.items())
        self.assertEqual(copy.image(copy.items()[0]["image"]), image)
        copy.change({"action": "save", "id": key, "rev": 1, "doc": dict(self.doc, title="new")})
        self.assertEqual(copy.merge(stream.getvalue()), {"added": 0, "skipped": 1})
        self.assertEqual(copy.items()[0]["title"], "new")

    def test_partial_import_rolls_back(self):
        row = dict(self.doc, id="a"*32, updated=1000)
        stream = io.BytesIO()
        with zipfile.ZipFile(stream, "w") as archive:
            archive.writestr("library.json", json.dumps({"framecue": 1, "items": [
                row, dict(row, id="b"*32, image="c"*64)]}))
        with self.assertRaises(ValueError):
            self.db.merge(stream.getvalue())
        self.assertEqual(self.db.items(), [])

    def test_reject_invalid_input(self):
        for field, value in (("ratio", "0:8"), ("seconds", -1), ("body", "  "), ("tags", [])):
            with self.subTest(field=field), self.assertRaises(ValueError):
                self.db.change({"action": "save", "doc": dict(self.doc, **{field: value})})
        with self.assertRaises(ValueError):
            self.db.merge(b"not a zip")
        with self.assertRaises(ValueError):
            self.db.change({"action": "save", "doc": self.doc, "photo": "abcd"})
        self.assertFalse(self.db.items())


class LocalAppTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        server = serve(Library(Path(temp.name) / "db"), 0)
        self.addCleanup(server.server_close)
        self.addCleanup(server.shutdown)
        threading.Thread(target=server.serve_forever, args=(0.05,), daemon=True).start()
        self.url = f"http://127.0.0.1:{server.server_port}"
        self.headers = {"X-FrameCue": "1"}

    def get(self, path, headers=None):
        with urlopen(Request(self.url+path, headers=headers or {}), timeout=5) as resp:
            return resp.read()

    def test_shell_api_and_history(self):
        self.assertIn(b"FrameCue", self.get("/"))
        p = json.loads(self.get("/api/library", self.headers))["items"][0]
        self.assertEqual(json.loads(self.get("/api/history/"+p["id"], self.headers)), [p])
        self.assertEqual(self.get("/image/"+p["image"])[8:12], b"WEBP")
        self.assertTrue(zipfile.is_zipfile(io.BytesIO(self.get("/api/export", self.headers))))

    def test_loopback_guards(self):
        for h in [{}, dict(self.headers, Origin="https://example.org"),
                  dict(self.headers, Host="example.org")]:
            with self.assertRaises(HTTPError) as error:
                self.get("/api/library", h)
            self.assertEqual(error.exception.code, 403)
        with self.assertRaises(HTTPError) as error:
            self.get("/library.py")
        self.assertEqual(error.exception.code, 404)
