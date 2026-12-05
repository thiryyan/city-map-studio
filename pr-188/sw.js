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
const VERSION = '2.4.0+4e441d7';   // remplacée au build (scripts/build.mjs) : <version de package.json>+<empreinte> (SemVer)
// Cache propre à ce dossier : une autre copie de l'application sur la même origine ne touche pas à ses fichiers
const SCOPE = new URL(self.registration.scope).pathname, CACHE = `${VERSION}@${SCOPE}`;
const APP = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'css/app.78b157d220.css', 'js/app.ATNKRTB7.js', 'js/chunk.AQC2XZU2.js', 'js/chunk.4Q6QIFON.js', 'js/chunk.YQB6C637.js', 'js/chunk.IT3GZQQE.js', 'js/chunk.ATKQYHMA.js', 'js/chunk.IRE5C44S.js', 'js/chunk.LCYS6XOS.js', 'js/chunk.7LVGKOT4.js', 'js/chunk.TBWFRY3R.js', 'js/chunk.737XEECZ.js', 'js/chunk.SGOGGR6Y.js', 'js/chunk.FDERZGDM.js', 'js/chunk.RWZUI2LK.js', 'js/chunk.AYK3ZJKV.js', 'js/chunk.2M4RFWG2.js', 'js/chunk.O5KDTBHH.js', 'js/chunk.MOWDSH44.js', 'js/chunk.BMPHVYZE.js', 'js/chunk.LZHF7DCM.js', 'js/chunk.TV3SV52P.js', 'js/chunk.BUNYQYES.js', 'js/chunk.NXNHERDM.js', 'js/chunk.IXXIVE2K.js', 'js/chunk.S7YEFKB5.js', 'js/chunk.3DCYDCL2.js', 'js/chunk.UY2MZAM5.js', 'js/chunk.TLXWEHPZ.js', 'js/chunk.D24AM26F.js', 'js/chunk.PZWG4M7Z.js', 'js/chunk.POLYSH74.js', 'js/chunk.37YH3LBD.js', 'js/chunk.VGM5BDLZ.js', 'js/chunk.NTGAG3Q7.js', 'js/chunk.7GK4KUDA.js', 'js/chunk.BLUDO53T.js', 'js/chunk.ET3LMY4K.js', 'js/chunk.BHW2DNO3.js', 'js/chunk.C3B5ZXDT.js', 'js/chunk.YFP7VHKE.js', 'js/chunk.Y6A7KG4N.js', 'js/chunk.DJWVP77I.js', 'js/chunk.55J6NUA4.js', 'js/chunk.2IJNZ746.js', 'js/chunk.MQ3LTYQ4.js', 'js/chunk.6ANULBO2.js', 'js/chunk.5Z7RXLFM.js', 'js/chunk.BGKCLEGX.js', 'js/chunk.5S33M4SW.js', 'js/chunk.NG6F2KCE.js', 'js/chunk.FQVHAVW2.js', 'js/chunk.BM7A3UOU.js', 'js/chunk.7242TDKR.js', 'js/chunk.FZ2NDGJN.js', 'js/chunk.VTGTHD2H.js', 'js/chunk.NIWOKOR2.js', 'js/chunk.BDAAZW2R.js', 'js/chunk.MUOFOILP.js', 'js/render.worker.fd8c4aea62.js', 'lib/maplibre-gl.js', 'lib/maplibre-gl.css', 'lib/fonts/fonts.css'];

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
