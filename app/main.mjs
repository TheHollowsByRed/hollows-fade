import {makeZip} from './zip.mjs';
import {exportName, prepareExport, targetBytes, toPng} from './export.mjs';

const $ = id => document.getElementById(id);
const canvas = $('canvas');
const context = canvas.getContext('2d', {willReadFrequently: true});
const format = bytes => bytes < 1000 ? bytes + ' B' : bytes < 1000000
  ? (bytes / 1000).toFixed(1) + ' kB' : (bytes / 1000000).toFixed(2) + ' MB';
const jobs = [];
const filenames = new Set();
let thumbnailQueue = Promise.resolve();
let active;
let busy;
let previewToken = 0;
let before = false;
let history = [];
let redo = [];
let stroke;
let cursor;
let installPrompt;
let settingsOpen = false;
const desktopLayout = matchMedia('(min-width: 1000px)');

function message(id, text, tone = '') {
  const element = $(id);
  element.textContent = text;
  element.dataset.tone = tone;
  element.hidden = !text;
}

const status = (text, tone) => message('status', text, tone);
const exportStatus = (text, tone) => message('export-status', text, tone);

function jobStatus(job, text, tone = '') {
  job.label.textContent = text;
  job.label.dataset.tone = tone;
}

function syncControls() {
  $('studio').hidden = !desktopLayout.matches && !jobs.length && !settingsOpen;
  $('single-image').disabled = Boolean(busy);
  $('batch-entry').disabled = Boolean(busy);
  for (const id of ['process', 'clear']) $(id).disabled = !active || Boolean(busy);
  $('batch').disabled = !jobs.length || Boolean(busy);
  $('cancel').disabled = !busy;
  $('cancel').hidden = !busy;
  $('before').disabled = !active?.output || Boolean(busy);
  $('after').disabled = !active?.output || Boolean(busy);
  $('download').disabled = !active?.output || Boolean(busy);
  $('zip').disabled = !jobs.some(job => job.output) || Boolean(busy);
  $('undo').disabled = !history.length || before || Boolean(busy);
  $('tool').disabled = Boolean(busy);
  $('redo').disabled = !redo.length || before || Boolean(busy);
  for (const job of jobs) {
    job.button.disabled = Boolean(busy);
    job.button.setAttribute('aria-pressed', job === active);
  }
  for (const id of ['export-mode', 'quality', 'scale']) $(id).disabled = Boolean(busy);
  $('queue-count').textContent = jobs.length;
  $('queue-empty').hidden = Boolean(jobs.length);
  $('preview-name').textContent = active?.file.name ?? 'No image selected';
  $('viewport').dataset.editing = !before && $('tool').value !== 'view';
  $('before').setAttribute('aria-pressed', before || !active?.output);
  $('after').setAttribute('aria-pressed', !before && Boolean(active?.output));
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

function thumbnail(job, image) {
  thumbnailQueue = thumbnailQueue.then(async () => {
    if (!job.button.isConnected) return;
    try {
      guardSize(job.file);
      const bitmap = await createImageBitmap(job.file);
      const thumbnail = document.createElement('canvas');
      try {
        guardDimensions(bitmap);
        const scale = 48 / Math.max(bitmap.width, bitmap.height);
        thumbnail.width = Math.max(1, Math.round(bitmap.width * scale));
        thumbnail.height = Math.max(1, Math.round(bitmap.height * scale));
        thumbnail.getContext('2d').drawImage(bitmap, 0, 0, thumbnail.width, thumbnail.height);
        const blob = await toPng(thumbnail);
        if (!job.button.isConnected) return;
        job.thumbnailUrl = URL.createObjectURL(blob);
        image.src = job.thumbnailUrl;
      } finally {
        bitmap.close();
      }
    } catch {
      // A thumbnail failure does not stop the queue.
    }
  });
}

const thumbnails = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    thumbnails.unobserve(entry.target);
    const job = jobs.find(item => item.button === entry.target);
    if (job) thumbnail(job, job.button.querySelector('img'));
  }
}, {root: $('queue')});

function add(files) {
  if (busy || !files.length) return;
  const allowed = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/avif', 'image/bmp', 'image/x-ms-bmp']);
  let skipped = 0;
  for (const file of files) {
    if (!allowed.has(file.type)) {
      skipped++;
      continue;
    }
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'queue-item';
    button.title = file.name;
    const image = document.createElement('img');
    image.alt = '';
    const copy = document.createElement('span');
    copy.className = 'queue-copy';
    const name = document.createElement('strong');
    name.textContent = file.name;
    const label = document.createElement('small');
    copy.append(name, label);
    button.append(image, copy);
    item.append(button);
    const job = {file, name: exportName(file.name, filenames), button, label};
    jobs.push(job);
    jobStatus(job, 'Ready');
    button.onclick = () => {
      status(job.output ? sizeNote(job) : 'Ready to process ' + job.file.name);
      exportStatus('');
      select(job);
    };
    $('queue').append(item);
    thumbnails.observe(button);
  }
  if (!jobs.length) return status('Choose a PNG, JPEG, WebP, AVIF or BMP image.', 'error');
  status(jobs.length + ' image(s) queued.' + (skipped ? ' ' + skipped + ' unsupported file(s) skipped.' : ''));
  if (!active) {
    select(jobs[0]);
    if (!desktopLayout.matches) $('studio').scrollIntoView({block: 'start'});
  } else syncControls();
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
    return await toPng(surface);
  } finally {
    bitmap.close();
    surface.width = surface.height = 1;
  }
}

