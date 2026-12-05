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
const VERSION = '2.4.0+4b0db6b';   // remplacée au build (scripts/build.mjs) : <version de package.json>+<empreinte> (SemVer)
// Cache propre à ce dossier : une autre copie de l'application sur la même origine ne touche pas à ses fichiers
const SCOPE = new URL(self.registration.scope).pathname, CACHE = `${VERSION}@${SCOPE}`;
const APP = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'css/app.f7aa37ab54.css', 'js/app.5SSUDPAE.js', 'js/chunk.NG7NYSQ2.js', 'js/chunk.3WOCWPWN.js', 'js/chunk.QBKIGJFU.js', 'js/chunk.KTWX25JC.js', 'js/chunk.43EOXKPB.js', 'js/chunk.VI7HX4MZ.js', 'js/chunk.V5XGAGPR.js', 'js/chunk.LSSFUEJE.js', 'js/chunk.R75DV4OU.js', 'js/chunk.3YU4LGYJ.js', 'js/chunk.CJLIFT2O.js', 'js/chunk.HCYFQCZZ.js', 'js/chunk.RSHIRKD5.js', 'js/chunk.AYK3ZJKV.js', 'js/chunk.I6SGDBTL.js', 'js/chunk.S5XBZI4J.js', 'js/chunk.UMLXMKAY.js', 'js/chunk.IFVPOBGW.js', 'js/chunk.Y2AY5HZB.js', 'js/chunk.SHIDI36U.js', 'js/chunk.FQ3DYXAA.js', 'js/chunk.RFZTTN4C.js', 'js/chunk.HCXBMKFZ.js', 'js/chunk.S7YEFKB5.js', 'js/chunk.H5AJHHVA.js', 'js/chunk.DEBPLT3H.js', 'js/chunk.ZHOJUZDM.js', 'js/chunk.BIFNEOU3.js', 'js/chunk.U2457TCM.js', 'js/chunk.3NZTYXZV.js', 'js/chunk.XJ7GX72I.js', 'js/chunk.YTPRBHFQ.js', 'js/chunk.6OODHKEH.js', 'js/chunk.UUFIFAH7.js', 'js/chunk.4V6C6PVS.js', 'js/chunk.LSAYF2LA.js', 'js/chunk.N3TTI5YB.js', 'js/chunk.SDHYN3EH.js', 'js/chunk.RIJYAWH5.js', 'js/chunk.LOBCHP7S.js', 'js/chunk.IPXEWBSM.js', 'js/chunk.D3R7CUHN.js', 'js/chunk.A5GGQ7AQ.js', 'js/chunk.MQ3LTYQ4.js', 'js/chunk.6ANULBO2.js', 'js/chunk.ZGBZJBSB.js', 'js/chunk.BGKCLEGX.js', 'js/chunk.OPMQZKBX.js', 'js/chunk.RDGVEB5V.js', 'js/chunk.NWE532YR.js', 'js/chunk.FIVJWCUU.js', 'js/chunk.H3BUGM4P.js', 'js/chunk.ZRRYINUM.js', 'js/chunk.ANDUXCTS.js', 'js/chunk.QEQ7AAY3.js', 'js/chunk.BDAAZW2R.js', 'js/chunk.DCO2WZZA.js', 'js/render.worker.0997c14c2d.js', 'lib/maplibre-gl.js', 'lib/maplibre-gl.css', 'lib/fonts/fonts.css'];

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
