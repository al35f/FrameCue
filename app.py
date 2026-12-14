"""Loopback-only HTTP entry point for FrameCue."""
import argparse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import shutil
import sys
from tempfile import SpooledTemporaryFile
import threading
import time
import webbrowser

from library import Conflict, HASH, ID, Library, MAX_ARCHIVE, STATIC, dumps

VERSION = "1.0.0"
FILES = {
    "/": ("index.html", "text/html; charset=utf-8"),
    "/app.js": ("app.js", "text/javascript; charset=utf-8"),
    "/icons.js": ("icons.js", "text/javascript; charset=utf-8"),
    "/styles.css": ("styles.css", "text/css; charset=utf-8"),
    "/logo.svg": ("logo.svg", "image/svg+xml"),
}


def storage():
    if sys.platform == "win32":
        return Path(os.environ["LOCALAPPDATA"]) / "FrameCue"
    if sys.platform == "darwin":
        return Path.home() / "Library" / "Application Support" / "FrameCue"
    return Path(os.getenv("XDG_DATA_HOME") or Path.home() / ".local/share") / "FrameCue"


class Handler(BaseHTTPRequestHandler):
    def setup(self):
        super().setup()
        # Browsers may preconnect and leave the socket unused on shutdown.
        self.connection.settimeout(10)

    def log_message(self, *args):
        pass

    def headers_for(self, status, mime, size):
        self.send_response(status)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(size))
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Cross-Origin-Resource-Policy", "same-origin")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Security-Policy",
                         "default-src 'self'; img-src 'self' data: blob:; "
                         "frame-ancestors 'none'; base-uri 'none'; form-action 'none'; object-src 'none'")
        if self.path == "/api/export" and status == 200:
            self.send_header("Content-Disposition", 'attachment; filename="FrameCue-backup.zip"')
        self.end_headers()

    def reply(self, obj, status=200, mime="application/json; charset=utf-8"):
        data = obj if isinstance(obj, bytes) else dumps(obj).encode("utf-8")
        self.headers_for(status, mime, len(data))
        self.wfile.write(data)

    def allowed(self):
        host = self.headers.get("Host", "")
        if host != f"127.0.0.1:{self.server.server_port}":
            return False
        if self.headers.get("Origin", "http://" + host) != "http://" + host:
            return False
        if self.path.startswith("/api/"):
            return self.headers.get("X-FrameCue") == "1"
        return True

    def do_GET(self):
        if not self.allowed():
            return self.reply({}, 403)
        db = self.server.db
        path = self.path
        self.server.last_seen = time.monotonic()
        if path in FILES:
            file, mime = FILES[path]
            return self.reply((STATIC / file).read_bytes(), mime=mime)
        if path == "/api/ping":
            return self.reply({"app": "FrameCue", "version": VERSION})
        if path == "/api/library":
            return self.reply({"items": db.items(), "version": VERSION, "location": str(db.path)})
        if path.startswith("/api/history/") and ID.fullmatch(path[13:]):
            return self.reply(db.history(path[13:]))
        if path.startswith("/image/") and HASH.fullmatch(path[7:]):
            data = db.image(path[7:])
            if data:
                return self.reply(data, mime="image/webp")
        if path == "/api/export":
            with SpooledTemporaryFile(max_size=8 * 1024**2) as archive:
                try:
                    db.export(archive)
                except OverflowError:
                    return self.reply({}, 413)
                self.headers_for(200, "application/zip", archive.tell())
                archive.seek(0)
                return shutil.copyfileobj(archive, self.wfile)
        self.reply({}, 404)

    def do_POST(self):
        if not self.allowed() or self.headers.get("X-FrameCue") != "1":
            return self.reply({}, 403)
        self.server.last_seen = time.monotonic()
        try:
            size = int(self.headers.get("Content-Length", "-1"))
            if size < 0 or size > (MAX_ARCHIVE if self.path == "/api/import" else 4 * 1024**2):
                return self.reply({}, 413)
            self.connection.settimeout(30)
            raw = self.rfile.read(size)
            if self.path == "/api/change":
                return self.reply(self.server.db.change(json.loads(raw)))
            if self.path == "/api/import":
                return self.reply(self.server.db.merge(raw))
            if self.path == "/api/stop":
                self.reply({})
                self.server.shutdown()
                return
            self.reply({}, 404)
        except Conflict:
            self.reply({}, 409)
        except (ValueError, RecursionError, OverflowError):
            self.reply({}, 400)
        except (OSError, MemoryError):
            self.reply({}, 500)


def serve(db, port):
    server = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    server.daemon_threads = False
    server.db = db
    server.last_seen = time.monotonic()
    return server


def stop_when_idle(server):
    while True:
        time.sleep(30)
        if time.monotonic() - server.last_seen > 180:
            server.shutdown()
            return


def main():
    parser = argparse.ArgumentParser(description="FrameCue • Local AI video prompt library")
    parser.add_argument("--port", type=int, default=18764, help="Use 0 for a free port")
    parser.add_argument("--data-dir", type=Path, default=storage())
    parser.add_argument("--empty", action="store_true", help="Skip samples for a new library")
    parser.add_argument("--no-browser", action="store_true", help="Run until quit or Ctrl+C")
    args = parser.parse_args()
    db = Library(args.data_dir.resolve() / "framecue.sqlite3", samples=not args.empty)
    try:
        server = serve(db, args.port)
    except OSError:
        if args.no_browser:
            raise
        server = serve(db, 0)
    with server:
        url = f"http://127.0.0.1:{server.server_port}/"
        if sys.stdout:
            print(f"FrameCue {VERSION}  {url}", flush=True)
        if not args.no_browser:
            if not webbrowser.open(url) and sys.platform == "win32":
                import ctypes
                ctypes.windll.user32.MessageBoxW(0, url, "FrameCue", 64)
            threading.Thread(target=stop_when_idle, args=(server,), daemon=True).start()
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    try:
        main()
    except Exception as error:
        if sys.platform == "win32" and not sys.stderr:
            import ctypes
            ctypes.windll.user32.MessageBoxW(0, str(error), "FrameCue", 16)
        else:
            raise
