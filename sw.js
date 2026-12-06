/* City Map Studio — service worker (mode hors ligne, GitHub Pages)
 *
 * - Ne touche qu'aux requêtes GET de la même origine : tuiles et Nominatim (services tiers, soumis à
 *   l'accord de l'utilisateur) passent directement au réseau, sans jamais être mis en cache ici.
 * - Application (HTML, CSS, JS, manifeste, icônes) : réseau d'abord, copie en cache si le réseau manque.
 *   En ligne, la version publiée est toujours servie : pas de mélange d'anciens et de nouveaux fichiers après une mise à jour.
 *   Requête « no-cache » : revalidation auprès du serveur, jamais de copie périmée du cache HTTP
 *   (GitHub Pages répond Cache-Control: max-age=600).
 * - lib/ (MapLibre, polices, données du ciel ; versions figées) : cache d'abord.
 * - Plusieurs copies sur la même origine (#97) : racine = version classique, /nouvelle/, préversions /pr-N/. Le stockage
 *   des caches est commun à l'origine : chaque copie nomme son cache « VERSION@dossier » et n'efface que les siens.
 * - Mise à jour (issue #65) : un nouveau worker attend (« waiting ») ; la page propose « Mettre à jour » et n'envoie
 *   {type:'SKIP_WAITING'} qu'à l'accord de l'utilisateur. {type:'GET_VERSION'} renvoie VERSION sur le port fourni.
 *
 * Changer VERSION (et sa copie de src/core/build.ts, à l'identique) à chaque modification de la liste APP ci-dessous, de ce fichier ou d'un fichier de APP
 * (vérifié par la CI : tests/swversion.py). Tout fichier de js/, css/ et lib/ (hors lib/sky/, polices woff2 et licences)
 * doit figurer dans APP (tests/pwa.py).
 */
'use strict';
const VERSION = '2.4.0+a2c3ab8';   // remplacée au build (scripts/build.mjs) : <version de package.json>+<empreinte> (SemVer)
// Cache propre à ce dossier : une autre copie de l'application sur la même origine ne touche pas à ses fichiers
const SCOPE = new URL(self.registration.scope).pathname, CACHE = `${VERSION}@${SCOPE}`;
const APP = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'css/app.78b157d220.css', 'js/app.YRJPPIXL.js', 'js/chunk.6YWKT3X6.js', 'js/chunk.Q4ZVNCMW.js', 'js/chunk.GSLPONJB.js', 'js/chunk.MHWF36JB.js', 'js/chunk.4QHTV6BK.js', 'js/chunk.T7WCLDY7.js', 'js/chunk.B342DAX3.js', 'js/chunk.IGHNPSPJ.js', 'js/chunk.OMZZ6ZRV.js', 'js/chunk.GETVIOBQ.js', 'js/chunk.PP3T7QKY.js', 'js/chunk.AYEZ6645.js', 'js/chunk.GHBWICW2.js', 'js/chunk.4RI3CQDS.js', 'js/chunk.AYK3ZJKV.js', 'js/chunk.VGRRC7CO.js', 'js/chunk.36VT5QY3.js', 'js/chunk.E4JZ6JF6.js', 'js/chunk.3K2LZOOW.js', 'js/chunk.2WJRAOAD.js', 'js/chunk.AG52DIRJ.js', 'js/chunk.XUQF7EJN.js', 'js/chunk.VFBCGPVJ.js', 'js/chunk.W6OZO6I4.js', 'js/chunk.S7YEFKB5.js', 'js/chunk.KZWUFMC6.js', 'js/chunk.ORCCF7AL.js', 'js/chunk.QDWVBO5W.js', 'js/chunk.KPII2JFO.js', 'js/chunk.TYJQCO4I.js', 'js/chunk.DYC2A4SY.js', 'js/chunk.NNACEH5E.js', 'js/chunk.COFNI7I4.js', 'js/chunk.VGZSM4U4.js', 'js/chunk.3H2DXRLP.js', 'js/chunk.L3H5A2FL.js', 'js/chunk.FP3DDBOJ.js', 'js/chunk.BHW2DNO3.js', 'js/chunk.QH6RMCNT.js', 'js/chunk.2RW45NJQ.js', 'js/chunk.SG2TNHZD.js', 'js/chunk.YH7EBKH4.js', 'js/chunk.VOTG42TI.js', 'js/chunk.CNHC256S.js', 'js/chunk.MQ3LTYQ4.js', 'js/chunk.6ANULBO2.js', 'js/chunk.KO3G6DUU.js', 'js/chunk.BGKCLEGX.js', 'js/chunk.NMZTVVE6.js', 'js/chunk.NKP5UPZQ.js', 'js/chunk.FRXDYDQQ.js', 'js/chunk.UZ44BN4V.js', 'js/chunk.YDHU5URP.js', 'js/chunk.4H4PIL5Q.js', 'js/chunk.DK7V3O2W.js', 'js/chunk.7JA6BPVU.js', 'js/chunk.BDAAZW2R.js', 'js/chunk.YXKVLZHJ.js', 'js/render.worker.fc3d2a6776.js', 'lib/maplibre-gl.js', 'lib/maplibre-gl.css', 'lib/fonts/fonts.css'];

self.addEventListener('install', e => {
  // Pas de skipWaiting() ici : à la première installation, le worker s'active seul (aucun autre en place) ;
  // ensuite, il attend l'accord de l'utilisateur pour ne pas mêler ancien JS en mémoire et nouveaux fichiers.
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(APP.map(u => new Request(u, {cache: 'no-cache'})))));
});
self.addEventListener('message', e => {
  const t = e.data && e.data.type;
  if (t === 'SKIP_WAITING') self.skipWaiting();
  else if (t === 'GET_VERSION' && e.ports[0]) e.ports[0].postMessage(VERSION);
});
self.addEventListener('activate', e => {
  // Seuls les anciens caches de ce dossier sont purgés (ceux des autres copies, et l'ancien nommage sans « @ », restent)
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.endsWith(`@${SCOPE}`) && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

async function networkFirst(req) {
  const cache = await caches.open(CACHE);
  try {
    const res = await fetch(req, {cache: 'no-cache'});   // revalidation (304 peu coûteux), jamais de copie HTTP périmée
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch (err) {
    // Hors ligne : la page de l'application quelle que soit son adresse (?…, lien partagé #a=…)
    const hit = await cache.match(req, {ignoreSearch: req.mode === 'navigate'}) || (req.mode === 'navigate' && await cache.match('index.html'));
    if (hit) return hit;
    throw err;
  }
}
async function cacheFirst(req) {
  const cache = await caches.open(CACHE), hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) cache.put(req, res.clone());
  return res;
}

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  const lib = url.pathname.startsWith(new URL('lib/', self.registration.scope).pathname);
  e.respondWith(lib ? cacheFirst(req) : networkFirst(req));
});
