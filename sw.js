const legacyCacheName = 'hollows-fade-v1';
const cachePrefix = 'hollows-fade:' + self.registration.scope + ':';
const cacheName = cachePrefix + 'v11';
const shell = ['./', './index.html', './manifest.webmanifest', './app/style.css', './app/main.mjs',
  './app/engine.mjs', './app/worker.mjs', './app/zip.mjs', './app/export.mjs', './app/png.mjs', './app/favicon.ico', './app/icon-180.png',
  './app/hollows-master-crest.png', './app/fade-banner.webp', './app/upload-raven.webp', './app/icon-192.png', './app/icon-512.png', './app/icon-maskable.png'];
const shellUrls = new Set(shell.map(path => new URL(path, self.registration.scope).href));

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(shell.map(path =>
    new Request(path, {cache: 'reload'}),
  ))));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key =>
    (key === legacyCacheName || key.startsWith(cachePrefix)) && key !== cacheName,
  ).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const isShell = shellUrls.has(event.request.url);
  if (!isShell && (event.request.mode !== 'navigate' ||
      !event.request.url.startsWith(self.registration.scope))) return;
  event.respondWith(caches.open(cacheName).then(async cache => {
    const cached = await cache.match(event.request);
    if (cached) return cached;
    try {
      return await fetch(event.request);
    } catch (error) {
      if (event.request.mode === 'navigate') return cache.match('./index.html');
      throw error;
    }
  }));
});
