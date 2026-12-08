"""Run the production app at a GitHub Pages subpath in an isolated browser profile."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
from threading import Thread, Event
from io import BytesIO
from os import environ
from package import package

root = Path(__file__).resolve().parents[1]
browser = sys.argv[1]
fixture = Path(sys.argv[2]).read_bytes() if len(sys.argv) > 2 else None
fixture_mode = sys.argv[3] if len(sys.argv) > 3 else 'circle'
app_path = '/' if environ.get('FADE_TEST_ROOT') == '1' else '/hollows-fade/'
export = []
result = []
done = Event()
offline = Event()
files = {'.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript',
         '.css': 'text/css', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.webp': 'image/webp', '.ico': 'image/x-icon'}

class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path == '/fixture.png' and fixture:
            self.send_response(200)
            self.send_header('Content-Type', 'image/png')
            self.send_header('Cache-Control', 'no-store')
            self.end_headers()
            self.wfile.write(fixture)
            return
        if self.path == '/fixture-mode':
            self.send_response(200)
            self.end_headers()
            self.wfile.write(fixture_mode.encode() if fixture else b'')
            return
        if self.path.startswith('/__fade_test?'):
            path = root / 'tests/browser.html'
        elif self.path.startswith(app_path) and not offline.is_set():
            name = self.path.removeprefix(app_path) or 'index.html'
            path = build / name
            if not path.resolve().is_relative_to(build) or not path.is_file():
                return self.send_error(404)
        else:
            return self.send_error(503)
        self.send_response(200)
        self.send_header('Content-Type', files.get(path.suffix, 'application/octet-stream') + ('; charset=utf-8' if path.suffix == '.html' else ''))
        self.end_headers()
        self.wfile.write(path.read_bytes())

    def do_POST(self):
        if self.path == '/disable-app-network':
            offline.set()
        elif self.path == '/fixture-export' and fixture:
            size = int(self.headers['Content-Length'])
            if size > 64_000_000:
                return self.send_error(413)
            export.append(self.rfile.read(size))
        elif self.path == '/report':
            result.append(self.rfile.read(int(self.headers['Content-Length'])).decode())
        else:
            return self.send_error(404)
        self.send_response(204)
        self.end_headers()
        if self.path == '/report':
            done.set()

    def log_message(self, *_args):
        pass

with TemporaryDirectory(prefix='fade-browser-') as directory:
    build = Path(directory) / 'production'
    package(build)
    with ThreadingHTTPServer(('127.0.0.1', 0), Handler) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        url = f'http://127.0.0.1:{server.server_port}/__fade_test?app={app_path}'
        profile = str(Path(directory) / 'profile')
        args = (['--headless', '--profile', profile, '--no-remote'] if 'firefox' in browser else
                ['--headless', '--disable-gpu', '--disable-background-networking', '--user-data-dir=' + profile])
        if 'firefox' in browser:
            Path(profile).mkdir()
        with open(Path(directory) / 'browser.log', 'w+') as log:
            process = subprocess.Popen([browser, *args, url], stdout=log, stderr=log)
            try:
                for _ in range(120):
                    if done.wait(1) or process.poll() is not None:
                        break
                if not result:
                    log.seek(0)
                    print(log.read()[-4500:])
                    raise SystemExit('Browser test timed out or browser could not launch')
                print(result[0])
                if not result[0].startswith('PASS'):
                    raise SystemExit(1)
                if fixture:
                    from PIL import Image
                    from opaque_boundary import verify_opaque_boundary
                    with Image.open(BytesIO(fixture)) as source, Image.open(BytesIO(export[0])) as output:
                        assert output.size == source.size and output.mode == 'RGBA'
                        print('Browser PNG boundary audit:', verify_opaque_boundary(source.convert('RGBA'), output))
            finally:
                if process.poll() is None:
                    process.terminate()
                    try:
                        process.wait(timeout=5)
                    except subprocess.TimeoutExpired:
                        process.kill()
                        process.wait()
                server.shutdown()
