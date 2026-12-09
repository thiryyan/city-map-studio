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
const VERSION = '2.4.0+c0f0eb4';   // remplacée au build (scripts/build.mjs) : <version de package.json>+<empreinte> (SemVer)
// Cache propre à ce dossier : une autre copie de l'application sur la même origine ne touche pas à ses fichiers
const SCOPE = new URL(self.registration.scope).pathname, CACHE = `${VERSION}@${SCOPE}`;
const APP = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'css/app.78dfcfa58b.css', 'js/app.27WKZXNX.js', 'js/chunk.CQAEYTBR.js', 'js/chunk.6HCIACPG.js', 'js/chunk.2SW3SK5W.js', 'js/chunk.BD32IBRC.js', 'js/chunk.BQVYBQGT.js', 'js/chunk.CLJZUWTJ.js', 'js/chunk.TT3RY6ZV.js', 'js/chunk.4C5DRVPW.js', 'js/chunk.TDNZ6XDL.js', 'js/chunk.LZVESEXR.js', 'js/chunk.W4C3ZAXA.js', 'js/chunk.WFD72PI5.js', 'js/chunk.S7MNLE5B.js', 'js/chunk.77YCZ6PA.js', 'js/chunk.MFGOIOJQ.js', 'js/chunk.BU7B46NB.js', 'js/chunk.25W2ITGF.js', 'js/chunk.RB7AHS3A.js', 'js/chunk.4ENL5JW7.js', 'js/chunk.NCYZNA2K.js', 'js/chunk.MLGBZFM6.js', 'js/chunk.JCE3H4FF.js', 'js/chunk.QGJB73AG.js', 'js/chunk.IYWZFWPX.js', 'js/chunk.RSCNSY7D.js', 'js/chunk.AYK3ZJKV.js', 'js/chunk.VSNFDBHJ.js', 'js/chunk.277LJILG.js', 'js/chunk.2M2N44FH.js', 'js/chunk.AR24ICO3.js', 'js/chunk.Z624RW5I.js', 'js/chunk.VUPLQD6X.js', 'js/chunk.JAJIFJO3.js', 'js/chunk.MTDJQWVY.js', 'js/chunk.IXPVEPVQ.js', 'js/chunk.MNLJF7CT.js', 'js/chunk.NPF4EMZU.js', 'js/chunk.YH7DNPYZ.js', 'js/chunk.TLT2N474.js', 'js/chunk.PRSE7HUY.js', 'js/chunk.CKNCLOYJ.js', 'js/chunk.MQ3LTYQ4.js', 'js/chunk.6ANULBO2.js', 'js/chunk.FBPO625P.js', 'js/chunk.BGKCLEGX.js', 'js/chunk.WVDZQNXE.js', 'js/chunk.FSRB6BKO.js', 'js/chunk.PMBGATIK.js', 'js/chunk.5MVKEPE3.js', 'js/chunk.XWINGKTX.js', 'js/chunk.S7YEFKB5.js', 'js/chunk.MYCSRIDD.js', 'js/chunk.2MYZYKYA.js', 'js/chunk.TQUWGWRR.js', 'js/chunk.6JKIFYBH.js', 'js/chunk.ZWMHTMGD.js', 'js/chunk.E43EBLY2.js', 'js/chunk.ZP5IBI5R.js', 'js/chunk.5JV2JAXU.js', 'js/chunk.6HBZFGXZ.js', 'js/chunk.3AHNEGYX.js', 'js/chunk.P5XWCO5H.js', 'js/chunk.XTVE2U3D.js', 'js/chunk.EQIZ4VHC.js', 'js/chunk.2DZ5LYQJ.js', 'js/chunk.MJMPZBDI.js', 'js/chunk.2KTWASAO.js', 'js/chunk.VPX3MIWL.js', 'js/chunk.5BIV5GLX.js', 'js/chunk.C35KRK6E.js', 'js/chunk.7RFI65VH.js', 'js/chunk.JVSSVYB6.js', 'js/chunk.ZGRLYLZN.js', 'js/chunk.Y4NWUXOJ.js', 'js/chunk.ADG5WV5T.js', 'js/chunk.7UPET3TZ.js', 'js/chunk.BDAAZW2R.js', 'js/chunk.FV26OJEJ.js', 'js/chunk.CMPWM4M3.js', 'js/chunk.GHS3E7JS.js', 'js/render.worker.fa4546920d.js', 'lib/maplibre-gl.js', 'lib/maplibre-gl.css', 'lib/fonts/fonts.css'];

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
