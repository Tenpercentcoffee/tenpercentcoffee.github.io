const CACHE_NAME = 'mounjaro-care-v8';
const CORE_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json?v=7',
  '/icon.svg',
  '/icons/apple-touch-icon.png?v=7',
  '/icons/icon-192.png?v=7',
  '/icons/icon-512.png?v=7',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .catch(() => undefined)
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // Never intercept cross-origin APIs (Supabase, Gemini, fonts), /api/*, or standalone legal pages
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;
  if (url.pathname.startsWith('/.well-known/')) return;
  if (
    url.pathname === '/terms' ||
    url.pathname === '/terms.html' ||
    url.pathname === '/privacy' ||
    url.pathname === '/privacy.html' ||
    url.pathname === '/delete-account' ||
    url.pathname === '/delete-account.html'
  ) return;

  // Navigation requests: network-first so fresh deployments load immediately, fallback to cache offline
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('/index.html', copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match('/index.html').then((cached) => cached || Response.error())),
    );
    return;
  }

  // Static assets: stale-while-revalidate
  event.respondWith(
    caches.match(req).then((cached) => {
      const networkFetch = fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => cached);

      return cached || networkFetch;
    }),
  );
});
