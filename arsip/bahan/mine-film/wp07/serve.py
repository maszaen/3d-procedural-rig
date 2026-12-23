"""Serve only the standalone map on loopback for the public tunnel."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

page = Path(__file__).with_name("W.Pit-07.html").read_bytes()


class MapHandler(BaseHTTPRequestHandler):
    def do_HEAD(self):
        self.respond(False)

    def do_GET(self):
        self.respond(True)

    def respond(self, body):
        if urlsplit(self.path).path not in ("/", "/W.Pit-07.html"):
            self.send_error(404)
            return
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(page)))
        self.send_header("X-Robots-Tag", "noindex, nofollow")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        if body:
            self.wfile.write(page)

    def log_message(self, *args):
        pass


ThreadingHTTPServer(("127.0.0.1", 18707), MapHandler).serve_forever()
