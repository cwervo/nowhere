// Nowhere service worker: cache the shell so the app opens offline.
// Model weights are cached by the engines themselves (Cache API / IndexedDB).
const SHELL = 'nowhere-shell-v2';
const FILES = ['./', './index.html', './examples.js', './runtime.json', './sucrase.js', './manifest.webmanifest', './icon-192.png', './icon-512.png'];
const CDN = 'https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm';

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('nowhere-shell') && k !== SHELL).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  // The WebLLM library itself (weights are cached by WebLLM): cache-first so the model works offline.
  if (e.request.url.startsWith(CDN)) {
    e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(res => { const c = res.clone(); caches.open(SHELL).then(x => x.put(e.request, c)); return res })));
    return;
  }
  if (url.origin !== location.origin) return;
  // Network first for the shell so edits show up; fall back to cache offline.
  e.respondWith(
    fetch(e.request)
      .then(r => { const copy = r.clone(); caches.open(SHELL).then(c => c.put(e.request, copy)); return r; })
      .catch(() => caches.match(e.request).then(r => r || caches.match('./index.html')))
  );
});
