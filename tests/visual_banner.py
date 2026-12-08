"""Prepare the approved framed banner with a pure black field and the original proportions."""
from argparse import ArgumentParser
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter

from branding import corrected_alpha, silhouette

APP = Path(__file__).resolve().parents[1] / 'app'


def background_mask(source, core):
    """Select the flat field inside the trim, with local masks for the shadows."""
    field = Image.new('L', source.size)
    ImageDraw.Draw(field).rounded_rectangle((36, 42, 2138, 678), radius=103, fill=255)
    foreground = Image.new('L', source.size)
    draw = ImageDraw.Draw(foreground)
    # Points refer to the half-size proof of the approved image.
    for points in (
        # Raven, chain, rose and leaves.
        [(19,155),(40,154),(26,102),(56,74),(77,75),(110,45),(145,30),(179,30),
         (211,42),(248,74),(246,83),(220,85),(209,109),(207,152),(194,194),
         (173,224),(220,237),(245,271),(209,282),(177,309),(143,317),(77,331),
         (70,310),(35,308),(30,279),(18,261)],
        # Pictures, arrow, rose and leaves.
        [(842,61),(883,49),(946,37),(963,40),(978,82),(1022,70),(1030,76),
         (1031,119),(1048,100),(1060,108),(1066,150),(1072,175),(1068,267),
         (1059,293),(1028,308),(1000,325),(944,332),(902,308),(870,295),
         (846,280),(842,270),(864,240),(839,235),(805,229),(798,217),(808,178),(826,156)],
        # Top ornament, title, slogan and thin lower red ornament.
        [(260,79),(313,69),(353,64),(390,49),(490,50),(521,53),(532,35),
         (551,34),(563,53),(606,50),(691,49),(734,61),(792,66),(835,76),(835,84),(260,88)],
        [(213,93),(639,93),(643,86),(815,87),(832,93),(856,99),(850,158),(639,158),(630,155),(218,151)],
        [(259,249),(814,249),(824,279),(819,288),(252,288)],
        [(228,303),(860,303),(869,313),(221,313)],
    ):
        draw.polygon([(2*x, 2*y) for x, y in points], fill=255)
    # Keep the shadows immediately around feathers, lettering, red highlights
    # and leaf veins. The pictures retain their full dark tonal range.
    r, g, b = source.convert('RGB').split()
    brightest = ImageChops.lighter(r, ImageChops.lighter(g, b))
    detail = brightest.point(lambda value: 255 if value >= 70 else 0)
    detail = detail.filter(ImageFilter.MaxFilter(13)).filter(ImageFilter.GaussianBlur(2))
    protected = ImageChops.multiply(foreground.filter(ImageFilter.GaussianBlur(2)), detail)
    pictures = Image.new('L', source.size)
    picture_mask = ImageDraw.Draw(pictures)
    for points in (
        [(852,70),(954,48),(960,55),(932,185),(909,226),(816,221)],
        [(969,92),(1020,82),(1012,195),(999,210),(937,208)],
    ):
        picture_mask.polygon([(2*x, 2*y) for x, y in points], fill=255)
    protected = ImageChops.lighter(protected, pictures)
    return ImageChops.multiply(core, ImageChops.subtract(field, protected))


def prepare(path):
    with Image.open(path) as image:
        source = image.convert('RGBA')
    assert source.size == (2172, 724), 'Unexpected approved banner dimensions'
    original_alpha = source.getchannel('A')
    # Follow the dense border and retain its fractional edge samples.
    core = silhouette(original_alpha.point(lambda alpha: 255 if alpha >= 220 else 0))
    alpha, fringe = corrected_alpha(source, core)
    background = background_mask(source, core)
    banner = Image.composite(Image.new('RGBA', source.size, (0, 0, 0, 255)), source, background)
    banner.putalpha(alpha)
    output = APP / 'fade-banner.webp'
    banner.save(output, lossless=True, method=6)

    with Image.open(output) as saved:
        result = saved.convert('RGBA')
    assert result.size == source.size
    assert result.getchannel('A').tobytes() == alpha.tobytes()
    assert ImageChops.multiply(core, ImageChops.invert(alpha)).getbbox() is None
    assert ImageChops.multiply(ImageChops.invert(fringe), alpha).getbbox() is None
    visible = alpha.point(lambda value: 255 if value else 0)
    opaque_field = background.point(lambda value: 255 if value == 255 else 0)
    rgb = result.convert('RGB')
    assert not any(ImageChops.multiply(opaque_field, channel).getbbox() for channel in rgb.split())
    unchanged = ImageChops.multiply(visible, ImageChops.invert(background).point(lambda value: 255 if value == 255 else 0))
    for point in ((80, 90), (530, 90), (1100, 400), (800, 650), (2050, 630)):
        assert result.getpixel(point) == (0, 0, 0, 255), point
    rgb_difference = ImageChops.difference(source.convert('RGB'), result.convert('RGB'))
    assert Image.composite(rgb_difference, Image.new('RGB', source.size), unchanged).getbbox() is None
    assert all(result.getpixel((x, y))[3] == 0 for x in (0, result.width - 1) for y in (0, result.height - 1))
    opaque_black = sum(pixel == (0, 0, 0, 255) for pixel in result.getdata())
    assert opaque_black > 0
    print(f'{result.width} × {result.height}, {alpha.histogram()[0]:,} transparent and {opaque_black:,} opaque black pixels')


if __name__ == '__main__':
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    prepare(parser.parse_args().source)
