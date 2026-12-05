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
const VERSION = '2.4.0+f2a87ca';   // remplacée au build (scripts/build.mjs) : <version de package.json>+<empreinte> (SemVer)
// Cache propre à ce dossier : une autre copie de l'application sur la même origine ne touche pas à ses fichiers
const SCOPE = new URL(self.registration.scope).pathname, CACHE = `${VERSION}@${SCOPE}`;
const APP = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'css/app.7fdfa0c017.css', 'js/app.A6AIH54V.js', 'js/chunk.JGPMPPZS.js', 'js/chunk.TQCT6BKG.js', 'js/chunk.7Y2K4NGU.js', 'js/chunk.SM47TZSL.js', 'js/chunk.3AXAPVHK.js', 'js/chunk.K2CU34W4.js', 'js/chunk.22EUL2MP.js', 'js/chunk.PGCJOAQL.js', 'js/chunk.IIADIT34.js', 'js/chunk.OYEXBTOM.js', 'js/chunk.PA6MJQ5U.js', 'js/chunk.WGY36ONJ.js', 'js/chunk.ZKNBIGZV.js', 'js/chunk.AYK3ZJKV.js', 'js/chunk.F6UTELJN.js', 'js/chunk.HPGFP6ML.js', 'js/chunk.ZUGTZO3A.js', 'js/chunk.GXGPNIJK.js', 'js/chunk.JJDLRQBN.js', 'js/chunk.JA3XAGR4.js', 'js/chunk.6FWI5V47.js', 'js/chunk.5EPH2AQJ.js', 'js/chunk.D5MAIDA4.js', 'js/chunk.S7YEFKB5.js', 'js/chunk.655TYAUM.js', 'js/chunk.YNSCO5CS.js', 'js/chunk.EMRONM5Q.js', 'js/chunk.CHO2DE2U.js', 'js/chunk.IE45XXSE.js', 'js/chunk.PDVQKLAX.js', 'js/chunk.7NJUZQB4.js', 'js/chunk.73EVN4KB.js', 'js/chunk.Q3KMTH5Y.js', 'js/chunk.QSBEXK47.js', 'js/chunk.JEFLGKDM.js', 'js/chunk.2TH5LOU7.js', 'js/chunk.BHW2DNO3.js', 'js/chunk.SVYTNFCP.js', 'js/chunk.IHT56IVQ.js', 'js/chunk.XGKNMGRU.js', 'js/chunk.VH5MD5Z5.js', 'js/chunk.ROVOVDDO.js', 'js/chunk.Z3IYA2T2.js', 'js/chunk.MQ3LTYQ4.js', 'js/chunk.6ANULBO2.js', 'js/chunk.5ZUZWAFB.js', 'js/chunk.BGKCLEGX.js', 'js/chunk.DMAP6MPE.js', 'js/chunk.TQUNAQHI.js', 'js/chunk.QC4RIZBW.js', 'js/chunk.2M5GZTYH.js', 'js/chunk.FXECWI2T.js', 'js/chunk.YPKMEFIN.js', 'js/chunk.66IMGS2N.js', 'js/chunk.N6JQFGMV.js', 'js/chunk.BDAAZW2R.js', 'js/chunk.2JRBUHZI.js', 'js/render.worker.490e7e12cd.js', 'lib/maplibre-gl.js', 'lib/maplibre-gl.css', 'lib/fonts/fonts.css'];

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
