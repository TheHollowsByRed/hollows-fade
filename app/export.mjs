import {optimizePng} from './png.mjs';

export const targetBytes = 1_000_000;

export function exportName(filename, used) {
  const stem = Array.from(filename.normalize('NFC').replace(/\.[^.]+$/, '')
    .replace(/[<>:"/\\|?*\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g, '_')
    .replace(/^[.\s]+|[.\s]+$/g, '')).slice(0, 48).join('') || 'image';
  let name = stem + '-fade.png';
  let suffix = 2;
  while (used.has(name.toLowerCase())) name = stem + '-fade-' + suffix++ + '.png';
  used.add(name.toLowerCase());
  return name;
}

export function reduceColours(pixels, quality) {
  if (quality >= 100) return;
  const levels = Math.round(8 + quality * 0.56);
  const mapped = Uint8Array.from({length: 256}, (_, value) =>
    Math.round(Math.round(value * (levels - 1) / 255) * 255 / (levels - 1)));
  for (let i = 0; i < pixels.length; i += 4) {
    for (let channel = 0; channel < 3; channel++) pixels[i + channel] = mapped[pixels[i + channel]];
  }
}

export const toPng = canvas => new Promise((resolve, reject) => canvas.toBlob(
  blob => blob ? resolve(blob) : reject(new Error('PNG encoding failed.')), 'image/png',
));

function dimensions(original, scale) {
  return {
    width: Math.max(1, Math.round(original.width * scale / 100)),
    height: Math.max(1, Math.round(original.height * scale / 100)),
  };
}

export async function prepareExport(original, options, signal) {
  signal.throwIfAborted();
  if (options.mode === 'original') return {blob: original, quality: 100, scale: 100};

  const image = await createImageBitmap(original);
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d', {willReadFrequently: true});
  try {
    async function render(quality, scale) {
      signal.throwIfAborted();
      const {width, height} = dimensions(image, scale);
      canvas.width = width;
      canvas.height = height;
      context.imageSmoothingQuality = 'high';
      context.drawImage(image, 0, 0, width, height);
      if (quality < 100) {
        const rgba = context.getImageData(0, 0, width, height);
        reduceColours(rgba.data, quality);
        context.putImageData(rgba, 0, 0);
      }
      let blob = quality === 100 && scale === 100 ? original : await toPng(canvas);
      if ('CompressionStream' in globalThis && (options.mode !== 'target' || blob.size >= targetBytes)) {
        const optimized = await optimizePng(context, signal);
        if (optimized.size < blob.size) blob = optimized;
      }
      signal.throwIfAborted();
      return {blob, width, height, quality, scale};
    }

    if (options.mode === 'colour') return await render(options.quality, 100);
    let best = await render(100, 100);
    if (options.mode !== 'target' || best.blob.size < targetBytes) return best;

    // Try colour first to preserve dimensions, then resize only within the user's limit.
    const candidates = [];
    if (options.quality < 100) candidates.push([options.quality, 100]);
    if (options.scale < 100) {
      candidates.push([100, options.scale]);
      if (options.quality < 100) candidates.push([options.quality, options.scale]);
    }
    for (const [quality, scale] of candidates) {
      const candidate = await render(quality, scale);
      if (candidate.blob.size < best.blob.size) best = candidate;
      if (candidate.blob.size < targetBytes) return candidate;
    }
    return best;
  } finally {
    image.close();
    canvas.width = canvas.height = 1;
  }
}
