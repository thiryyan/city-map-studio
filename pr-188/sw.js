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
const VERSION = '2.4.0+2381639';   // remplacée au build (scripts/build.mjs) : <version de package.json>+<empreinte> (SemVer)
// Cache propre à ce dossier : une autre copie de l'application sur la même origine ne touche pas à ses fichiers
const SCOPE = new URL(self.registration.scope).pathname, CACHE = `${VERSION}@${SCOPE}`;
const APP = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'css/app.78b157d220.css', 'js/app.YQUPTYTN.js', 'js/chunk.QJQLFCA4.js', 'js/chunk.RPPTD2MG.js', 'js/chunk.VUGZSN6L.js', 'js/chunk.LKHASYU3.js', 'js/chunk.SUQJPWP2.js', 'js/chunk.MIE4KS6T.js', 'js/chunk.4WMV45XA.js', 'js/chunk.E2KU3EHY.js', 'js/chunk.ZQLIXARL.js', 'js/chunk.7TGU4E5V.js', 'js/chunk.ZI25DKJL.js', 'js/chunk.AYXTMROE.js', 'js/chunk.Y2L67IFC.js', 'js/chunk.AYK3ZJKV.js', 'js/chunk.VVA2PHAL.js', 'js/chunk.6WLKYPVM.js', 'js/chunk.A7YBC4QT.js', 'js/chunk.A6L3LA2V.js', 'js/chunk.TCYBMWFW.js', 'js/chunk.R7W45S4F.js', 'js/chunk.LGTNTSDP.js', 'js/chunk.FXIOQA6L.js', 'js/chunk.2BHOHFUM.js', 'js/chunk.S7YEFKB5.js', 'js/chunk.ZNHGH2S7.js', 'js/chunk.DG5XUCQQ.js', 'js/chunk.GAFL7V6C.js', 'js/chunk.SLIPWDUE.js', 'js/chunk.Q2F3SXTC.js', 'js/chunk.KX6T4DL2.js', 'js/chunk.C3IUXCYX.js', 'js/chunk.FOQDLLWV.js', 'js/chunk.WUN6T2AL.js', 'js/chunk.4VRGKT2L.js', 'js/chunk.TMTNMEUC.js', 'js/chunk.M6GHAZHB.js', 'js/chunk.BHW2DNO3.js', 'js/chunk.RG4DT6JJ.js', 'js/chunk.XPUPP2EI.js', 'js/chunk.WNTDUZIL.js', 'js/chunk.GEBF7JMN.js', 'js/chunk.YOD7WW6B.js', 'js/chunk.KC77AC4L.js', 'js/chunk.MQ3LTYQ4.js', 'js/chunk.6ANULBO2.js', 'js/chunk.J2TLM7NO.js', 'js/chunk.BGKCLEGX.js', 'js/chunk.IIFZ7BNR.js', 'js/chunk.C5UUBFC3.js', 'js/chunk.NB3QLMIR.js', 'js/chunk.VGPPJVWZ.js', 'js/chunk.PE2JOEP7.js', 'js/chunk.GQU54HMT.js', 'js/chunk.QH3JQ2JF.js', 'js/chunk.4JT3GQYG.js', 'js/chunk.BDAAZW2R.js', 'js/chunk.GPDMKVED.js', 'js/render.worker.8fc9bcaa54.js', 'lib/maplibre-gl.js', 'lib/maplibre-gl.css', 'lib/fonts/fonts.css'];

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
