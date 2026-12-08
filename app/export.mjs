import {optimizePng, pngTimestampBytes} from './png.mjs';

export const targetBytes = 1_000_000;
// Reserve space for the timestamp added to each prepared PNG.
const targetPayloadBytes = targetBytes - pngTimestampBytes;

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
  if (options.mode === 'original' || (options.mode === 'target' && original.size < targetPayloadBytes)) {
    return {blob: original, quality: 100, scale: 100};
  }

  const image = await createImageBitmap(original);
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d', {willReadFrequently: true});
  try {
    async function render(quality, scale, tryLossless = false) {
      signal.throwIfAborted();
      const {width, height} = dimensions(image, scale);
      canvas.width = width;
      canvas.height = height;
      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = 'high';
      context.drawImage(image, 0, 0, width, height);
      if (quality < 100) {
        const rgba = context.getImageData(0, 0, width, height);
        reduceColours(rgba.data, quality);
        context.putImageData(rgba, 0, 0);
      }
      let blob = quality === 100 && scale === 100 ? original : await toPng(canvas);
      if ('CompressionStream' in globalThis && (options.mode !== 'target' ||
          (blob.size >= targetPayloadBytes && (tryLossless || blob.size <= 1.15 * targetPayloadBytes)))) {
        const optimized = await optimizePng(context, signal);
        if (optimized.size < blob.size) blob = optimized;
      }
      signal.throwIfAborted();
      return {blob, width, height, quality, scale};
    }

    if (options.mode === 'colour') return await render(options.quality, 100);
    let smallest = await render(100, 100, true);
    if (options.mode !== 'target' || smallest.blob.size < targetPayloadBytes) return smallest;

    async function measure(quality, scale, tryLossless = false) {
      const result = await render(quality, scale, tryLossless);
      if (result.blob.size < smallest.blob.size) smallest = result;
      return result;
    }

    // Try the full-size colour floor first. If it fits, seek higher detail
    // without resizing. A bounded search keeps batch export work predictable.
    async function improve(fit, ceiling, field) {
      let upper = ceiling;
      for (let attempt = 0; attempt < 4 && upper - fit[field] > 1; attempt++) {
        const value = Math.floor((upper + fit[field]) / 2);
        const candidate = await measure(field === 'quality' ? value : fit.quality,
          field === 'scale' ? value : fit.scale);
        if (candidate.blob.size < targetPayloadBytes) fit = candidate;
        else upper = value;
      }
      return fit;
    }

    if (options.quality < 100) {
      const fullSize = await measure(options.quality, 100, true);
      if (fullSize.blob.size < targetPayloadBytes) return await improve(fullSize, 100, 'quality');
    }
    if (options.scale < 100) {
      const minimum = await measure(options.quality, options.scale, true);
      if (minimum.blob.size < targetPayloadBytes) {
        const largest = await improve(minimum, 100, 'scale');
        const fullColour = largest.quality < 100 ? await measure(100, largest.scale) : largest;
        if (fullColour.blob.size < targetPayloadBytes) return fullColour;
        return await improve(largest, 100, 'quality');
      }
    }
    return smallest;
  } finally {
    image.close();
    canvas.width = canvas.height = 1;
  }
}
