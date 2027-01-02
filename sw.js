/* ============================================================
   BIBLIONTHECA — Service Worker (Suporte Offline + Instalação Android PWA)
   ============================================================ */
const CACHE_NAME = 'bibliontheca-pwa-v20270102n';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './favicon.svg',
  './favicon.svg?v=2',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './css/styles.css?v=20270102n',
  './vendor/d3-array.min.js',
  './vendor/d3-geo.min.js',
  './vendor/topojson-client.min.js',
  './vendor/countries-110m.js',
  './vendor/supabase.min.js',
  './js/icons.js?v=20270102c',
  './js/models.js?v=20270102m',
  './js/challenges-bank.js?v=20261228b',
  './js/mock-data.js?v=20261228b',
  './js/supabase-config.js?v=20270102a',
  './js/supabase-sync.js?v=20270102m',
  './js/storage.js?v=20270102e',
  './js/amazon-import.js?v=20261229k',
  './js/author-import.js?v=20261229',
  './js/goodreads-skoob-import.js?v=20261230a',
  './js/charts.js?v=20270102d',
  './js/world-map.js?v=20270102g',
  './js/raffle-jar.js?v=20270102b',
  './js/book-picker.js?v=20270102k',
  './js/views-overview.js?v=20270102j',
  './js/views-home.js?v=20270102c',
  './js/views-catalog.js?v=20270102n',
  './js/views-shelves.js?v=20270102j',
  './js/saga-import.js?v=20261229ad',
  './js/views-tools.js?v=20270102m',
  './js/views-authors.js?v=20261229aa',
  './js/views-challenges.js?v=20270102a',
  './js/views-stats.js?v=20270102g',
  './js/modal-book.js?v=20270102f',
  './js/modal-author.js?v=20261229z',
  './js/modal-challenge.js?v=20270102k',
  './js/modal-challenge-bank.js?v=20270102k',
  './js/modal-annual-goal.js?v=20270102l',
  './js/modal-custom-shelves.js?v=20270102a',
  './js/modal-backup.js?v=20261230a',
  './js/modal-import-external.js?v=20261230a',
  './js/app.js?v=20270102m'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Network-first sem cache HTTP antigo para HTML/JS/CSS, com fallback offline completo
  const isNavOrAsset = req.mode === 'navigate' || /\.(html|js|css)(\?|$)/i.test(url.pathname);
  const netReq = isNavOrAsset ? new Request(req, { cache: 'no-cache' }) : req;
  event.respondWith(
    fetch(netReq)
      .then(res => {
        if (res && res.ok) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(req, clone)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req).then(cached => {
        if (cached) return cached;
        if (req.mode === 'navigate') return caches.match('./index.html');
        return new Response('', { status: 503, statusText: 'Offline' });
      }))
  );
});
