// Rede primeiro; cópia guardada quando estiver sem internet.
const C = 'copiloto-3',
  ARQ = [
    './',
    'index.html',
    'manifest.webmanifest',
    'css/estilo.css',
    'js/app.js',
    'js/logica.js',
    'icones/icone-192.png',
    'icones/icone-512.png',
  ];
self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(C).then((c) => c.addAll(ARQ)));
});
self.addEventListener('activate', (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((k) =>
        Promise.all(k.filter((x) => x.startsWith('copiloto-') && x !== C).map((x) => caches.delete(x))),
      )
      .then(() => self.clients.claim()),
  ),
);
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request)
      .then((r) => {
        const k = r.clone();
        caches
          .open(C)
          .then((c) => c.put(e.request, k))
          .catch(() => {});
        return r;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || Response.error())),
  );
});
