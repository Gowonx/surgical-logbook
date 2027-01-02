// Keeps the app working offline. Raise VERSION with every release.
const VERSION = 'logbook-49';
const FILES = ['./', 'index.html', 'style.css', 'desk.css', 'desk.js', 'book.js', 'turn.js', 'paper.png', 'batch.js', 'meeting.js', 'cloth.svg', 'config.js', 'lists.js', 'specialties.js', 'store.js', 'accounts.js', 'details.js', 'body.js', 'progress.js', 'after.js', 'badges.js', 'recap.js', 'notices.js', 'profile.js', 'format.js', 'report.js', 'sign.js', 'goals.js', 'target.js', 'volumes.js', 'institution.js', 'evaluate.js', 'recall.js', 'flow.js', 'moments.js', 'thread.js', 'say.js', 'laid.js', 'tray.js', 'hand.js', 'face.js', 'pull.js', 'onboard.js', 'app.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png',
  'tissue/cells-tile.png',
  'vendor/qrcode.min.js', 'vendor/jsqr.min.js', 'vendor/jspdf.umd.min.js', 'vendor/jspdf.plugin.autotable.min.js', 'vendor/figtree-latin-wght-normal.woff2'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('logbook-') && k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  // A print is kept when it is first shown, so that nobody downloads the other twelve.
  const keep = (r) => { if (r.ok && e.request.url.includes('/tissue/')) { const copy = r.clone(); e.waitUntil(caches.open(VERSION).then((c) => c.put(e.request, copy))); } return r; };
  e.respondWith(caches.open(VERSION).then((c) => c.match(e.request, { ignoreSearch: true })).then((r) => r || fetch(e.request).then(keep)));
});
