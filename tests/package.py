"""Copy the public static application to a new, explicitly selected directory."""
from pathlib import Path
import shutil
import sys


def package(target):
    source = Path(__file__).resolve().parents[1]
    target.mkdir()
    for name in ('index.html', 'sw.js', 'manifest.webmanifest', '.nojekyll', 'LICENSE', 'BRANDING.md'):
        shutil.copyfile(source / name, target / name)
    (target / 'app').mkdir()
    for name in ('main.mjs', 'style.css', 'engine.mjs', 'worker.mjs', 'zip.mjs',
                 'png.mjs', 'export.mjs', 'favicon.ico', 'icon-180.png', 'icon-192.png',
                 'icon-512.png', 'icon-maskable.png', 'fade-banner.webp', 'upload-raven.webp',
                 'hollows-master-crest.png'):
        shutil.copyfile(source / 'app' / name, target / 'app' / name)


if __name__ == '__main__':
    package(Path(sys.argv[1]).resolve())
