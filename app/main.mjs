import {makeZip} from './zip.mjs';
import {optimizePng} from './png.mjs';

const $ = id => document.getElementById(id);
const canvas = $('canvas');
const context = canvas.getContext('2d', {willReadFrequently: true});
const format = bytes => bytes < 1000 ? bytes + ' B' : bytes < 1000000
  ? (bytes / 1000).toFixed(1) + ' kB' : (bytes / 1000000).toFixed(2) + ' MB';
const jobs = [];
let active;
let busy;
let previewToken = 0;
let before = false;
let history = [];
let redo = [];
let stroke;
let cursor;
let installPrompt;

const status = text => { $('status').textContent = text; };
const png = surface => new Promise((resolve, reject) => surface.toBlob(
  blob => blob ? resolve(blob) : reject(new Error('PNG encoding failed.')), 'image/png',
));

function syncControls() {
  for (const id of ['process', 'before', 'clear']) $(id).disabled = !active || Boolean(busy);
  $('batch').disabled = !jobs.length || Boolean(busy);
  $('cancel').disabled = !busy;
  $('download').disabled = !active?.output || Boolean(busy);
  $('zip').disabled = !jobs.some(job => job.output) || Boolean(busy);
  $('undo').disabled = !history.length || before || Boolean(busy);
  $('tool').disabled = Boolean(busy);
  $('redo').disabled = !redo.length || before || Boolean(busy);
  $('queue').disabled = Boolean(busy);
  $('files').disabled = Boolean(busy);
}

function sizePreview() {
  const zoom = Number($('zoom').value) / 100;
  const fit = Math.min(1, $('viewport').clientWidth / canvas.width, $('viewport').clientHeight / canvas.height);
  canvas.style.width = Math.max(1, canvas.width * fit * zoom) + 'px';
  $('zoom-value').value = Math.round(zoom * 100) + '%';
}

async function draw(blob) {
  const token = ++previewToken;
  guardSize(blob);
  const image = await createImageBitmap(blob);
  try {
    if (token !== previewToken) return;
    guardDimensions(image);
    canvas.width = image.width;
    canvas.height = image.height;
    context.drawImage(image, 0, 0);
    canvas.hidden = false;
    $('placeholder').hidden = true;
    sizePreview();
  } finally {
    image.close();
  }
}

async function select(job) {
  if (active !== job) {
    history = [];
    redo = [];
  }
  active = job;
  cursor = undefined;
  before = false;
  $('before').setAttribute('aria-pressed', 'false');
  $('before').textContent = 'Show original';
  syncControls();
  try {
    if (job) await draw(job.output || job.file);
    else {
      previewToken++;
      canvas.width = canvas.height = 1;
      canvas.hidden = true;
      $('placeholder').hidden = false;
    }
  } catch (error) {
    canvas.hidden = true;
    $('placeholder').hidden = false;
    status(error.message || 'This image could not be opened. Try a PNG, JPEG or WebP image.');
  }
}

function add(files) {
  if (busy || !files.length) return;
  for (const file of files) {
    if (!file.type.startsWith('image/')) continue;
    const base = file.name.replace(/\.[^.]+$/, '').replace(/[\\/]/g, '_');
    const name = base + '-fade' + (jobs.length ? '-' + (jobs.length + 1) : '') + '.png';
    jobs.push({file, name});
    $('queue').add(new Option(file.name, jobs.length - 1));
  }
  if (!jobs.length) return status('Choose a supported image file.');
  $('queue').selectedIndex = jobs.indexOf(active) < 0 ? 0 : jobs.indexOf(active);
  select(jobs[$('queue').selectedIndex]);
  status(jobs.length + ' image(s) ready.');
}

function guardSize(file) {
  if (file.size > 64 * 1024 * 1024) throw new Error('This file exceeds the 64 MB input limit.');
}

function guardDimensions(image) {
  if (image.width * image.height > 16_000_000 || Math.max(image.width, image.height) > 8192) {
    throw new Error('This image exceeds the 16-megapixel or 8,192-pixel edge limit.');
  }
}

async function processJob(job, settings, signal) {
  guardSize(job.file);
  const bitmap = await createImageBitmap(job.file);
  const surface = document.createElement('canvas');
  try {
    guardDimensions(bitmap);
    surface.width = bitmap.width;
    surface.height = bitmap.height;
    const work = surface.getContext('2d', {willReadFrequently: true});
    work.drawImage(bitmap, 0, 0);
    bitmap.close();
    signal.throwIfAborted();
    const pixels = work.getImageData(0, 0, surface.width, surface.height).data;
    const changed = await new Promise((resolve, reject) => {
      const worker = new Worker(new URL('./worker.mjs', import.meta.url), {type: 'module'});
      const cancel = () => finish(reject, signal.reason);
      function finish(callback, value) {
        worker.terminate();
        signal.removeEventListener('abort', cancel);
        callback(value);
      }
      signal.addEventListener('abort', cancel, {once: true});
      worker.onerror = () => finish(reject, new Error('The image processing worker stopped.'));
      worker.onmessage = ({data}) => data.error
        ? finish(reject, new Error(data.error)) : finish(resolve, data);
      worker.postMessage({pixels: pixels.buffer, width: surface.width, height: surface.height, options: settings}, [pixels.buffer]);
    });
    work.putImageData(new ImageData(new Uint8ClampedArray(changed.pixels), surface.width, surface.height), 0, 0);
    return await encode(work, settings.compress);
  } finally {
    bitmap.close();
    surface.width = surface.height = 1;
  }
}

