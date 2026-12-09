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
const VERSION = '2.4.0+75eb290';   // remplacée au build (scripts/build.mjs) : <version de package.json>+<empreinte> (SemVer)
// Cache propre à ce dossier : une autre copie de l'application sur la même origine ne touche pas à ses fichiers
const SCOPE = new URL(self.registration.scope).pathname, CACHE = `${VERSION}@${SCOPE}`;
const APP = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'css/app.78dfcfa58b.css', 'js/app.WLQIIVNB.js', 'js/chunk.XER3NIDY.js', 'js/chunk.G4RWXKPY.js', 'js/chunk.FEWOVYYB.js', 'js/chunk.HVDCKZ2V.js', 'js/chunk.WW4LOJJJ.js', 'js/chunk.JP5X6UCJ.js', 'js/chunk.T4224LBR.js', 'js/chunk.A42OJ2JQ.js', 'js/chunk.ZAS4CUX3.js', 'js/chunk.CR6MEZVW.js', 'js/chunk.SX7SOO2S.js', 'js/chunk.RJNSEAS2.js', 'js/chunk.5YQR7V7S.js', 'js/chunk.I7FZGOUF.js', 'js/chunk.SUULG6PB.js', 'js/chunk.IYF3QOSV.js', 'js/chunk.46GUG5FU.js', 'js/chunk.NCYZNA2K.js', 'js/chunk.UO5BXVD5.js', 'js/chunk.JCE3H4FF.js', 'js/chunk.QGJB73AG.js', 'js/chunk.WG7ZK5NV.js', 'js/chunk.5PWHYFII.js', 'js/chunk.WFFFKDOX.js', 'js/chunk.RGA7TFTP.js', 'js/chunk.UKD2UQ47.js', 'js/chunk.IXPVEPVQ.js', 'js/chunk.AYK3ZJKV.js', 'js/chunk.LTZ57IDW.js', 'js/chunk.QTUZQ5H4.js', 'js/chunk.TLT2N474.js', 'js/chunk.QR3C6RHQ.js', 'js/chunk.CKNCLOYJ.js', 'js/chunk.WVDZQNXE.js', 'js/chunk.GNPI762H.js', 'js/chunk.JAJIFJO3.js', 'js/chunk.OBZO54R2.js', 'js/chunk.XTZDR3JZ.js', 'js/chunk.WCG7EQIF.js', 'js/chunk.AJ6O2VVQ.js', 'js/chunk.MQ3LTYQ4.js', 'js/chunk.6ANULBO2.js', 'js/chunk.FBPO625P.js', 'js/chunk.BGKCLEGX.js', 'js/chunk.FSRB6BKO.js', 'js/chunk.PMBGATIK.js', 'js/chunk.5MVKEPE3.js', 'js/chunk.XWINGKTX.js', 'js/chunk.S7YEFKB5.js', 'js/chunk.4K5JU6BU.js', 'js/chunk.XN2PCI2T.js', 'js/chunk.OBYI7DDK.js', 'js/chunk.JXGI3BC4.js', 'js/chunk.UE2OQYGW.js', 'js/chunk.53RHVSPW.js', 'js/chunk.WFQEGS33.js', 'js/chunk.YY6Y7EBY.js', 'js/chunk.3AHNEGYX.js', 'js/chunk.7TYQ3672.js', 'js/chunk.EMU2BWMJ.js', 'js/chunk.5KU6O3DX.js', 'js/chunk.AOTNEGYZ.js', 'js/chunk.JDV6QYKO.js', 'js/chunk.2KTWASAO.js', 'js/chunk.CWJVCKZ2.js', 'js/chunk.YJNLNTYL.js', 'js/chunk.BIZ26O66.js', 'js/chunk.G2JH3CYW.js', 'js/chunk.GW2C26YI.js', 'js/chunk.ZGRLYLZN.js', 'js/chunk.Y4NWUXOJ.js', 'js/chunk.ADG5WV5T.js', 'js/chunk.7UPET3TZ.js', 'js/chunk.BDAAZW2R.js', 'js/chunk.FV26OJEJ.js', 'js/chunk.CMPWM4M3.js', 'js/chunk.GHS3E7JS.js', 'js/render.worker.fa4546920d.js', 'lib/maplibre-gl.js', 'lib/maplibre-gl.css', 'lib/fonts/fonts.css'];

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
