// Minimal, safe Service Worker for PWA installability.
// Intentionally does NOT cache /api/* or dynamic exam/grade/auth responses so data is always fresh.

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  // Pass all requests directly to the network (zero stale cache risk)
  if (request.method !== 'GET') return;
  event.respondWith(fetch(request));
});