function sizeNote(job) {
  return 'Input ' + format(job.file.size) + ' · Result ' + format(job.output.size);
}

async function run(list) {
  if (busy || !list.length) return;
  const controller = new AbortController();
  busy = controller;
  syncControls();
  const settings = Object.fromEntries(['tolerance', 'refine', 'radius'].map(id => [id, +$(id).value]));
  settings.mode = $('mode').value;
  exportStatus('');
  const progress = $('progress');
  progress.max = list.length;
  progress.value = 0;
  const errors = [];
  try {
    for (const job of list) {
      if (controller.signal.aborted) break;
      status('Processing ' + job.file.name + ' (' + (progress.value + 1) + '/' + list.length + ')');
      jobStatus(job, 'Processing…');
      try {
        const result = await processJob(job, settings, controller.signal);
        controller.signal.throwIfAborted();
        if (job === active) remember(job.output || job.file);
        job.output = result;
        jobStatus(job, 'Done · ' + format(result.size), 'success');
      } catch (error) {
        if (controller.signal.aborted) jobStatus(job, job.output ? 'Previous result kept' : 'Cancelled');
        else {
          errors.push(job.file.name + ' · ' + error.message);
          jobStatus(job, job.output ? 'Failed · previous result kept' : 'Failed', 'error');
        }
      }
      progress.value++;
    }
    await select(active);
    status(controller.signal.aborted ? 'Cancelled. Completed PNGs are still available.'
      : errors.length ? errors.join(' · ') : list.length === 1 ? sizeNote(list[0])
      : list.length + ' images processed.', errors.length ? 'error' : controller.signal.aborted ? '' : 'success');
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
    const rendered = await toPng(canvas);
    busy.signal.throwIfAborted();
    remember(previous);
    job.output = rendered;
    jobStatus(job, 'Edited · ' + format(rendered.size), 'success');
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
  jobStatus(active, active.output ? 'Done · ' + format(active.output.size) : 'Ready');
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

function chooseFiles(multiple) {
  const input = $('files');
  input.multiple = multiple;
  input.click();
}

$('single-image').onclick = () => chooseFiles(false);
$('batch-entry').onclick = () => jobs.length ? run(jobs) : chooseFiles(true);
$('open-settings').onclick = () => {
  settingsOpen = true;
  syncControls();
  $('mode').focus();
};
$('open-about').onclick = () => $('about-fade').showModal();
$('close-about').onclick = () => $('about-fade').close();
$('drop').querySelector('label').onclick = () => { $('files').multiple = true; };
$('files').oncancel = () => { $('files').multiple = true; };
$('files').onchange = event => {
  add(event.target.files);
  event.target.value = '';
  event.target.multiple = true;
};
document.addEventListener('dragover', event => { if (event.dataTransfer.types.includes('Files')) event.preventDefault(); });
document.addEventListener('drop', event => { if (event.dataTransfer.files.length) event.preventDefault(); });
$('drop').ondragover = event => { event.preventDefault(); $('drop').classList.add('active'); };
$('drop').ondragleave = () => $('drop').classList.remove('active');
$('drop').ondrop = event => { event.preventDefault(); $('drop').classList.remove('active'); add(event.dataTransfer.files); };
$('settings').onsubmit = event => { event.preventDefault(); if (active) run([active]); };
$('batch').onclick = () => run(jobs);
$('cancel').onclick = () => busy?.abort();
$('clear').onclick = () => {
  for (const job of jobs) {
    thumbnails.unobserve(job.button);
    if (job.thumbnailUrl) URL.revokeObjectURL(job.thumbnailUrl);
  }
  jobs.length = 0;
  filenames.clear();
  $('queue').replaceChildren();
  $('progress').value = 0;
  select(undefined);
  $('files').focus();
  status('Choose an image to begin.');
  exportStatus('');
};

async function showVersion(original) {
  if (!active || busy) return;
  before = original;
  syncControls();
  try {
    await draw((!before && active.output) || active.file);
  } catch (error) {
    status(error.message, 'error');
  }
}
$('before').onclick = () => showVersion(true);
$('after').onclick = () => showVersion(false);
$('tool').onchange = syncControls;
$('mode').onchange = () => { $('radius-label').hidden = $('mode').value !== 'rounded'; };
$('zoom').oninput = sizePreview;
desktopLayout.addEventListener('change', syncControls);
new ResizeObserver(sizePreview).observe($('viewport'));
$('backdrop').onchange = $('color').oninput = () => {
  const value = $('backdrop').value;
  $('color').hidden = value !== 'custom';
  $('viewport').classList.toggle('checker', value === 'checker');
  $('viewport').style.backgroundColor = value === 'checker' ? '' : value === 'custom' ? $('color').value : value;
};
$('undo').onclick = () => stepHistory(history, redo);
$('redo').onclick = () => stepHistory(redo, history);
function updateExportOptions() {
  const mode = $('export-mode').value;
  $('quality-control').hidden = !['colour', 'target'].includes(mode);
  $('scale-control').hidden = mode !== 'target';
  $('quality-value').value = $('quality').value + '%';
  $('scale-value').value = $('scale').value + '%';
  $('export-help').textContent = {
    original: 'Original dimensions and colour quality.',
    lossless: 'Smaller PNG when possible. Pixels and dimensions are preserved.',
    colour: 'Reduces colour detail at the same dimensions. Transparency is preserved.',
    target: 'Tries lossless first. Settings below 100% permit colour reduction or resizing to try to reach 1 MB.',
  }[mode];
  exportStatus('');
}
$('export-mode').onchange = $('quality').oninput = $('scale').oninput = updateExportOptions;

function exportNote(job, result, mode) {
  const details = ['Input ' + format(job.file.size), 'PNG ' + format(result.blob.size)];
  if (result.width) details.push(result.width + ' × ' + result.height);
  if (result.quality < 100) details.push(result.quality + '% colour detail');
  if (result.scale < 100) details.push(result.scale + '% dimensions');
  if (mode === 'target') details.push(result.blob.size < targetBytes ? 'Under 1 MB' : '1 MB target could not be reached within your settings');
  return details.join(' · ');
}

async function download(list, zip) {
  if (busy || !list.length) return;
  const controller = new AbortController();
  busy = controller;
  syncControls();
  const options = {mode: $('export-mode').value, quality: +$('quality').value, scale: +$('scale').value};
  const entries = [];
  const notes = [];
  let missed = 0;
  let adjusted = 0;
  try {
    for (const job of list) {
      exportStatus('Preparing ' + job.file.name + ' (' + (entries.length + 1) + '/' + list.length + ')');
      const result = await prepareExport(job.output, options, controller.signal);
      entries.push({name: job.name, blob: result.blob});
      if (options.mode === 'target' && result.blob.size >= targetBytes) missed++;
      if (result.quality < 100 || result.scale < 100) adjusted++;
      notes.push(exportNote(job, result, options.mode));
    }
    const blob = zip ? await makeZip(entries, controller.signal) : entries[0].blob;
    controller.signal.throwIfAborted();
    save(blob, zip ? 'The Hollows - Fade Images.zip' : entries[0].name);
    exportStatus(zip ? 'ZIP ready · ' + entries.length + ' PNGs · ' + format(blob.size)
      + (adjusted ? ' · ' + adjusted + ' exported with adjusted colour or dimensions' : '')
      + (missed ? ' · ' + missed + ' missed the 1 MB target' : '') : notes[0], missed ? '' : 'success');
  } catch (error) {
    exportStatus(controller.signal.aborted ? 'Export cancelled.' : error.message, controller.signal.aborted ? '' : 'error');
  } finally {
    busy = undefined;
    syncControls();
  }
}
$('download').onclick = () => download(active?.output ? [active] : [], false);
$('zip').onclick = () => download(jobs.filter(job => job.output), true);

const installHelp = $('install-help');
function markInstalled() {
  $('install').hidden = true;
}
addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  installPrompt = event;
});
addEventListener('appinstalled', markInstalled);
if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) markInstalled();
$('install-close').onclick = () => installHelp.close();
$('install').onclick = async () => {
  if (installPrompt) {
    const prompt = installPrompt;
    installPrompt = undefined;
    try {
      await prompt.prompt();
      if ((await prompt.userChoice).outcome === 'accepted') markInstalled();
    } catch {
      status('The browser could not start installation. Try its menu.', 'error');
    }
    return;
  }
  $('install-message').textContent = 'Open your browser’s menu and look for Install app or Add to Home Screen. On iPhone, use Safari’s Share menu. If installation is unavailable, you can use Fade in this tab.';
  installHelp.showModal();
};
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => status('Offline setup failed. Reload over HTTPS or localhost.', 'error'));
}
for (const id of ['tolerance', 'refine', 'radius']) {
  $(id).oninput = () => { $(id + '-value').value = $(id).value; };
}
syncControls();
