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
const VERSION = '2.4.0+8b1f975';   // remplacée au build (scripts/build.mjs) : <version de package.json>+<empreinte> (SemVer)
// Cache propre à ce dossier : une autre copie de l'application sur la même origine ne touche pas à ses fichiers
const SCOPE = new URL(self.registration.scope).pathname, CACHE = `${VERSION}@${SCOPE}`;
const APP = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'css/app.78dfcfa58b.css', 'js/app.IZQJW3PL.js', 'js/chunk.IPYVNPRS.js', 'js/chunk.R54EYSJF.js', 'js/chunk.JCQRNTIU.js', 'js/chunk.6PDE7COF.js', 'js/chunk.EPJLI4JE.js', 'js/chunk.JMYR55XF.js', 'js/chunk.LY6NSHOL.js', 'js/chunk.4TUWUWSY.js', 'js/chunk.HAF5NCCW.js', 'js/chunk.GQSD4J6F.js', 'js/chunk.HG5SCODM.js', 'js/chunk.PLSNGIDL.js', 'js/chunk.GUVVKZI3.js', 'js/chunk.QTZJKY7V.js', 'js/chunk.ZC6T672Q.js', 'js/chunk.7T3FABTR.js', 'js/chunk.NJFMSPB7.js', 'js/chunk.Y6OJG5QT.js', 'js/chunk.5U24S6S5.js', 'js/chunk.3CJFOQQ3.js', 'js/chunk.GWWAQ7Z5.js', 'js/chunk.AOFHTTAG.js', 'js/chunk.O4QGCBE6.js', 'js/chunk.JCE3H4FF.js', 'js/chunk.QGJB73AG.js', 'js/chunk.PLXET2IU.js', 'js/chunk.PSEGAR27.js', 'js/chunk.AYK3ZJKV.js', 'js/chunk.Z4HDZCVR.js', 'js/chunk.VR7NQPPN.js', 'js/chunk.5WA7QV2L.js', 'js/chunk.5WYLP3JS.js', 'js/chunk.VWAFPAY6.js', 'js/chunk.4BWVXTRA.js', 'js/chunk.C33KXL6A.js', 'js/chunk.H7KM43TV.js', 'js/chunk.IXPVEPVQ.js', 'js/chunk.BFEWCTGT.js', 'js/chunk.PD4EAMME.js', 'js/chunk.DW2UAMTR.js', 'js/chunk.URR7FUIV.js', 'js/chunk.OPEXDCQH.js', 'js/chunk.CKNCLOYJ.js', 'js/chunk.MQ3LTYQ4.js', 'js/chunk.6ANULBO2.js', 'js/chunk.7RZRNPEO.js', 'js/chunk.DJ5ASYNY.js', 'js/chunk.BGKCLEGX.js', 'js/chunk.WVDZQNXE.js', 'js/chunk.FSRB6BKO.js', 'js/chunk.PMBGATIK.js', 'js/chunk.5MVKEPE3.js', 'js/chunk.XWINGKTX.js', 'js/chunk.S7YEFKB5.js', 'js/chunk.LARUFF4N.js', 'js/chunk.W5F6BP5Z.js', 'js/chunk.QUPBQD2E.js', 'js/chunk.E3H463ZG.js', 'js/chunk.PXDVCKHF.js', 'js/chunk.W4ZPPNDO.js', 'js/chunk.XQD5XLMF.js', 'js/chunk.TPFC2CVV.js', 'js/chunk.YXT6ISUQ.js', 'js/chunk.HTMAOSI5.js', 'js/chunk.IMJAUAXT.js', 'js/chunk.MW4OFJQ2.js', 'js/chunk.M5HP5W6P.js', 'js/chunk.ZMPTJ27W.js', 'js/chunk.YKOWWCCR.js', 'js/chunk.2KTWASAO.js', 'js/chunk.ERHCWM73.js', 'js/chunk.4BSSMUJM.js', 'js/chunk.PIS3Z5OU.js', 'js/chunk.45NVUWQP.js', 'js/chunk.3XCLBHBQ.js', 'js/chunk.V4EFLJUI.js', 'js/chunk.KFALIEVI.js', 'js/chunk.Y4NWUXOJ.js', 'js/chunk.ADG5WV5T.js', 'js/chunk.7UPET3TZ.js', 'js/chunk.BDAAZW2R.js', 'js/chunk.JHNQVKUT.js', 'js/chunk.CMPWM4M3.js', 'js/chunk.GHS3E7JS.js', 'js/render.worker.fa4546920d.js', 'lib/maplibre-gl.js', 'lib/maplibre-gl.css', 'lib/fonts/fonts.css'];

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
