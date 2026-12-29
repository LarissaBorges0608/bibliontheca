/* ============================================================
   ÍNDICE — Service Worker (Suporte Offline + Instalação Android PWA)
   ============================================================ */
const CACHE_NAME = 'indice-pwa-v20261228';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './favicon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './css/styles.css?v=20261228',
  './vendor/d3-array.min.js',
  './vendor/d3-geo.min.js',
  './vendor/topojson-client.min.js',
  './vendor/countries-110m.js',
  './js/icons.js?v=20261228',
  './js/models.js?v=20261228',
  './js/challenges-bank.js?v=20261228',
  './js/mock-data.js?v=20261228',
  './js/supabase-config.js?v=20261228',
  './js/supabase-sync.js?v=20261228',
  './js/storage.js?v=20261228',
  './js/amazon-import.js?v=20261228',
  './js/author-import.js?v=20261228',
  './js/charts.js?v=20261228',
  './js/world-map.js?v=20261228',
  './js/raffle-jar.js?v=20261228',
  './js/views-home.js?v=20261228',
  './js/views-catalog.js?v=20261228',
  './js/views-tools.js?v=20261228',
  './js/views-authors.js?v=20261228',
  './js/views-challenges.js?v=20261228',
  './js/views-stats.js?v=20261228',
  './js/modal-book.js?v=20261228',
  './js/modal-author.js?v=20261228',
  './js/modal-challenge.js?v=20261228',
  './js/modal-challenge-bank.js?v=20261228',
  './js/modal-backup.js?v=20261228',
  './js/app.js?v=20261228'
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

  // Network-first para garantir sempre a versão mais recente com fallback offline completo
  event.respondWith(
    fetch(req)
      .then(res => {
        if (res && res.ok) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(req, clone)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req).then(cached => cached || caches.match('./index.html')))
  );
});
