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
const VERSION = '2.5.0+16759b8';   // remplacée au build (scripts/build.mjs) : <version de package.json>+<empreinte> (SemVer)
// Cache propre à ce dossier : une autre copie de l'application sur la même origine ne touche pas à ses fichiers
const SCOPE = new URL(self.registration.scope).pathname, CACHE = `${VERSION}@${SCOPE}`;
const APP = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'css/app.9af6058c04.css', 'js/app.RFB2RYLL.js', 'js/chunk.Y5ZAQOJ5.js', 'js/chunk.RDGHDSXN.js', 'js/chunk.DW75JE4E.js', 'js/chunk.MKVQ4GV5.js', 'js/chunk.KCLD3GRR.js', 'js/chunk.T2K5MQE6.js', 'js/chunk.HCGFRJF5.js', 'js/chunk.5XPWX2FY.js', 'js/chunk.LY6NSHOL.js', 'js/chunk.3FWAARVK.js', 'js/chunk.MD77TA4V.js', 'js/chunk.BGHSLIZF.js', 'js/chunk.GJ7PPTSX.js', 'js/chunk.5WZ7MM56.js', 'js/chunk.5XM4KERW.js', 'js/chunk.AKKFYNUI.js', 'js/chunk.RLGCY2IR.js', 'js/chunk.SGUSYXLV.js', 'js/chunk.K4H45CCC.js', 'js/chunk.NKXKZMLA.js', 'js/chunk.AM55YJOH.js', 'js/chunk.FHAQMIOD.js', 'js/chunk.D5MJZ7WL.js', 'js/chunk.YR635VQJ.js', 'js/chunk.65QK5ZWC.js', 'js/chunk.BNA5F4WL.js', 'js/chunk.NC5G6Q2K.js', 'js/chunk.CFD354UX.js', 'js/chunk.P4CGGYH6.js', 'js/chunk.AYK3ZJKV.js', 'js/chunk.A6Z4RZL5.js', 'js/chunk.DFI736HQ.js', 'js/chunk.V3M6APAC.js', 'js/chunk.OHDUJJCF.js', 'js/chunk.IYLXEMHC.js', 'js/chunk.IIEKYMNR.js', 'js/chunk.TO44DHBI.js', 'js/chunk.4VD3VHGR.js', 'js/chunk.IXPVEPVQ.js', 'js/chunk.IOG5GZ6W.js', 'js/chunk.33L55IDN.js', 'js/chunk.JA7US52I.js', 'js/chunk.L3BWUHYL.js', 'js/chunk.7FXJFVER.js', 'js/chunk.ERAYQJAO.js', 'js/chunk.CKNCLOYJ.js', 'js/chunk.MQ3LTYQ4.js', 'js/chunk.6ANULBO2.js', 'js/chunk.4V6JQGBE.js', 'js/chunk.B42NUZAT.js', 'js/chunk.BGKCLEGX.js', 'js/chunk.WVDZQNXE.js', 'js/chunk.CZS65UO4.js', 'js/chunk.AHFX6VB4.js', 'js/chunk.WYOCWTHA.js', 'js/chunk.FO23JBBA.js', 'js/chunk.S7YEFKB5.js', 'js/chunk.5PBDUZQD.js', 'js/chunk.54XNJOF4.js', 'js/chunk.LYX3MLCS.js', 'js/chunk.VJ2DMREK.js', 'js/chunk.ALASJQEA.js', 'js/chunk.4Y5PJ576.js', 'js/chunk.FA55ZCMX.js', 'js/chunk.CF6D2JDV.js', 'js/chunk.GOIBDHKO.js', 'js/chunk.XCRH5KVY.js', 'js/chunk.PAHZQ4V2.js', 'js/chunk.VJD35NQK.js', 'js/chunk.VFLOMJIZ.js', 'js/chunk.ZLIN22TW.js', 'js/chunk.2M3C3QHH.js', 'js/chunk.CTCV5HEK.js', 'js/chunk.USCWX4BR.js', 'js/chunk.OI7WAE77.js', 'js/chunk.XQWWQLOC.js', 'js/chunk.DZKRJP5S.js', 'js/chunk.Z2OALYMN.js', 'js/chunk.HHDVY5WS.js', 'js/chunk.X6BJCLCO.js', 'js/chunk.362TO2NO.js', 'js/chunk.BDAAZW2R.js', 'js/chunk.YPYTDKFW.js', 'js/chunk.GETW32IF.js', 'js/chunk.FOJRIGIN.js', 'js/render.worker.e27b012969.js', 'lib/maplibre-gl.js', 'lib/maplibre-gl.css', 'lib/fonts/fonts.css'];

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
