/* SoldaCot Pro · funciona sin señal: guarda una copia de la app la primera vez que se abre. */
const CACHE = 'soldacot-v16';
const CORE = ['./', 'index.html', 'css/app.css', 'js/data.js', 'js/calc.js', 'js/db.js', 'js/view3d.js', 'js/pdf.js', 'js/ocrparse.js', 'js/app.js',
  'js/firebase-config.js', 'js/sync.js', 'js/link.js', 'ver.html', 'js/ver.js', 'js/vendor/three.min.js', 'js/vendor/jspdf.umd.min.js', 'js/vendor/firebase-11.10.0.js', 'manifest.webmanifest', 'img/icon.svg', 'img/icon-192.png', 'img/icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith(fetch(r).then(res => { const copy = res.clone(); caches.open(CACHE).then(c => c.put(r, copy)); return res; })
    .catch(() => caches.match(r, { ignoreSearch: true }).then(m => m || caches.match('index.html'))));
});
