import test from 'node:test';
import assert from 'node:assert/strict';
import {removeBackground} from '../app/engine.mjs';
import {makeZip, crc32} from '../app/zip.mjs';
import {optimizePng, timestampPng, pngTimestampBytes} from '../app/png.mjs';
import {inflateSync} from 'node:zlib';

const n = 100;
const black = [0, 0, 0, 255];
const transparent = [0, 0, 0, 0];
const silver = [192, 193, 198, 255];
const red = [160, 12, 46, 255];
function fixture(pixel) {
  const data = new Uint8ClampedArray(n * n * 4);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) data.set(pixel(x - 49.5, y - 49.5), 4 * (y * n + x));
  }
  return data;
}

for (const [mode, distance] of [
  ['circle', Math.hypot],
  ['rounded', (x, y) => Math.hypot(Math.max(0, Math.abs(x) - 29), Math.max(0, Math.abs(y) - 29)) + 29],
]) {
  test(mode + ' preserves all enclosed pixels and removes all exterior pixels', () => {
    const data = fixture((x, y) => {
      const d = distance(x, y);
      if (d > 44) return black;
      if (d > 41) return silver;
      if (d > 39) return red;
      return Math.abs(x) < 3 && Math.abs(y) < 15 ? silver : black;
    });
    const input = data.slice();
    removeBackground(data, n, n, {mode});
    assert.deepEqual(data, fixture((x, y) => {
      if (distance(x, y) > 44) return transparent;
      const i = ((y + 49.5) * n + x + 49.5) * 4;
      return input.subarray(i, i + 4);
    }));
  });
}

test('transparent art, borders and edges remain intact', () => {
  const data = fixture((x, y) => {
    const radius = Math.hypot(x, y);
    if (radius > 44) return transparent;
    if (radius > 43) return [192, 193, 198, 142];
    if (radius > 40) return silver;
    return black;
  });
  const input = data.slice();
  removeBackground(data, n, n);
  assert.deepEqual(data, input);
});

test('general mode removes a multicolour background with a distinct subject', () => {
  const data = fixture((x, y) => Math.hypot(x, y) < 25 ? red : x < 0 ? silver : [95, 160, 193, 255]);
  removeBackground(data, n, n, {mode: 'general'});
  assert.deepEqual(data, fixture((x, y) => Math.hypot(x, y) < 25 ? red : transparent));
});

test('manual mode preserves input and invalid dimensions are rejected', () => {
  const data = fixture(() => black);
  removeBackground(data, n, n, {mode: 'manual'});
  assert.deepEqual(data, fixture(() => black));
  assert.throws(() => removeBackground(data, 1, 2), /dimensions/);
});

test('ZIP includes valid records, CRC and an intact payload', async () => {
  const date = new Date(2026, 6, 15, 13, 17, 29);
  const blob = await makeZip([{name: 'a.png', blob: new Blob(['hello'])}], undefined, date);
  const bytes = Buffer.from(await blob.arrayBuffer());
  assert.equal(bytes.readUInt32LE(0), 0x04034b50);
  assert.equal(bytes.readUInt32LE(14), crc32(Buffer.from('hello')));
  assert.equal(bytes.readUInt16LE(10), (13 << 11) | (17 << 5) | 14);
  assert.equal(bytes.readUInt16LE(12), (46 << 9) | (7 << 5) | 15);
  assert.equal(bytes.readUInt16LE(28), 9);
  assert.equal(bytes.readUInt16LE(35), 0x5455);
  assert.equal(bytes.readInt32LE(40), date.getTime() / 1000);
  assert.equal(bytes.subarray(44, 49).toString(), 'hello');
  assert.equal(bytes.readUInt32LE(49), 0x02014b50);
  assert.deepEqual(bytes.subarray(35, 44), bytes.subarray(100, 109));
  assert.equal(bytes.readUInt32LE(bytes.length - 22), 0x06054b50);
  await assert.rejects(makeZip([{name: 'a', blob}], AbortSignal.abort()), /cancelled/);
});

test('lossless PNG encoder retains RGBA values and dimensions', async () => {
  const source = Uint8ClampedArray.of(0, 0, 0, 0, ...black, ...black, ...black);
  const png = await optimizePng({canvas: {width: 2, height: 2}, getImageData: () => ({data: source})});
  const bytes = Buffer.from(await png.arrayBuffer());
  assert.equal(bytes.readUInt32BE(16), 2);
  assert.equal(bytes.readUInt32BE(20), 2);
  const scan = inflateSync(bytes.subarray(41, 41 + bytes.readUInt32BE(33)));
  const decoded = Buffer.alloc(16);
  for (let y = 0; y < 2; y++) {
    for (let x = 0; x < 8; x++) {
      const offset = y * 8 + x;
      const filter = scan[y * 9];
      const prior = filter === 1 && x >= 4 ? decoded[offset - 4]
        : filter === 2 && y ? decoded[offset - 8] : 0;
      decoded[offset] = scan[y * 9 + x + 1] + prior;
    }
  }
  assert.deepEqual(decoded, Buffer.from(source));
  const date = new Date('2026-07-15T12:17:29Z');
  const stamped = await timestampPng(png, date);
  const output = Buffer.from(await stamped.arrayBuffer());
  const offset = bytes.length - 12;
  assert.equal(output.length - bytes.length, pngTimestampBytes);
  assert.deepEqual(output.subarray(0, offset), bytes.subarray(0, offset));
  assert.equal(output.toString('ascii', offset + 4, offset + 8), 'tIME');
  assert.deepEqual([...output.subarray(offset + 8, offset + 15)], [7, 234, 7, 15, 12, 17, 29]);
  assert.equal(output.readUInt32BE(offset + 15), crc32(output.subarray(offset + 4, offset + 15)));
  assert.deepEqual(output.subarray(offset + pngTimestampBytes), bytes.subarray(offset));
  assert.equal((await timestampPng(stamped, new Date('2026-12-08T18:23:02Z'))).size, stamped.size);
});

test('export filenames are safe and unique across case and Unicode normalization', async () => {
  const {exportName} = await import('../app/export.mjs');
  const used = new Set();
  assert.equal(exportName('Logo.png', used), 'Logo-fade.png');
  assert.equal(exportName('logo.jpg', used), 'logo-fade-2.png');
  assert.equal(exportName('../bad?.png', used), '_bad_-fade.png');
  assert.equal(exportName('Café.png', used), 'Café-fade.png');
  assert.equal(exportName('Cafe\u0301.png', used), 'Café-fade-2.png');
});

test('colour reduction preserves all alpha levels and exact RGB endpoints', async () => {
  const {reduceColours} = await import('../app/export.mjs');
  const data = Uint8ClampedArray.of(0, 0, 0, 255, 255, 255, 255, 0, 123, 65, 198, 105);
  const before = data.slice();
  reduceColours(data, 100);
  assert.deepEqual(data, before);
  reduceColours(data, 25);
  assert.deepEqual(data.slice(0, 8), before.slice(0, 8));
  assert.equal(data[11], 105);
  assert.notDeepEqual(data.slice(8, 11), before.slice(8, 11));
});
