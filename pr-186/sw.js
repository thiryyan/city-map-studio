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
const VERSION = '2.4.0+0cd0ae6';   // remplacée au build (scripts/build.mjs) : <version de package.json>+<empreinte> (SemVer)
// Cache propre à ce dossier : une autre copie de l'application sur la même origine ne touche pas à ses fichiers
const SCOPE = new URL(self.registration.scope).pathname, CACHE = `${VERSION}@${SCOPE}`;
const APP = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'css/app.f7aa37ab54.css', 'js/app.3XTDQXNZ.js', 'js/chunk.AX5I37IK.js', 'js/chunk.IQBXM7BU.js', 'js/chunk.7Z2JPCAN.js', 'js/chunk.VTGM5AJ3.js', 'js/chunk.FKDBIBWU.js', 'js/chunk.4CQL2RPZ.js', 'js/chunk.47N4KW47.js', 'js/chunk.KA5TXXL2.js', 'js/chunk.TOQMXKIF.js', 'js/chunk.3GK4XFZH.js', 'js/chunk.WRMXKFBM.js', 'js/chunk.KLIWXNV3.js', 'js/chunk.DIJUSD5Y.js', 'js/chunk.AYK3ZJKV.js', 'js/chunk.BD7YWBP7.js', 'js/chunk.3PX4SR3Z.js', 'js/chunk.XQS7CGRN.js', 'js/chunk.77JKDYJT.js', 'js/chunk.RSLNOV3G.js', 'js/chunk.SHIDI36U.js', 'js/chunk.FQ3DYXAA.js', 'js/chunk.RFZTTN4C.js', 'js/chunk.HCXBMKFZ.js', 'js/chunk.S7YEFKB5.js', 'js/chunk.ZOPE7FXF.js', 'js/chunk.37L2ZASL.js', 'js/chunk.BGDLXA47.js', 'js/chunk.5KK55JHD.js', 'js/chunk.ABP4ZXI6.js', 'js/chunk.THXY3G5F.js', 'js/chunk.ML2QBU3N.js', 'js/chunk.YTPRBHFQ.js', 'js/chunk.TMSY2BQ7.js', 'js/chunk.A4TBUN34.js', 'js/chunk.4V6C6PVS.js', 'js/chunk.LSAYF2LA.js', 'js/chunk.N3TTI5YB.js', 'js/chunk.US6HGCDM.js', 'js/chunk.AGLJTO3I.js', 'js/chunk.22ECDEED.js', 'js/chunk.P5RK6MYC.js', 'js/chunk.ZPJF3IPJ.js', 'js/chunk.3DLKJ3EI.js', 'js/chunk.MQ3LTYQ4.js', 'js/chunk.6ANULBO2.js', 'js/chunk.VXSEEUD5.js', 'js/chunk.BGKCLEGX.js', 'js/chunk.GJGDWRX5.js', 'js/chunk.HUENJVPD.js', 'js/chunk.EK64J7XC.js', 'js/chunk.TCBRVV7X.js', 'js/chunk.H3BUGM4P.js', 'js/chunk.ZRRYINUM.js', 'js/chunk.ANDUXCTS.js', 'js/chunk.QEQ7AAY3.js', 'js/chunk.BDAAZW2R.js', 'js/chunk.DCO2WZZA.js', 'js/render.worker.0997c14c2d.js', 'lib/maplibre-gl.js', 'lib/maplibre-gl.css', 'lib/fonts/fonts.css'];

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
