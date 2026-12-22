// Vždy zkusí novou verzi ze sítě, bez internetu použije poslední uloženou.
const C = 'mezi-radky-1';
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(['./', 'manifest.webmanifest', 'ikona-192.png']))); self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const k = r.clone(); e.waitUntil(caches.open(C).then(c => c.put(e.request.mode === 'navigate' ? './' : e.request, k))); } return r; }).catch(() => caches.match(e.request.mode === 'navigate' ? './' : e.request)));
});
