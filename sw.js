// Offline copy of DANoggle. If any game file changes, increase the number below:
// the device then fetches the new version, and shows it the next time the game is opened.
var CACHE = 'danoggle-3';
var FILES = ['./', 'index.html', 'danoggle-engine.js', 'words-en.txt', 'words-nl.txt', 'defs-en.txt', 'defs-nl.txt', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return c.addAll(FILES.map(function (f) { return new Request(f, { cache: 'reload' }); }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    // Only this game's old copies: other pages on the same site have their own.
    return Promise.all(keys.filter(function (k) { return k.indexOf('danoggle-') === 0 && k !== CACHE; })
      .map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.open(CACHE).then(function (c) {
    return c.match(e.request, { ignoreSearch: true });
  }).then(function (hit) { return hit || fetch(e.request); }));
});