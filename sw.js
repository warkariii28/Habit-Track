// Keeps a copy of the page on the phone, so it opens without a connection.
//
// Raise VERSION whenever any file below changes. Phones then fetch the new copy
// in the background and show it the next time the page is opened.
const VERSION = 4;
const CACHE = `habits-v${VERSION}`;
const FILES = [
  './',
  'style.css',
  'habits.js',
  'app.js',
  'manifest.json',
  'icon-192.png',
  'icon-512.png',
  'vendor/bootstrap.min.css',
  'vendor/bootstrap.bundle.min.js',
  'vendor/bootstrap-icons.min.css',
  'vendor/fonts/bootstrap-icons.woff2',
];

self.addEventListener('install', (event) => {
  const fresh = FILES.map((file) => new Request(file, { cache: 'reload' }));
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(fresh)).then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((names) => names.filter((n) => n.startsWith('habits-v') && n !== CACHE))
      .then((old) => Promise.all(old.map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.open(CACHE)
      .then((cache) => cache.match(event.request, { ignoreSearch: true }))
      .then((copy) => copy ?? fetch(event.request)),
  );
});
