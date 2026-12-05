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
const VERSION = '2.4.0+5c523ac';   // remplacée au build (scripts/build.mjs) : <version de package.json>+<empreinte> (SemVer)
// Cache propre à ce dossier : une autre copie de l'application sur la même origine ne touche pas à ses fichiers
const SCOPE = new URL(self.registration.scope).pathname, CACHE = `${VERSION}@${SCOPE}`;
const APP = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'css/app.78b157d220.css', 'js/app.MC56COEV.js', 'js/chunk.54YCPLQ7.js', 'js/chunk.KG2WP4JM.js', 'js/chunk.JNMEIUJF.js', 'js/chunk.R2IMOFBA.js', 'js/chunk.XRJ25OWO.js', 'js/chunk.2IEBGMQ6.js', 'js/chunk.DKHSNM5P.js', 'js/chunk.PN2U4LJK.js', 'js/chunk.GRIE2GUK.js', 'js/chunk.UNRCEZZD.js', 'js/chunk.ECJP7F76.js', 'js/chunk.7NRQH4AR.js', 'js/chunk.MSK4IZYO.js', 'js/chunk.AYK3ZJKV.js', 'js/chunk.UWUJD5FX.js', 'js/chunk.SRXWCFTZ.js', 'js/chunk.376XOH3P.js', 'js/chunk.66DCNJSZ.js', 'js/chunk.DFL2RQ27.js', 'js/chunk.TV3SV52P.js', 'js/chunk.BUNYQYES.js', 'js/chunk.NXNHERDM.js', 'js/chunk.IXXIVE2K.js', 'js/chunk.S7YEFKB5.js', 'js/chunk.PIYZOFEB.js', 'js/chunk.EJCJOSSU.js', 'js/chunk.V5LDVU44.js', 'js/chunk.DJZPD5LZ.js', 'js/chunk.TOSIJSG6.js', 'js/chunk.UC7Y2YKO.js', 'js/chunk.RGOJ6BYO.js', 'js/chunk.VGM5BDLZ.js', 'js/chunk.6XQ4AJ7B.js', 'js/chunk.NGMJOB3F.js', 'js/chunk.C47ZC2GK.js', 'js/chunk.S2JOXFBI.js', 'js/chunk.BHW2DNO3.js', 'js/chunk.VD4X7LAI.js', 'js/chunk.LECACVMW.js', 'js/chunk.U2CMFSYQ.js', 'js/chunk.ME55JAUA.js', 'js/chunk.DDPJW5AP.js', 'js/chunk.Z3CWMXEM.js', 'js/chunk.MQ3LTYQ4.js', 'js/chunk.6ANULBO2.js', 'js/chunk.ZCSJ6O6O.js', 'js/chunk.BGKCLEGX.js', 'js/chunk.SZSUKRA5.js', 'js/chunk.IXU6XFSK.js', 'js/chunk.NMHLIGKD.js', 'js/chunk.5CF5Q5QC.js', 'js/chunk.7242TDKR.js', 'js/chunk.FZ2NDGJN.js', 'js/chunk.VTGTHD2H.js', 'js/chunk.NIWOKOR2.js', 'js/chunk.BDAAZW2R.js', 'js/chunk.MUOFOILP.js', 'js/render.worker.2073c7d4be.js', 'lib/maplibre-gl.js', 'lib/maplibre-gl.css', 'lib/fonts/fonts.css'];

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
