// Community App Store service worker.
// NEVER caches private pages or API data: only static public assets.
const CACHE = 'cas-static-v1';
const STATIC = ['/logo.svg', '/logo.png', '/manifest.webmanifest'];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(STATIC)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  // API / Supabase / auth / downloads: always network, never cache
  if (e.request.method !== 'GET' || url.origin !== self.location.origin ||
      url.pathname.startsWith('/api') || url.pathname.includes('supabase')) return;
  // Static assets only: cache-first
  if (/\.(svg|png|jpg|jpeg|webp|woff2?)$/.test(url.pathname) || url.pathname === '/manifest.webmanifest') {
    e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(e.request, copy));
      return res;
    })));
  }
  // HTML pages: network only (login-gate/private content never cached)
});
