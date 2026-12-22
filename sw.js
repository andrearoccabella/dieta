// Tiene l'app sul telefono: si apre anche senza rete. La pagina arriva dalla rete se risponde entro 2,5 secondi,
// altrimenti dalla copia salvata, che intanto viene aggiornata per l'apertura successiva.
const CACHE = 'dieta-v2';
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// la copia va presa subito, prima che la pagina consumi la risposta
const save = (key, r) => { const copy = r.clone(); return caches.open(CACHE).then(c => c.put(key, copy)); };

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.hostname.endsWith('google.com') || url.hostname.endsWith('googleusercontent.com')) return; // i dati vanno sempre in rete
  const fonts = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (url.origin !== location.origin && !fonts) return;
  if (e.request.mode === 'navigate') {
    const net = fetch('index.html', { cache: 'no-cache' }).then(r => { if (r.ok) e.waitUntil(save('index.html', r)); return r; });
    e.waitUntil(net.catch(() => {}));
    e.respondWith((async () => {
      const cached = await caches.match('index.html');
      if (!cached) return net;
      return Promise.race([net.then(r => r.ok ? r : cached).catch(() => cached), new Promise(res => setTimeout(() => res(cached), 2500))]);
    })());
    return;
  }
  const net = fetch(e.request).then(r => { if (r.ok || r.type === 'opaque') e.waitUntil(save(e.request, r)); return r; });
  e.waitUntil(net.catch(() => {}));
  e.respondWith(caches.match(e.request).then(hit => hit || net));
});
