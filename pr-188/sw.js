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
const VERSION = '2.4.0+cc1a67f';   // remplacée au build (scripts/build.mjs) : <version de package.json>+<empreinte> (SemVer)
// Cache propre à ce dossier : une autre copie de l'application sur la même origine ne touche pas à ses fichiers
const SCOPE = new URL(self.registration.scope).pathname, CACHE = `${VERSION}@${SCOPE}`;
const APP = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'css/app.7fdfa0c017.css', 'js/app.PHVDHTZT.js', 'js/chunk.Y2E5ZWRI.js', 'js/chunk.QHF76FMZ.js', 'js/chunk.ROL2TMPW.js', 'js/chunk.O6QUDNGX.js', 'js/chunk.UCCHH7DY.js', 'js/chunk.FDBOU36Q.js', 'js/chunk.45VARF6W.js', 'js/chunk.PVTQZOCP.js', 'js/chunk.HUSRQO35.js', 'js/chunk.EQUDP2YT.js', 'js/chunk.FZMZGPZQ.js', 'js/chunk.KFJUECNM.js', 'js/chunk.3SWUYALQ.js', 'js/chunk.AYK3ZJKV.js', 'js/chunk.PY7NPCCS.js', 'js/chunk.6PCDNGZV.js', 'js/chunk.LRBEE73D.js', 'js/chunk.7WGQBEHY.js', 'js/chunk.NVFKGW4X.js', 'js/chunk.3NC7ME7H.js', 'js/chunk.Z3N2BOF3.js', 'js/chunk.EP5C6MW4.js', 'js/chunk.P72SID53.js', 'js/chunk.S7YEFKB5.js', 'js/chunk.JY5YNTUD.js', 'js/chunk.U7IW3FH6.js', 'js/chunk.63JK4RBB.js', 'js/chunk.4KBZ5BET.js', 'js/chunk.FJCNNLLL.js', 'js/chunk.7FD3Q5QV.js', 'js/chunk.HXYELPLG.js', 'js/chunk.MT5EDVTG.js', 'js/chunk.IKKYQOG4.js', 'js/chunk.57Q3GVPL.js', 'js/chunk.MM3OGI3K.js', 'js/chunk.HY6WQIOG.js', 'js/chunk.BHW2DNO3.js', 'js/chunk.FM2LDVFV.js', 'js/chunk.GP2JPF6D.js', 'js/chunk.FUU3HE2P.js', 'js/chunk.HKAP5DPD.js', 'js/chunk.PNYG7CQD.js', 'js/chunk.VOD5BMBR.js', 'js/chunk.MQ3LTYQ4.js', 'js/chunk.6ANULBO2.js', 'js/chunk.WZJO3N3T.js', 'js/chunk.BGKCLEGX.js', 'js/chunk.KYJG3WVS.js', 'js/chunk.EITCF4D6.js', 'js/chunk.5IQPJFDH.js', 'js/chunk.EVNUDX4V.js', 'js/chunk.YRYMLROD.js', 'js/chunk.OXZ5G62D.js', 'js/chunk.6L74SREU.js', 'js/chunk.HVMUS3BY.js', 'js/chunk.BDAAZW2R.js', 'js/chunk.YVFVMQEO.js', 'js/render.worker.cb06281e11.js', 'lib/maplibre-gl.js', 'lib/maplibre-gl.css', 'lib/fonts/fonts.css'];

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
