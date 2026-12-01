const encoder = new TextEncoder();
const crcTable = Uint32Array.from({length: 256}, (_, n) => {
  for (let bit = 0; bit < 8; bit++) n = n & 1 ? (n >>> 1) ^ 0xedb88320 : n >>> 1;
  return n;
});

export function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 255];
  return (crc ^ 0xffffffff) >>> 0;
}

async function checksum(blob, signal) {
  let crc = 0xffffffff;
  for await (const chunk of blob.stream()) {
    if (signal?.aborted) throw new Error('ZIP cancelled.');
    for (const byte of chunk) crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 255];
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export async function makeZip(files, signal) {
  const items = [];
  const directory = [];
  let offset = 0;
  let directorySize = 0;
  if (files.length > 65535) throw new Error('Too many files for one ZIP.');
  for (const {name, blob} of files) {
    if (signal?.aborted) throw new Error('ZIP cancelled.');
    const filename = encoder.encode(name);
    if (offset + blob.size + directorySize + 1024 > 0xffffffff) {
      throw new Error('The ZIP exceeds 4 GB. Export fewer images at a time.');
    }
    const crc = await checksum(blob, signal);
    const local = new DataView(new ArrayBuffer(30));
    const central = new DataView(new ArrayBuffer(46));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(6, 0x800, true);
    local.setUint16(12, 33, true);
    local.setUint32(14, crc, true);
    local.setUint32(18, blob.size, true);
    local.setUint32(22, blob.size, true);
    local.setUint16(26, filename.length, true);
    central.setUint32(0, 0x02014b50, true);
    central.setUint16(4, 20, true);
    new Uint8Array(central.buffer).set(new Uint8Array(local.buffer, 4, 26), 6);
    central.setUint32(42, offset, true);
    items.push(local.buffer, filename, blob);
    directory.push(central.buffer, filename);
    offset += 30 + filename.length + blob.size;
    directorySize += 46 + filename.length;
  }
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, directorySize, true);
  end.setUint32(16, offset, true);
  return new Blob([...items, ...directory, end.buffer], {type: 'application/zip'});
}
