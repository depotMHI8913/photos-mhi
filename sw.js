// Dépôt de photos MHI : la page s'ouvre aussi sans réseau, et les envois continuent quand la page est fermée
const V = 'mhi-depot-v10';
const SHELL = ['./', 'index.html', 'envoi.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
importScripts('envoi.js');
self.addEventListener('install', (e) => { e.waitUntil(caches.open(V).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;   // envois vers le relais : jamais mis en cache
  /* réseau d'abord (nouvelle version tout de suite ; « no-cache » : GitHub confirme en une courte réponse si rien n'a changé),
     mais jamais plus de 2,5 s d'attente quand une copie existe : avec un mauvais réseau (parking, sous-sol) la page s'ouvre quand même tout de suite */
  const net = fetch(e.request, { cache: 'no-cache' }).then((r) => { if (r && r.ok) { const c = r.clone(); return caches.open(V).then((ca) => ca.put(u.origin + u.pathname, c)).then(() => r, () => r); } return r; });
  const copie = () => caches.match(e.request, { ignoreSearch: true }).then((r) => r || (e.request.mode === 'navigate' ? caches.match('index.html') : undefined));
  e.respondWith(new Promise((res) => {
    let fini = false; const rendre = (r) => { if (!fini && r) { fini = true; res(r); } };
    const t = setTimeout(() => copie().then(rendre), 2500);
    net.then((r) => { clearTimeout(t); if (r.ok) rendre(r); else copie().then((c) => rendre(c || r)); }, () => { clearTimeout(t); copie().then((r) => { if (!fini) { fini = true; res(r || Response.error()); } }); });
  }));
  e.waitUntil(net.catch(() => {}));   // la copie est mise à jour même si la page a été servie depuis la copie
});
/* la page demande au service worker de finir les envois : ils continuent même si la page est fermée (Android, ordinateur) */
self.addEventListener('message', (e) => { if (e.data === 'envoyer') e.waitUntil(MHIQ.flush(true)); });
/* sans réseau au moment de l'envoi : le téléphone réveille le service worker dès que la connexion revient (Android) */
self.addEventListener('sync', (e) => { if (e.tag === 'mhi-envoi') e.waitUntil(MHIQ.flush(true).then(async () => { if (await MHIQ.pendingCount()) throw new Error('encore des photos en attente'); })); });
