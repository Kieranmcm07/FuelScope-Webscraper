// Only the explanatory offline page is cached. Never cache API responses, maps or price views.
const CACHE = 'fuelscope-offline-v2';
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.add(new Request('/assets/offline.html', {cache:'reload'}))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('fuelscope-offline-') && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.mode !== 'navigate' || url.origin !== self.location.origin || url.pathname !== '/') return;
  if (event.request.method && event.request.method !== 'GET') return;
  // Never replay cached app HTML against a different deployment's hashed assets.
  const fallback = () => caches.match('/assets/offline.html');
  event.respondWith(fetch(event.request).then(async response =>
    response.status >= 500 ? (await fallback()) || response : response
  ).catch(async () => (await fallback()) || Response.error()));
});
