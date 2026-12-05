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
const VERSION = '2.4.0+2296300';   // remplacée au build (scripts/build.mjs) : <version de package.json>+<empreinte> (SemVer)
// Cache propre à ce dossier : une autre copie de l'application sur la même origine ne touche pas à ses fichiers
const SCOPE = new URL(self.registration.scope).pathname, CACHE = `${VERSION}@${SCOPE}`;
const APP = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'css/app.a1ca8f2a51.css', 'js/app.6VXY6TTG.js', 'js/chunk.2YUPTCKR.js', 'js/chunk.4IEE7BSM.js', 'js/chunk.ZF4XMY54.js', 'js/chunk.S5JPVDUW.js', 'js/chunk.UBVFV6NE.js', 'js/chunk.POZBSNUN.js', 'js/chunk.YJFBDY4Y.js', 'js/chunk.MMDKAKU7.js', 'js/chunk.SQWUUBGE.js', 'js/chunk.AQFXZPR3.js', 'js/chunk.OAC2TS57.js', 'js/chunk.KK4XRIYF.js', 'js/chunk.3TKBXUGP.js', 'js/chunk.AYK3ZJKV.js', 'js/chunk.2SXGI6FN.js', 'js/chunk.RSOMB6HI.js', 'js/chunk.2QJ5APQA.js', 'js/chunk.4CEK5A3Z.js', 'js/chunk.SKZWCEMN.js', 'js/chunk.KTRH6ZKO.js', 'js/chunk.QZB55KPI.js', 'js/chunk.VTPHNLMW.js', 'js/chunk.2BHOHFUM.js', 'js/chunk.S7YEFKB5.js', 'js/chunk.R56EHKTP.js', 'js/chunk.LU6WWRHP.js', 'js/chunk.DSXFKSD6.js', 'js/chunk.SE3CJBJZ.js', 'js/chunk.R5EBLLGB.js', 'js/chunk.4VHTQNDG.js', 'js/chunk.J36LI47L.js', 'js/chunk.FOQDLLWV.js', 'js/chunk.FO5JZ2KQ.js', 'js/chunk.E5BAMROA.js', 'js/chunk.VFD3C5SH.js', 'js/chunk.RF56XKG6.js', 'js/chunk.BHW2DNO3.js', 'js/chunk.6RDABJIY.js', 'js/chunk.JXZ7ZTZM.js', 'js/chunk.N6T5N2CU.js', 'js/chunk.APXIXCFK.js', 'js/chunk.APR2VJLP.js', 'js/chunk.RAG4ADC5.js', 'js/chunk.MQ3LTYQ4.js', 'js/chunk.6ANULBO2.js', 'js/chunk.2TMAXNVP.js', 'js/chunk.BGKCLEGX.js', 'js/chunk.U5CMX5AO.js', 'js/chunk.PK4IEXL5.js', 'js/chunk.5L6J7MML.js', 'js/chunk.KFOPSXNB.js', 'js/chunk.CHJYBD3D.js', 'js/chunk.GQU54HMT.js', 'js/chunk.CF6FEENZ.js', 'js/chunk.5RY62K5P.js', 'js/chunk.BDAAZW2R.js', 'js/chunk.GPDMKVED.js', 'js/render.worker.0d3385851b.js', 'lib/maplibre-gl.js', 'lib/maplibre-gl.css', 'lib/fonts/fonts.css'];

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
