import base64
import io
import json
from pathlib import Path
import tempfile
import threading
import unittest
from unittest.mock import patch
from urllib.request import Request, urlopen
from urllib.error import HTTPError
import zipfile

from app import serve
from assistant_api import generate, ModelError
from batch_import import preview
from library import Library

VIDEO = b"\x00\x00\x00\x18ftypisom" + b"0"*64
DOC = dict(title="Tea", body="Tea on a table", seconds=6, ratio="16:9",
           duration=5.95, shots=[dict(start=0, text="Tea"), dict(start=3.5, text="Cup")])


class Studio(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.dir = Path(folder.name)
        self.db = Library(self.dir/"test.db", samples=False)

    def test_text_and_csv(self):
        self.assertEqual(len(preview("txt", b"one\ntwo\n")), 2)
        rows = preview("txt", b"one\ntwo\n---\nthree")
        self.assertEqual(rows[0]["body"], "one\ntwo")
        rows = preview("csv", '标题,提示词,时长,标签\n茶,"杯,茶汤",6秒,广告'.encode("utf-8-sig"))
        self.assertEqual(rows[0]["seconds"], 6)
        self.assertEqual(rows[0]["body"], "杯,茶汤")

    def test_xlsx_header_sparse_and_shared(self):
        f = io.BytesIO()
        with zipfile.ZipFile(f, "w") as z:
            z.writestr("xl/workbook.xml", '<book xmlns:r="urn:r"><sheet r:id="r1"/></book>')
            z.writestr("xl/_rels/workbook.xml.rels", '<r><rel Id="r1" Target="worksheets/sheet2.xml"/></r>')
            z.writestr("xl/sharedStrings.xml", '<sst><si><t>prompt</t></si><si><t>Camera pan</t></si></sst>')
            z.writestr("xl/worksheets/sheet2.xml", '''<ws><sheetData>
                <row><c r="A1" t="inlineStr"><is><t>title</t></is></c><c r="C1" t="s"><v>0</v></c></row>
                <row><c r="A2" t="inlineStr"><is><t>Beach</t></is></c><c r="C2" t="s"><v>1</v></c></row>
                </sheetData></ws>''')
        item, = preview("xlsx", f.getvalue())
        self.assertEqual((item["title"], item["body"]), ("Beach", "Camera pan"))

    def test_batch_atomic_and_deduplicated(self):
        with self.assertRaises(ValueError):
            self.db.batch([DOC, dict(DOC, seconds=0)])
        self.assertFalse(self.db.items())
        self.assertEqual(self.db.batch([DOC, DOC]), dict(added=1, skipped=1))
        self.assertEqual(self.db.batch([DOC])["added"], 0)
        with self.assertRaises(ValueError):
            preview("xlsx", b"not an XLSX")

    def test_video_history_and_backup(self):
        key = self.db.change(dict(action="save", doc=DOC), VIDEO)["id"]
        clip = self.db.items()[0]["video"]
        self.db.change(dict(action="save", id=key, rev=1, doc=DOC))
        self.assertNotIn("video", self.db.items()[0])
        self.db.change(dict(action="restore", id=key, rev=2, fromRev=1))
        self.assertEqual(self.db.items()[0]["video"], clip)
        out = io.BytesIO()
        self.db.export(out)
        clone = Library(self.dir/"copy.db", samples=False)
        self.assertEqual(clone.merge(out.getvalue())["added"], 1)
        self.assertEqual(clone.items()[0]["shots"], DOC["shots"])
        with clone.connection() as db:
            self.assertEqual(db.execute("SELECT bytes FROM clips").fetchone()[0], VIDEO)

    def test_bad_media_and_shots(self):
        for shots in ([dict(start=1, text="late")], [dict(start=0, text=""), dict(start=6, text="")]):
            with self.assertRaises(ValueError):
                self.db.change(dict(action="save", doc=dict(DOC, shots=shots)), VIDEO)
        with self.assertRaises(ValueError):
            self.db.change(dict(action="save", doc=DOC), b"unknown")
        self.assertFalse(self.db.items())

    def test_media_upload_and_range(self):
        server = serve(self.db, 0)
        self.addCleanup(server.server_close)
        self.addCleanup(server.shutdown)
        threading.Thread(target=server.serve_forever, args=(0.05,), daemon=True).start()
        base = f"http://127.0.0.1:{server.server_port}"
        data = json.dumps(dict(action="save", doc=DOC)).encode()
        raw = len(data).to_bytes(4, "big") + data + VIDEO
        with urlopen(Request(base+"/api/video", data=raw, headers={"X-FrameCue": "1"}), timeout=5) as r:
            self.assertEqual(r.status, 200)
        url = base+"/clip/"+self.db.items()[0]["video"]
        with urlopen(Request(url, headers={"Range":"bytes=4-7"}), timeout=5) as r:
            self.assertEqual(r.status, 206)
            self.assertEqual(r.read(), b"ftyp")
        with self.assertRaises(HTTPError) as ex:
            urlopen(Request(url, headers={"Range":"bytes=999-"}), timeout=5)
        self.assertEqual(ex.exception.code, 416)

    def test_model_input_guard(self):
        for obj in [dict(provider="other"), dict(provider="openai", model="example",
                    task="improve", prompt="test"), dict(provider="local", model="example",
                    task="reverse", shots=[])]:
            with self.assertRaises(ValueError):
                generate(obj)

    @patch("assistant_api.infer")
    def test_model_output_is_reviewable(self, call):
        jpeg = base64.b64encode(b"\xff\xd8\xff"+bytes(32)).decode()
        obj = dict(task="reverse", provider="local", model="local", lang="en",
                   shots=[dict(time="0 - 1", frames=[jpeg,jpeg])])
        call.return_value = '{"shot1":"White coupe"}'
        self.assertEqual(generate(obj)["shots"], ["White coupe"])
        call.return_value = "[]"
        with self.assertRaises(ModelError):
            generate(obj)
        call.return_value = "An amber cup"
        self.assertEqual(generate(dict(obj, task="improve", prompt="Tea"))["text"], "An amber cup")
