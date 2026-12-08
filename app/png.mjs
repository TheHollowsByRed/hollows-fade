import {crc32} from './zip.mjs';

function chunk(type, bytes) {
  const output = new Uint8Array(12 + bytes.length);
  const view = new DataView(output.buffer);
  view.setUint32(0, bytes.length);
  output.set(new TextEncoder().encode(type), 4);
  output.set(bytes, 8);
  view.setUint32(8 + bytes.length, crc32(output.subarray(4, -4)));
  return output;
}

export const pngTimestampBytes = 19;

export async function timestampPng(png, date) {
  const data = Uint8Array.of(0, 0, date.getUTCMonth() + 1, date.getUTCDate(),
    date.getUTCHours(), date.getUTCMinutes(), date.getUTCSeconds());
  new DataView(data.buffer).setUint16(0, date.getUTCFullYear());
  const timestamp = chunk('tIME', data);
  const bytes = new DataView(await png.arrayBuffer());
  for (let offset = 8; offset + 12 <= bytes.byteLength;) {
    const end = offset + 12 + bytes.getUint32(offset);
    if (end > bytes.byteLength) break;
    const type = bytes.getUint32(offset + 4);
    // Replace an existing timestamp or insert before the terminal IEND.
    if (type === 0x74494d45 || type === 0x49454e44) {
      const rest = type === 0x74494d45 ? end : offset;
      return new Blob([png.slice(0, offset), timestamp, png.slice(rest)], {type: 'image/png'});
    }
    offset = end;
  }
  throw new Error('PNG timestamp could not be written.');
}

export async function optimizePng(context, signal) {
  const {width, height} = context.canvas;
  const {data} = context.getImageData(0, 0, width, height);
  const stride = width * 4;
  let y = 0;
  const rows = new ReadableStream({
    pull(controller) {
      signal?.throwIfAborted();
      if (y === height) return controller.close();
      const candidates = Array.from({length: 3}, () => new Uint8Array(stride + 1));
      const scores = [0, 0, 0];
      candidates.forEach((row, index) => row[0] = index);
      const start = y * stride;
      for (let x = 0; x < stride; x++) {
        const value = data[start + x];
        candidates[0][x + 1] = value;
        candidates[1][x + 1] = value - (x >= 4 ? data[start + x - 4] : 0);
        candidates[2][x + 1] = value - (y ? data[start + x - stride] : 0);
        for (let f = 0; f < 3; f++) {
          const filtered = candidates[f][x + 1];
          scores[f] += Math.min(filtered, 256 - filtered);
        }
      }
      y++;
      controller.enqueue(candidates[scores.indexOf(Math.min(...scores))]);
    },
  });
  const compressed = new Uint8Array(await new Response(rows.pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
  const header = new Uint8Array(13);
  const view = new DataView(header.buffer);
  view.setUint32(0, width);
  view.setUint32(4, height);
  header.set([8, 6], 8);
  return new Blob([
    Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10),
    chunk('IHDR', header), chunk('IDAT', compressed), chunk('IEND', new Uint8Array()),
  ], {type: 'image/png'});
}
