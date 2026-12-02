/* Service worker de Respawn Reviews (PWA)
   - Precarga la «cáscara» de la app y una página sin conexión.
   - Navegación: red primero; si no hay red, la última copia o offline.html.
   - Archivos estáticos (/assets, íconos): caché primero.
   - API pública de solo lectura: red primero con copia de respaldo.
   - NUNCA se guarda nada autenticado (Authorization), /api/auth ni /api/reloj. */
const VERSION = 'v1';
const SHELL = `respawn-shell-${VERSION}`;
const STATIC = `respawn-static-${VERSION}`;
const DATA = `respawn-data-${VERSION}`;
const IMGS = `respawn-img-${VERSION}`;
const PRECACHE = ['/', '/offline.html', '/manifest.webmanifest', '/favicon.svg', '/icons/icon-192.png', '/icons/icon-512.png'];
const API_PUBLICA = /\/api\/(games|calificaciones|destacado-semana|estadisticas|eventos|publicaciones)(\/|\?|$)/;
const NO_CACHE = /\/api\/(auth|reloj|admin|editor|goty|chatbot|contacto)/;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(PRECACHE)));
});

self.addEventListener('message', (e) => { if (e.data === 'SKIP_WAITING') self.skipWaiting(); });

self.addEventListener('activate', (e) => {
  const vivas = [SHELL, STATIC, DATA, IMGS];
  e.waitUntil(
    caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('respawn-') && !vivas.includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const limitar = async (nombre, max) => {
  const c = await caches.open(nombre); const ks = await c.keys();
  if (ks.length > max) { await c.delete(ks[0]); limitar(nombre, max); }
};

self.addEventListener('fetch', (e) => {
  const req = e.request; const url = new URL(req.url);
  if (req.method !== 'GET' || req.headers.has('Authorization') || NO_CACHE.test(url.pathname)) return;
  if (/ffmpeg|\.wasm$/i.test(url.pathname)) return; // el editor de video pesa ~32 MB: no se guarda

  // 1) Navegación (páginas)
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then((r) => { caches.open(SHELL).then((c) => c.put('/', r.clone())); return r; })
        .catch(async () => (await caches.match('/')) || caches.match('/offline.html')),
    );
    return;
  }
  // 2) API pública de lectura: red primero
  if (API_PUBLICA.test(url.pathname) && url.pathname.includes('/api/')) {
    e.respondWith(
      fetch(req).then((r) => { if (r.ok) { const copia = r.clone(); caches.open(DATA).then((c) => c.put(req, copia)).then(() => limitar(DATA, 60)); } return r; })
        .catch(() => caches.match(req).then((r) => r || new Response(JSON.stringify({ error: 'Sin conexión' }), { status: 503, headers: { 'Content-Type': 'application/json' } }))),
    );
    return;
  }
  // 3) Archivos propios (js, css, íconos): caché primero
  if (url.origin === self.location.origin) {
    e.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((r) => { if (r.ok) { const copia = r.clone(); caches.open(STATIC).then((c) => c.put(req, copia)); } return r; })),
    );
    return;
  }
  // 4) Imágenes externas (portadas, Cloudinary): caché primero con tope
  if (req.destination === 'image') {
    e.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((r) => { const copia = r.clone(); caches.open(IMGS).then((c) => c.put(req, copia)).then(() => limitar(IMGS, 120)); return r; }).catch(() => hit)),
    );
  }
});
