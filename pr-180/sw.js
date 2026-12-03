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
const VERSION = '2.4.0+0834927';   // remplacée au build (scripts/build.mjs) : <version de package.json>+<empreinte> (SemVer)
// Cache propre à ce dossier : une autre copie de l'application sur la même origine ne touche pas à ses fichiers
const SCOPE = new URL(self.registration.scope).pathname, CACHE = `${VERSION}@${SCOPE}`;
const APP = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'css/app.42970b93be.css', 'js/app.H7BDJOS3.js', 'js/chunk.GQTZ2XAF.js', 'js/chunk.JJ4MYPRQ.js', 'js/chunk.K6M7DKHA.js', 'js/chunk.G3S7O2JL.js', 'js/chunk.4FCBDSDJ.js', 'js/chunk.XETOG6BZ.js', 'js/chunk.B4KK3NMM.js', 'js/chunk.JO6LPK54.js', 'js/chunk.B4G6IIFM.js', 'js/chunk.BLSGKQJY.js', 'js/chunk.ABNWAIRS.js', 'js/chunk.DPOPSBFJ.js', 'js/chunk.XDQGVJAI.js', 'js/chunk.WWB75FL5.js', 'js/chunk.AYK3ZJKV.js', 'js/chunk.P7O4ZTBA.js', 'js/chunk.J2D24662.js', 'js/chunk.Y4IH3IPX.js', 'js/chunk.6ANULBO2.js', 'js/chunk.AO2MJPX3.js', 'js/chunk.MIMCVH57.js', 'js/chunk.RIMXGBP3.js', 'js/chunk.RMCPSF67.js', 'js/chunk.5N7TOZDG.js', 'js/chunk.U4EEZDJI.js', 'js/chunk.62FFZIJG.js', 'js/chunk.NG3BPVNX.js', 'js/chunk.OOJG52GL.js', 'js/chunk.CPS2MS4N.js', 'js/chunk.QVLQRM6B.js', 'js/chunk.HKHARS7R.js', 'js/chunk.2SUMMOTI.js', 'js/chunk.WBWM5O7F.js', 'js/chunk.TTT27YIC.js', 'js/chunk.YXOY4RNP.js', 'js/chunk.O2PTPXLY.js', 'js/chunk.BGKCLEGX.js', 'js/chunk.6IKYE6IW.js', 'js/chunk.QPO6VY2U.js', 'js/chunk.LA7HDE6L.js', 'js/chunk.N4IQH5M6.js', 'js/chunk.D5C3VIJC.js', 'js/chunk.Q7SPIHFU.js', 'js/chunk.CBXOTBD5.js', 'js/chunk.TRLVQVPN.js', 'js/chunk.T4B4PFAF.js', 'js/chunk.6GNATCMG.js', 'js/chunk.RWYSYGA7.js', 'js/chunk.5JC56B5D.js', 'js/chunk.PFLBOXP2.js', 'js/chunk.XLTVXZKC.js', 'js/chunk.WAN3WCG2.js', 'js/chunk.IFAVWRZB.js', 'js/chunk.HDVQC4NX.js', 'js/chunk.NUPEMZ35.js', 'js/render.worker.7a20df38d8.js', 'lib/maplibre-gl.js', 'lib/maplibre-gl.css', 'lib/fonts/fonts.css'];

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
