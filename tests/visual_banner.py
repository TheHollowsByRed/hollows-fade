"""Prepare the supplied banner for the separate, exact master crest overlay."""
from argparse import ArgumentParser
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw

APP = Path(__file__).resolve().parents[1] / 'app'


def prepare(path):
    with Image.open(path) as image:
        source = image.convert('RGBA')
    assert source.size == (2172, 724), 'Unexpected approved banner dimensions'

    # Clear the generated crest and its stars, keeping the title and both ravens.
    keep = Image.new('L', source.size, 255)
    ImageDraw.Draw(keep).polygon(
        [(811, 388), (1361, 388), (1475, 428), (1500, 511),
         (1485, 645), (1430, 723), (742, 723), (687, 645),
         (672, 511), (697, 428)],
        fill=0,
    )
    original_alpha = source.getchannel('A')
    banner = source.copy()
    banner.putalpha(ImageChops.multiply(original_alpha, keep))
    output = APP / 'fade-banner.webp'
    banner.save(output, lossless=True, method=6)

    with Image.open(output) as saved:
        assert saved.size == source.size
        result = saved.convert('RGBA')
    assert result.getchannel('A').tobytes() == banner.getchannel('A').tobytes()
    # WebP may discard RGB beneath transparent pixels. All visible RGB is exact.
    visible = result.getchannel('A').point(lambda alpha: 255 if alpha else 0)
    rgb_difference = ImageChops.difference(source.convert('RGB'), result.convert('RGB'))
    assert Image.composite(rgb_difference, Image.new('RGB', source.size), visible).getbbox() is None
    corners = [(x, y) for x in (0, result.width - 1) for y in (0, result.height - 1)]
    assert all(result.getpixel(position)[3] == 0 for position in corners)
    assert result.getpixel((1086, 500))[3] == 0
    print(f'{result.width} × {result.height}, {result.getchannel("A").histogram()[0]:,} alpha-zero pixels')


if __name__ == '__main__':
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    prepare(parser.parse_args().source)