async function encode(surface, compress) {
  const standard = await png(surface.canvas);
  let output = standard;
  if (compress && standard.size >= 1_000_000 && 'CompressionStream' in window) {
    const optimized = await optimizePng(surface);
    if (optimized.size < standard.size) output = optimized;
  }
  return {output, standardSize: standard.size, compress};
}

function sizeNote(job) {
  const target = job.compress ? job.output.size < 1_000_000 ? ' · under 1 MB'
    : ' · 1 MB target not reached at the original dimensions and colour quality' : '';
  return 'Original ' + format(job.file.size) + ' · PNG ' + format(job.output.size) + target;
}

async function run(list) {
  if (busy || !list.length) return;
  const controller = new AbortController();
  busy = controller;
  syncControls();
  const settings = Object.fromEntries(['tolerance', 'refine', 'radius'].map(id => [id, +$(id).value]));
  settings.mode = $('mode').value;
  settings.compress = $('compress').checked;
  const progress = $('progress');
  progress.max = list.length;
  progress.value = 0;
  const errors = [];
  try {
    for (const job of list) {
      if (controller.signal.aborted) break;
      status('Processing ' + job.file.name + ' (' + (progress.value + 1) + '/' + list.length + ')');
      try {
        const result = await processJob(job, settings, controller.signal);
        controller.signal.throwIfAborted();
        if (job === active) remember(job.output || job.file);
        Object.assign(job, result);
        $('queue').options[jobs.indexOf(job)].textContent = job.file.name + ' · ' + format(job.output.size);
      } catch (error) {
        if (!controller.signal.aborted) errors.push(job.file.name + ' — ' + error.message);
      }
      progress.value++;
    }
    await select(active);
    status(controller.signal.aborted ? 'Cancelled. Completed PNGs are still available.'
      : errors.length ? errors.join(' · ') : list.length === 1 ? sizeNote(list[0])
      : list.length + ' images processed. ' + list.filter(job => job.compress && job.output.size >= 1_000_000).length + ' missed the compression target.');
  } finally {
    busy = undefined;
    syncControls();
  }
}

function save(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

async function beginStroke() {
  if (stroke || busy || !active || before || $('tool').value === 'view' || canvas.hidden) return;
  const job = active;
  const original = await createImageBitmap(job.file);
  if (active !== job || before || busy) {
    original.close();
    return;
  }
  const source = document.createElement('canvas');
  source.width = canvas.width;
  source.height = canvas.height;
  const brushContext = source.getContext('2d');
  brushContext.drawImage(original, 0, 0);
  original.close();
  stroke = {job, previous: job.output || job.file, source, tool: $('tool').value};
}

function paint(x, y) {
  if (!stroke) return;
  const radius = Number($('brush').value) / 2;
  const start = stroke.last || {x, y};
  const length = Math.hypot(x - start.x, y - start.y);
  const steps = Math.max(1, Math.ceil(length / Math.max(1, radius / 2)));
  for (let step = 0; step <= steps; step++) {
    context.save();
    context.beginPath();
    context.arc(start.x + (x - start.x) * step / steps, start.y + (y - start.y) * step / steps, radius, 0, Math.PI * 2);
    context.clip();
    context.clearRect(0, 0, canvas.width, canvas.height);
    if (stroke.tool === 'restore') context.drawImage(stroke.source, 0, 0);
    context.restore();
  }
  stroke.last = {x, y};
}

function remember(previous) {
  history.push(previous);
  if (history.length > 10) history.shift();
  redo = [];
}

async function finishStroke() {
  if (!stroke) return;
  const {job, previous, source} = stroke;
  stroke = undefined;
  source.width = source.height = 1;
  busy = new AbortController();
  syncControls();
  try {
    const rendered = await encode(context, $('compress').checked);
    busy.signal.throwIfAborted();
    remember(previous);
    Object.assign(job, rendered);
    status(sizeNote(job));
  } catch (error) {
    await draw(previous);
    status(error.message);
  } finally {
    busy = undefined;
    syncControls();
  }
}

async function stepHistory(from, to) {
  if (!from.length || !active) return;
  to.push(active.output || active.file);
  const value = from.pop();
  active.output = value === active.file ? undefined : value;
  await draw(value);
  syncControls();
}

function point(event) {
  const rect = canvas.getBoundingClientRect();
  return [(event.clientX - rect.left) * canvas.width / rect.width, (event.clientY - rect.top) * canvas.height / rect.height];
}

let brushPress;
canvas.onpointerdown = async event => {
  if ($('tool').value === 'view' || busy || before || !active || brushPress) return;
  brushPress = event.pointerId;
  canvas.setPointerCapture(event.pointerId);
  const coordinates = point(event);
  try {
    await beginStroke();
    paint(...coordinates);
    if (brushPress !== event.pointerId) await finishStroke();
  } catch (error) {
    brushPress = undefined;
    status(error.message);
  }
};
canvas.onpointermove = event => {
  if (brushPress === event.pointerId) paint(...point(event));
};
canvas.onpointerup = canvas.onpointercancel = event => {
  if (brushPress !== event.pointerId) return;
  brushPress = undefined;
  finishStroke();
};
canvas.onkeydown = async event => {
  if ($('tool').value === 'view' || busy || before) return;
  cursor ??= [Math.floor(canvas.width / 2), Math.floor(canvas.height / 2)];
  const moves = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]};
  if (moves[event.key]) {
    event.preventDefault();
    cursor = moves[event.key].map((delta, index) => Math.max(0, Math.min(
      (index ? canvas.height : canvas.width) - 1, cursor[index] + delta * (event.shiftKey ? 10 : 1),
    )));
    status('Brush position ' + cursor.join(', '));
  } else if (event.key === ' ' && !event.repeat) {
    event.preventDefault();
    await beginStroke();
    paint(...cursor);
    await finishStroke();
  }
};

