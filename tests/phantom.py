"""Run the JavaScript engine on a disposable RGBA copy of a private Phantom PNG."""
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory
from PIL import Image
from opaque_boundary import verify_opaque_boundary

path = Path(sys.argv[1])
mode = sys.argv[2] if len(sys.argv) > 2 else 'circle'
checksum = hashlib.sha256(path.read_bytes()).hexdigest()
with TemporaryDirectory(prefix='fade-phantom-') as directory:
    raw = Path(directory) / 'image.rgba'
    private_copy = Path(directory) / 'input.png'
    shutil.copyfile(path, private_copy)
    with Image.open(private_copy) as source:
        image = source.convert('RGBA')
    width, height = image.size
    raw.write_bytes(image.tobytes())
    stats = json.loads(subprocess.check_output([
        'node', '--input-type=module', '-e',
        '''
        import {readFileSync, writeFileSync} from 'node:fs';
        import {removeBackground} from './app/engine.mjs';
        const [path, width, height, mode] = process.argv.slice(1);
        const pixels = new Uint8ClampedArray(readFileSync(path));
        const result = removeBackground(pixels, +width, +height, {mode});
        writeFileSync(path, pixels);
        console.log(JSON.stringify(result));
        ''',
        str(raw), str(width), str(height), mode,
    ], cwd=Path(__file__).resolve().parents[1]))
    result = Image.frombytes('RGBA', image.size, raw.read_bytes())
    result.save(Path(directory) / 'output.png')
    with Image.open(Path(directory) / 'output.png') as png:
        assert png.size == image.size
        assert png.mode == 'RGBA'
        assert all(png.getpixel(xy)[3] == 0 for xy in [
            (0, 0), (width - 1, 0), (0, height - 1), (width - 1, height - 1)])
        interior_black = artwork = border = exterior = 0
        input_has_alpha = image.getextrema()[3][0] == 0
        for i, (original, output) in enumerate(zip(image.getdata(), png.getdata())):
            x, y = i % width, i // width
            r = ((x / width - .5) ** 2 + (y / height - .5) ** 2) ** .5
            if r < .30 and original[:3] == (0, 0, 0) and original[3] >= 250:
                assert output == (0, 0, 0, 255), (x, y, original, output)
                interior_black += 1
            elif r < .30 and original[3] >= 250:
                assert original == output, (x, y, original, output)
                artwork += 1
            if input_has_alpha and original[3] > 0:
                assert output[3] > 0 and original[:3] == output[:3], ('artwork', x, y)
            if input_has_alpha and original[3] == 0:
                assert output[3] == 0
                exterior += 1
            if input_has_alpha and r >= .35 and original[3] in range(1, 250):
                assert original == output, ('edge', x, y, original, output)
                border += 1
        assert interior_black and artwork
        if input_has_alpha:
            assert exterior and border
        else:
            print('Full opaque boundary audit:', verify_opaque_boundary(image, png))
    assert hashlib.sha256(path.read_bytes()).hexdigest() == checksum
    print(mode, image.size, stats, 'black=', interior_black, 'artwork=', artwork,
          'existing exterior=', exterior, 'antialiased edge=', border)
