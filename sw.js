// Service worker Soumi-Store : application installable, ouverture immédiate, consultation hors ligne.
// À chaque nouvelle version du site : changer V (le cache est alors refait d'un bloc).
const V = 'soumistore-v10';
const PICS = 'soumistore-photos';
const SHELL = ['./', 'index.html', 'css/style.css', 'js/app.js', 'js/ui.js', 'js/motion.js', 'js/views.js', 'js/pages.js', 'js/components.js', 'js/catalog.js', 'js/store.js', 'js/utils.js', 'js/icons.js', 'js/wilayas.js', 'js/config.js', 'js/orders.js', 'js/legal.js', 'js/attrs.js', 'js/i18n.js', 'js/ar.js', 'fonts/cormorant.woff2', 'fonts/jost.woff2', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png'];

self.addEventListener('install', (e) => {
  // cache: 'reload' : jamais un mélange d'anciens et de nouveaux fichiers
  e.waitUntil(caches.open(V).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== V && k !== PICS).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

/** Rend la réponse tout de suite et la range en cache en parallèle. */
function put(e, name, req, res) {
  if (!res.ok && res.type !== 'opaque') return res;
  const copy = res.clone();
  e.waitUntil(caches.open(name).then(async (c) => {
    await c.put(req, copy);
    if (name !== PICS) return;
    const k = await c.keys(); // on garde les 200 dernières photos environ
    if (k.length > 220) await Promise.all(k.slice(0, 40).map((x) => c.delete(x)));
  }).catch(() => {}));
  return res;
}

self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url), scope = new URL(self.registration.scope);
  const same = u.origin === scope.origin && u.pathname.startsWith(scope.pathname);
  const path = same ? u.pathname.slice(scope.pathname.length) : '';

  // Photos : leur nom change quand la photo change, le cache suffit
  if ((same && /^media\//.test(path)) || (r.destination === 'image' && /firebasestorage|storage\.googleapis/.test(u.host))) {
    e.respondWith(caches.match(r).then((x) => x || fetch(r).then((res) => put(e, PICS, r, res))));
    return;
  }
  if (!same) return; // Firebase et le reste : réseau direct
  // Pages, scripts, styles, polices : le cache tout de suite, la mise à jour en arrière-plan pour la visite suivante
  const page = r.mode === 'navigate' && (path === '' || path === 'index.html');
  if (page || /^(js|css|fonts|icons)\//.test(path)) {
    const key = page ? new Request(scope.href) : r;
    const fresh = () => fetch(page ? scope.href : r.url, { cache: 'no-cache' }).then((res) => put(e, V, key, res));
    e.respondWith(caches.match(key, { cacheName: V }).then((x) => { if (x) { e.waitUntil(fresh().catch(() => {})); return x; } return fresh(); }));
    return;
  }
  // Catalogue et pages de partage : toujours la dernière version, le cache seulement hors ligne
  e.respondWith(fetch(r).then((res) => put(e, V, r, res)).catch(() => caches.match(r).then((x) => x || (r.mode === 'navigate' ? caches.match(scope.href) : Response.error()))));
});