$('files').onchange = event => { add(event.target.files); event.target.value = ''; };
document.addEventListener('dragover', event => { if (event.dataTransfer.types.includes('Files')) event.preventDefault(); });
document.addEventListener('drop', event => { if (event.dataTransfer.files.length) event.preventDefault(); });
$('drop').ondragover = event => { event.preventDefault(); $('drop').classList.add('active'); };
$('drop').ondragleave = () => $('drop').classList.remove('active');
$('drop').ondrop = event => { event.preventDefault(); $('drop').classList.remove('active'); add(event.dataTransfer.files); };
$('settings').onsubmit = event => { event.preventDefault(); if (active) run([active]); };
$('batch').onclick = () => run(jobs);
$('cancel').onclick = () => busy?.abort();
$('queue').onchange = async () => {
  const job = jobs[$('queue').selectedIndex];
  if (!job) return;
  status(job.output ? sizeNote(job) : 'Ready to process ' + job.file.name);
  await select(job);
};
$('clear').onclick = () => {
  jobs.length = 0;
  $('queue').replaceChildren();
  $('progress').value = 0;
  select(undefined);
  status('Choose an image to begin.');
};
$('before').onclick = async () => {
  before = !before;
  $('before').setAttribute('aria-pressed', before);
  $('before').textContent = before ? 'Show result' : 'Show original';
  await draw((!before && active.output) || active.file);
  syncControls();
};
$('mode').onchange = () => { $('radius-label').hidden = $('mode').value !== 'rounded'; };
$('tolerance').oninput = () => { $('tolerance-value').value = $('tolerance').value; };
$('zoom').oninput = sizePreview;
window.addEventListener('resize', sizePreview);
$('backdrop').onchange = $('color').oninput = () => {
  const value = $('backdrop').value;
  $('color').hidden = value !== 'custom';
  $('viewport').classList.toggle('checker', value === 'checker');
  $('viewport').style.backgroundColor = value === 'checker' ? '' : value === 'custom' ? $('color').value : value;
};
$('undo').onclick = () => stepHistory(history, redo);
$('redo').onclick = () => stepHistory(redo, history);
$('download').onclick = () => save(active.output, active.name);
$('zip').onclick = async () => {
  busy = new AbortController();
  syncControls();
  status('Creating ZIP…');
  try {
    const blob = await makeZip(jobs.filter(job => job.output).map(job => ({name: job.name, blob: job.output})), busy.signal);
    busy.signal.throwIfAborted();
    save(blob, 'The Hollows - Fade Images.zip');
    status('ZIP ready · ' + format(blob.size));
  } catch (error) {
    status(busy.signal.aborted ? 'ZIP cancelled.' : error.message);
  } finally {
    busy = undefined;
    syncControls();
  }
};

addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  installPrompt = event;
  $('install').hidden = false;
});
$('install').onclick = async () => {
  await installPrompt?.prompt();
  installPrompt = undefined;
  $('install').hidden = true;
};
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => status('Offline setup failed. Reload over HTTPS or localhost.'));
}
