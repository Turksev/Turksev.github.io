"""Yalnızca yayın dosyalarını bu bilgisayarın tarayıcısına sun."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from mimetypes import guess_type
from pathlib import Path
from shutil import copyfileobj
from urllib.parse import unquote, urlsplit
import argparse

ROOT = Path(__file__).resolve().parent.parent
FILES = {"sw.js", "release-manifest.json", "manifest.webmanifest", "sitemap.xml", "robots.txt"}
DIRECTORIES = {"assets", "data", "releases", "konu"}


def published(url):
    try:
        path = unquote(urlsplit(url).path)
        parts = path.strip("/").split("/") if path != "/" else ["index.html"]
        if any(not part or part.startswith(".") or any(c in part for c in "\\:\0") for part in parts):
            return None
        if len(parts) == 1:
            if parts[0] not in FILES and not parts[0].endswith(".html"):
                return None
        elif parts[0] not in DIRECTORIES:
            return None
        candidate = ROOT.joinpath(*parts)
        if candidate.resolve(strict=True) == candidate and candidate.is_file():
            return candidate
    except (OSError, ValueError, RuntimeError):
        pass
    return None


class Preview(BaseHTTPRequestHandler):
    def do_HEAD(self):
        self.serve(False)

    def do_GET(self):
        self.serve(True)

    def serve(self, body):
        if self.headers.get("Host", "").lower() not in self.server.hosts:
            return self.send_error(403)
        file = published(self.path)
        status = 200 if file else 404
        file = file or ROOT / "404.html"
        mime = {".js": "text/javascript", ".webmanifest": "application/manifest+json"}.get(
            file.suffix, guess_type(file.name)[0] or "application/octet-stream")
        self.send_response(status)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(file.stat().st_size))
        self.send_header("Cache-Control", "no-cache")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        if body:
            try:
                with file.open("rb") as src:
                    copyfileobj(src, self.wfile)
            except (ConnectionResetError, ConnectionAbortedError, BrokenPipeError):
                pass


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8765)
    args = parser.parse_args()
    with ThreadingHTTPServer(("127.0.0.1", args.port), Preview) as server:
        server.hosts = {f"{host}:{server.server_port}" for host in ("localhost", "127.0.0.1")}
        print(f"http://127.0.0.1:{server.server_port}/", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
