"""Serve only the Fade application assets on loopback."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
import webbrowser

from package import package

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--port', type=int, default=8000)
parser.add_argument('--no-browser', action='store_true')
args = parser.parse_args()

class AppHandler(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map,
                      '.mjs': 'text/javascript', '.webmanifest': 'application/manifest+json'}

    def list_directory(self, path):
        self.send_error(404)
        return None

    def end_headers(self):
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()


with TemporaryDirectory(prefix='fade-local-') as temporary:
    public = Path(temporary) / 'public'
    package(public)
    try:
        with ThreadingHTTPServer(('127.0.0.1', args.port), partial(AppHandler, directory=public)) as server:
            url = f'http://localhost:{server.server_port}/'
            print(f'Fade is ready at {url} (Ctrl+C to stop).', flush=True)
            if not args.no_browser:
                webbrowser.open(url)
            server.serve_forever()
    except KeyboardInterrupt:
        pass
    except OSError as error:
        parser.exit(1, f'Could not start Fade: {error}. Try --port 8001.\n')
