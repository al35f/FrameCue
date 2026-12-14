"""Preview plain text, CSV or the first worksheet of a small XLSX. Never evaluate formulas."""
import csv
import io
from pathlib import PurePosixPath
import re
import xml.etree.ElementTree as ET
import zipfile
from library import clean, require

NAMES = {
    "title": ("标题", "名称", "title", "name"),
    "body": ("提示词", "正向提示词", "正文", "prompt", "body"),
    "negative": ("反向提示词", "负面提示词", "negative", "negative prompt"),
    "category": ("分类", "category", "collection"),
    "tags": ("标签", "tags"),
    "model": ("模型", "视频模型", "model"),
    "seconds": ("秒数", "时长", "时长（秒）", "seconds", "duration"),
    "ratio": ("画幅", "比例", "ratio", "aspect ratio"),
}


def table(rows):
    rows = iter(rows)
    names = {alias: key for key, aliases in NAMES.items() for alias in aliases}
    header = [names.get(x.strip().lower()) for x in next(rows, [])]
    require("body" in header)
    for row in rows:
        fields = {k: v.strip() for k, v in zip(header, row) if k and v.strip()}
        if fields:
            yield fields


def xml(archive, name):
    info = archive.getinfo(name)
    require(info.file_size <= 12 * 1024**2 and not info.flag_bits & 1)
    require(info.compress_type in (zipfile.ZIP_STORED, zipfile.ZIP_DEFLATED))
    raw = archive.read(name)
    require(b"<!" not in raw and b"\x00" not in raw)
    return ET.fromstring(raw)


def worksheet(blob):
    with zipfile.ZipFile(io.BytesIO(blob)) as f:
        require(len(f.infolist()) <= 1500)
        sheet = xml(f, "xl/workbook.xml").find(".//{*}sheet")
        require(sheet is not None)
        rid = next((v for k, v in sheet.attrib.items() if k.endswith("}id")), None)
        rels = xml(f, "xl/_rels/workbook.xml.rels")
        target = next((r.get("Target") for r in rels if rid and r.get("Id") == rid), "")
        path = str(PurePosixPath("xl") / target).lstrip("/")
        require(path.startswith("xl/worksheets/") and ".." not in path)
        shared = []
        if "xl/sharedStrings.xml" in f.namelist():
            shared = ["".join(t.text or "" for t in si.iterfind(".//{*}t"))
                      for si in xml(f, "xl/sharedStrings.xml").findall("{*}si")]
        for row in xml(f, path).iterfind(".//{*}sheetData/{*}row"):
            values = [""] * 52
            for c in row.findall("{*}c"):
                match = re.match(r"([A-Z]+)", c.get("r", ""))
                if not match:
                    continue
                col = 0
                for char in match[1][:3]:
                    col = col * 26 + ord(char) - 64
                if col > len(values) or c.find("{*}f") is not None:
                    continue
                value = c.findtext("{*}v", "")
                if c.get("t") == "s":
                    index = int(value)
                    require(0 <= index < len(shared))
                    value = shared[index]
                elif c.get("t") == "inlineStr":
                    value = "".join(t.text or "" for t in c.iterfind(".//{*}t"))
                values[col-1] = value
            if any(values):
                yield values


def preview(kind, blob):
    require(0 < len(blob) <= 4 * 1024**2)
    if kind == "xlsx":
        rows = table(worksheet(blob))
    else:
        require(kind in ("txt", "csv"))
        try:
            text = blob.decode("utf-8-sig")
        except UnicodeDecodeError:
            text = blob.decode("gb18030")
        if kind == "csv":
            rows = table(csv.reader(io.StringIO(text)))
        else:
            blocks = re.split(r"(?m)^[ \t]*---+[ \t]*\r?$", text)
            if len(blocks) == 1:
                blocks = text.splitlines()
            rows = ({"body": b.strip()} for b in blocks if b.strip())
    result = []
    try:
        for row in rows:
            require(len(result) < 500 and row.get("body"))
            row.setdefault("title", row["body"].splitlines()[0][:60])
            row.setdefault("ratio", "16:9")
            row.setdefault("category", "other")
            row["seconds"] = int(re.sub(r"(?:\.0+)?(?:s|秒)?$", "", row.get("seconds", "10")))
            result.append(clean(row))
        require(result)
        return result
    except (IndexError, KeyError, zipfile.BadZipFile, ET.ParseError, csv.Error, RuntimeError) as e:
        raise ValueError("invalid table") from e
