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
const VERSION = '2.4.0+c20edea';   // remplacée au build (scripts/build.mjs) : <version de package.json>+<empreinte> (SemVer)
// Cache propre à ce dossier : une autre copie de l'application sur la même origine ne touche pas à ses fichiers
const SCOPE = new URL(self.registration.scope).pathname, CACHE = `${VERSION}@${SCOPE}`;
const APP = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'css/app.5b2eb04e46.css', 'js/app.MCEYKL4E.js', 'js/chunk.ZPFPIQRS.js', 'js/chunk.6R7K4ITR.js', 'js/chunk.P57L3Q4U.js', 'js/chunk.QRGDKOI6.js', 'js/chunk.KUWJIQKU.js', 'js/chunk.BX3YSQFH.js', 'js/chunk.FQB4QCHG.js', 'js/chunk.IU5EKGPG.js', 'js/chunk.5ZUFOQHU.js', 'js/chunk.42CPJEVJ.js', 'js/chunk.4LDHALK3.js', 'js/chunk.356Y3ZDL.js', 'js/chunk.4OT4L3K3.js', 'js/chunk.OAJS6OKI.js', 'js/chunk.22D7E6AZ.js', 'js/chunk.SWIMXZLO.js', 'js/chunk.AYK3ZJKV.js', 'js/chunk.MGC6O2OQ.js', 'js/chunk.XUK4VT6L.js', 'js/chunk.ESQOF6AA.js', 'js/chunk.OAPYVIW2.js', 'js/chunk.JZPOKJOB.js', 'js/chunk.EL23YPR3.js', 'js/chunk.7WN55HQS.js', 'js/chunk.REOS4REO.js', 'js/chunk.5TFDC2TZ.js', 'js/chunk.EIQ7T6S6.js', 'js/chunk.S7YEFKB5.js', 'js/chunk.QHF7OWXF.js', 'js/chunk.IXI2VJIH.js', 'js/chunk.5POUR44L.js', 'js/chunk.6NAUP7MS.js', 'js/chunk.THSG3IR6.js', 'js/chunk.ZOBCZGRB.js', 'js/chunk.DK6RXBY5.js', 'js/chunk.KC37WXV2.js', 'js/chunk.C2IGYIIN.js', 'js/chunk.RXHGID4R.js', 'js/chunk.WIV3NYMF.js', 'js/chunk.HWFFABYD.js', 'js/chunk.WVDZQNXE.js', 'js/chunk.ZU6NYG3A.js', 'js/chunk.HPG3GMFI.js', 'js/chunk.5LO7EPFR.js', 'js/chunk.KUU4QXOE.js', 'js/chunk.4ONMCJCQ.js', 'js/chunk.XK2VHA3D.js', 'js/chunk.MQ3LTYQ4.js', 'js/chunk.6ANULBO2.js', 'js/chunk.ZTAHHU6P.js', 'js/chunk.BGKCLEGX.js', 'js/chunk.6MGIDS4V.js', 'js/chunk.MP7QMKJ7.js', 'js/chunk.WZPYWKIC.js', 'js/chunk.S4YMRA7H.js', 'js/chunk.AHVQSWTO.js', 'js/chunk.DD6OQYWV.js', 'js/chunk.OUVNRRRR.js', 'js/chunk.N2CVFOAD.js', 'js/chunk.BDAAZW2R.js', 'js/chunk.ZQ3Z2QV2.js', 'js/render.worker.74b7a767ce.js', 'lib/maplibre-gl.js', 'lib/maplibre-gl.css', 'lib/fonts/fonts.css'];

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
