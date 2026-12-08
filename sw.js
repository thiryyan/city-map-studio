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
const VERSION = '2.4.0+3b0e5cc';   // remplacée au build (scripts/build.mjs) : <version de package.json>+<empreinte> (SemVer)
// Cache propre à ce dossier : une autre copie de l'application sur la même origine ne touche pas à ses fichiers
const SCOPE = new URL(self.registration.scope).pathname, CACHE = `${VERSION}@${SCOPE}`;
const APP = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'css/app.78dfcfa58b.css', 'js/app.RM5IPSWS.js', 'js/chunk.VRG7GZTW.js', 'js/chunk.7BVB46XD.js', 'js/chunk.AWA7K4JP.js', 'js/chunk.MWF4PSIH.js', 'js/chunk.TBEPVEZD.js', 'js/chunk.3N3Z32ZF.js', 'js/chunk.HIA7VUKB.js', 'js/chunk.PCMRCZ3C.js', 'js/chunk.LHFOXPHK.js', 'js/chunk.MKR6DUF5.js', 'js/chunk.5QWE3ZIW.js', 'js/chunk.VIYB53XK.js', 'js/chunk.LUBEQZML.js', 'js/chunk.E437DESM.js', 'js/chunk.JZGGL2MU.js', 'js/chunk.J7JSVI3V.js', 'js/chunk.JCE3H4FF.js', 'js/chunk.AJOSJE3R.js', 'js/chunk.GPCYMPZL.js', 'js/chunk.WD6IHQWM.js', 'js/chunk.QGJB73AG.js', 'js/chunk.MBXQFJUX.js', 'js/chunk.AYK3ZJKV.js', 'js/chunk.T7Y3F2EE.js', 'js/chunk.IXPVEPVQ.js', 'js/chunk.WVS35OAC.js', 'js/chunk.U5LUFA5O.js', 'js/chunk.CKNCLOYJ.js', 'js/chunk.D66YDWVF.js', 'js/chunk.PTDUP6TB.js', 'js/chunk.MQ3LTYQ4.js', 'js/chunk.6ANULBO2.js', 'js/chunk.URBROTJK.js', 'js/chunk.YKWQFDDT.js', 'js/chunk.WVDZQNXE.js', 'js/chunk.PY6ET6ND.js', 'js/chunk.QLNHXA6J.js', 'js/chunk.OZMJMFTD.js', 'js/chunk.6LJJINML.js', 'js/chunk.BGKCLEGX.js', 'js/chunk.FSRB6BKO.js', 'js/chunk.PMBGATIK.js', 'js/chunk.EADZ67ZS.js', 'js/chunk.XWINGKTX.js', 'js/chunk.S7YEFKB5.js', 'js/chunk.FJIDZ3XL.js', 'js/chunk.CWOVO6ER.js', 'js/chunk.J2G3HJ4C.js', 'js/chunk.PVA2DWXW.js', 'js/chunk.Y3NDK6ZR.js', 'js/chunk.3FU62PRP.js', 'js/chunk.OB3XMDSV.js', 'js/chunk.E4E6GHKO.js', 'js/chunk.5LRX4EE5.js', 'js/chunk.ME3KRVGE.js', 'js/chunk.LSZTCE2V.js', 'js/chunk.O45JVAW2.js', 'js/chunk.UC5NHAOC.js', 'js/chunk.2KTWASAO.js', 'js/chunk.L3UZZUHO.js', 'js/chunk.WJECK67Y.js', 'js/chunk.VVOCM6QJ.js', 'js/chunk.N7ZK5H52.js', 'js/chunk.IHEKPTS7.js', 'js/chunk.O7UVHZFP.js', 'js/chunk.ZETVZZZP.js', 'js/chunk.CMPWM4M3.js', 'js/chunk.ADG5WV5T.js', 'js/chunk.7UPET3TZ.js', 'js/chunk.GHS3E7JS.js', 'js/chunk.BDAAZW2R.js', 'js/render.worker.fa4546920d.js', 'lib/maplibre-gl.js', 'lib/maplibre-gl.css', 'lib/fonts/fonts.css'];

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
