"""Prepare Fade's brand assets using the supplied PNG as the artwork source."""
from argparse import ArgumentParser
from collections import Counter
from hashlib import sha256
from pathlib import Path

from PIL import Image, ImageChops, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
EDGE_RADIUS = 2


def silhouette(alpha):
    """Fill the outline defined by dense alpha spans in the source artwork."""
    width, height = alpha.size
    dense = alpha.point(lambda value: 255 if value >= 240 else 0)
    mask = Image.new('L', alpha.size)
    for y in range(height):
        bounds = dense.crop((0, y, width, y + 1)).getbbox()
        if bounds:
            mask.paste(255, (bounds[0], y, bounds[2], y + 1))
    for x in range(width):
        bounds = dense.crop((x, 0, x + 1, height)).getbbox()
        if bounds:
            mask.paste(255, (x, bounds[1], x + 1, bounds[3]))
    return mask


def corrected_alpha(source, core):
    original = source.getchannel('A')
    fringe = core.filter(ImageFilter.MaxFilter(2 * EDGE_RADIUS + 1))
    alpha = ImageChops.lighter(ImageChops.multiply(original, fringe), core)
    return alpha, fringe


def verify(source, output, core, fringe):
    assert source.size == output.size and output.mode == 'RGBA'
    assert source.convert('RGB').tobytes() == output.convert('RGB').tobytes()
    counts = Counter()
    for a, pixel, inside, edge in zip(source.getchannel('A').getdata(), output.getdata(),
                                      core.getdata(), fringe.getdata()):
        rgba = tuple(pixel)
        if inside:
            assert rgba[3] == 255
            counts['opaque interior'] += 1
            if rgba == (0, 0, 0, 255):
                counts['opaque pure black'] += 1
        elif not edge:
            assert rgba[3] == 0
            counts['exterior alpha zero'] += 1
        else:
            assert rgba[3] == a
            if 0 < a < 255:
                counts['unchanged fractional edge'] += 1
    assert all(counts[key] for key in (
        'opaque interior', 'opaque pure black', 'exterior alpha zero', 'unchanged fractional edge'))
    assert output.getpixel((output.width // 2, output.height // 2)) == (0, 0, 0, 255)
    for x in (0, output.width - 1):
        for y in (0, output.height - 1):
            assert output.getpixel((x, y))[3] == 0
    return counts


def write_icons(image):
    for size in (180, 192, 512):
        image.resize((size, size), Image.Resampling.LANCZOS).save(
            ROOT / 'app' / f'icon-{size}.png', optimize=True)
    image.resize((48, 48), Image.Resampling.LANCZOS).save(
        ROOT / 'app' / 'favicon.ico', sizes=[(16, 16), (32, 32), (48, 48)])
    # Keep the entire mark within the maskable safe circle.
    maskable = Image.new('RGBA', (512, 512), (0, 0, 0, 255))
    inner = 286
    inset = (512 - inner) // 2
    maskable.alpha_composite(image.resize((inner, inner), Image.Resampling.LANCZOS), (inset, inset))
    maskable.convert('RGB').save(ROOT / 'app' / 'icon-maskable.png', optimize=True)


if __name__ == '__main__':
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('--verify-only', action='store_true')
    args = parser.parse_args()
    original_path = args.source
    output_path = ROOT / 'Fade.png'
    original_hash = sha256(original_path.read_bytes()).hexdigest()
    assert original_path.resolve() != output_path
    with Image.open(original_path) as image:
        source = image.convert('RGBA')
    core = silhouette(source.getchannel('A'))
    alpha, fringe = corrected_alpha(source, core)
    if not args.verify_only:
        corrected = source.copy()
        corrected.putalpha(alpha)
        verify(source, corrected, core, fringe)
        with output_path.open('xb') as destination:
            corrected.save(destination, format='PNG', optimize=True)
    with Image.open(output_path) as output:
        print(output.size, dict(verify(source, output, core, fringe)))
        if not args.verify_only:
            write_icons(output)
    assert sha256(original_path.read_bytes()).hexdigest() == original_hash
    print('Source SHA-256 unchanged:', original_hash)
