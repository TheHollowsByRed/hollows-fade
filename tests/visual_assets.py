"""Rebuild v1.1 branding assets from the two approved local references."""
from argparse import ArgumentParser
from collections import Counter
from pathlib import Path

from PIL import Image, ImageDraw

from branding import corrected_alpha, silhouette, write_icons

APP = Path(__file__).resolve().parents[1] / 'app'


def prepare_icon(path):
    with Image.open(path) as image:
        source = image.convert('RGBA')
    assert source.size == (1254, 1254), 'Unexpected v1.1 icon source dimensions'
    original = source.getchannel('A')
    core = silhouette(original)
    alpha, edge = corrected_alpha(source, core)
    result = source.copy()
    result.putalpha(alpha)
    assert source.convert('RGB').tobytes() == result.convert('RGB').tobytes()
    coverage = Counter()
    for solid, fringe, before, pixel in zip(core.getdata(), edge.getdata(), original.getdata(), result.getdata()):
        if solid:
            assert pixel[3] == 255
            coverage['opaque artwork'] += 1
            coverage['opaque pure black'] += pixel == (0, 0, 0, 255)
        elif not fringe:
            assert pixel[3] == 0
            coverage['transparent exterior'] += 1
        else:
            assert pixel[3] == before
            coverage['fractional edge'] += 0 < before < 255
    assert all(coverage.values())
    print(dict(coverage))
    write_icons(result)
    favicon = []
    for size in (16, 32, 48):
        tile = result.resize((size, size), Image.Resampling.LANCZOS)
        if size == 16:
            # Remove nearly invisible resampling specks and retain a pure black anchor.
            tile.putdata([
                (0, 0, 0, 0) if a <= 4 else
                (0, 0, 0, 255) if a == 255 and max(r, g, b) <= 12 else (r, g, b, a)
                for r, g, b, a in tile.getdata()
            ])
        favicon.append(tile)
    favicon[-1].save(APP / 'favicon.ico', sizes=[tile.size for tile in favicon],
                     append_images=favicon[:-1])


def prepare_ornaments(path):
    with Image.open(path) as image:
        assert image.size == (1672, 941), 'Unexpected v1.1 interface reference dimensions'
        wing = image.crop((26, 30, 520, 462)).convert('RGB')
        # The crop deliberately excludes the reference title and central crest.
        # Remove the curved outer frame remnant at the top-left of the crop.
        ImageDraw.Draw(wing).polygon([(0, 0), (36, 0), (0, 34)], fill='black')
        wing.save(APP / 'raven-rose.webp', quality=88, method=6)
        image.crop((165, 644, 518, 823)).convert('RGB').save(
            APP / 'upload-raven.webp', quality=83, method=6)


if __name__ == '__main__':
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('icon', type=Path)
    parser.add_argument('interface', type=Path)
    args = parser.parse_args()
    prepare_icon(args.icon)
    prepare_ornaments(args.interface)
