const cacheName = 'hollows-fade-v1';
const shell = ['./', './index.html', './manifest.webmanifest', './app/style.css', './app/main.mjs',
  './app/engine.mjs', './app/worker.mjs', './app/zip.mjs', './app/png.mjs', './app/icon-192.png', './app/icon-512.png'];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(shell.map(path =>
    new Request(path, {cache: 'reload'}),
  ))));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key =>
    key.startsWith('hollows-fade-') && key !== cacheName,
  ).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (!url.href.startsWith(self.registration.scope)) return;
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
