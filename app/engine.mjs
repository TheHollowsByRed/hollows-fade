export function removeBackground(data, width, height, {mode = 'auto', tolerance = 22, refine = 1, radius = 22} = {}) {
  const size = width * height;
  if (!Number.isSafeInteger(size) || size < 1 || data.length !== size * 4) {
    throw new Error('The image dimensions are invalid.');
  }

  const rim = [];
  for (let n = 0; n < 48; n++) {
    const x = Math.floor(n * (width - 1) / 47);
    const y = Math.floor(n * (height - 1) / 47);
    rim.push(x, size - width + x, y * width, y * width + width - 1);
  }
  const transparentRim = rim.filter(i => data[4 * i + 3] === 0).length >= rim.length / 2;
  const bins = new Map();
  for (const i of rim) {
    const p = i * 4;
    if (data[p + 3] === 0) continue;
    const rgb = [data[p], data[p + 1], data[p + 2]];
    const key = rgb.map(channel => channel >> 4).join(',');
    const bin = bins.get(key) ?? {rgb, count: 0};
    bin.count++;
    bins.set(key, bin);
  }
  const backgrounds = [...bins.values()].sort((a, b) => b.count - a.count);
  const background = backgrounds[0]?.rgb ?? [0, 0, 0];
  const palette = mode === 'general'
    ? backgrounds.filter(bin => bin.count >= 3).slice(0, 8).map(bin => bin.rgb)
    : [background];

  if (mode === 'manual') return {removed: 0, normalized: 0};
  const reached = new Uint8Array(size);
  const queue = new Int32Array(size);
  let head = 0;
  let tail = 0;

  function protectedCore(i) {
    const x = Math.abs((i % width + 0.5) * 2 / width - 1);
    const y = Math.abs((Math.floor(i / width) + 0.5) * 2 / height - 1);
    if (mode === 'circle') return x * x + y * y < 0.72 ** 2;
    if (mode !== 'rounded') return false;
    const corner = Math.max(0.08, radius / 50);
    const dx = Math.max(0, x - (0.78 - corner));
    const dy = Math.max(0, y - (0.78 - corner));
    return dx * dx + dy * dy < corner * corner;
  }

  function visit(i) {
    if (reached[i]) return;
    reached[i] = 1;
    const p = 4 * i;
    if (data[p + 3] !== 0) {
      if (transparentRim || protectedCore(i)) return;
      if (!palette.some(rgb => Math.max(
        Math.abs(data[p] - rgb[0]),
        Math.abs(data[p + 1] - rgb[1]),
        Math.abs(data[p + 2] - rgb[2]),
      ) <= tolerance)) return;
    }
    reached[i] = 2;
    queue[tail++] = i;
  }

  for (let x = 0; x < width; x++) {
    visit(x);
    visit(size - width + x);
  }
  for (let y = 0; y < height; y++) {
    visit(y * width);
    visit(y * width + width - 1);
  }
  while (head < tail) {
    const i = queue[head++];
    if (i >= width) visit(i - width);
    if (i < size - width) visit(i + width);
    if (i % width !== 0) visit(i - 1);
    if (i % width !== width - 1) visit(i + 1);
  }

  const adjacent = i => (
    (i >= width && reached[i - width] === 2) ||
    (i < size - width && reached[i + width] === 2) ||
    (i % width !== 0 && reached[i - 1] === 2) ||
    (i % width !== width - 1 && reached[i + 1] === 2)
  );

  let removed = 0;
  let normalized = 0;
  for (let i = 0; i < size; i++) {
    const p = 4 * i;
    if (reached[i] === 2) {
      if (data[p + 3] !== 0) removed++;
      data.fill(0, p, p + 4);
    } else if (mode !== 'general' && data[p + 3] >= 250 && data[p + 3] < 255 &&
      data[p] === 0 && data[p + 1] === 0 && data[p + 2] === 0 && !adjacent(i)) {
      data[p + 3] = 255;
      normalized++;
    } else if (!transparentRim && refine > 0 && data[p + 3] === 255 && adjacent(i)) {
      const distance = Math.max(...background.map((value, channel) => Math.abs(data[p + channel] - value)));
      const range = 12 * refine;
      if (distance > tolerance && distance < tolerance + range) {
        const alpha = Math.max(0.2, (distance - tolerance) / range);
        for (let channel = 0; channel < 3; channel++) {
          data[p + channel] = background[channel] + (data[p + channel] - background[channel]) / alpha;
        }
        data[p + 3] = Math.round(255 * alpha);
      }
    }
  }
  return {removed, normalized};
}
