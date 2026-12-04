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
const VERSION = '2.4.0+4520e18';   // remplacée au build (scripts/build.mjs) : <version de package.json>+<empreinte> (SemVer)
// Cache propre à ce dossier : une autre copie de l'application sur la même origine ne touche pas à ses fichiers
const SCOPE = new URL(self.registration.scope).pathname, CACHE = `${VERSION}@${SCOPE}`;
const APP = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'css/app.1aa23d7d37.css', 'js/app.SXUGUWZK.js', 'js/chunk.5THODZ62.js', 'js/chunk.QQ5GI3CS.js', 'js/chunk.RCNQIAMI.js', 'js/chunk.AQWM2Q4X.js', 'js/chunk.LOQL2GMH.js', 'js/chunk.76LKXFTJ.js', 'js/chunk.PQVTPK5R.js', 'js/chunk.EGWB2QDE.js', 'js/chunk.JU3WQZ6T.js', 'js/chunk.TNK7VKMR.js', 'js/chunk.B5YN5SB7.js', 'js/chunk.3MGCMNHR.js', 'js/chunk.2DYFQPTT.js', 'js/chunk.AYK3ZJKV.js', 'js/chunk.JWKZQFFN.js', 'js/chunk.JTF2L6ND.js', 'js/chunk.A4NSMYY3.js', 'js/chunk.REQECW7W.js', 'js/chunk.2NLOEKZL.js', 'js/chunk.T66LI4UN.js', 'js/chunk.ONHO6E55.js', 'js/chunk.RH7FSOZZ.js', 'js/chunk.ST3564S7.js', 'js/chunk.S7YEFKB5.js', 'js/chunk.OKZGVOML.js', 'js/chunk.PTWVBMY5.js', 'js/chunk.P4L7NSWW.js', 'js/chunk.OMOSWUGS.js', 'js/chunk.JO3UYC24.js', 'js/chunk.3RT5G3OG.js', 'js/chunk.DH5TS6BL.js', 'js/chunk.7G5EJKKK.js', 'js/chunk.3P5YARBM.js', 'js/chunk.7TCHHVUT.js', 'js/chunk.MA5H4TNA.js', 'js/chunk.BPUGQQY3.js', 'js/chunk.N3TTI5YB.js', 'js/chunk.NYXVZ3BM.js', 'js/chunk.JU2DETPM.js', 'js/chunk.QJCLGL2Q.js', 'js/chunk.M6IUT7HG.js', 'js/chunk.C2KTPH5Q.js', 'js/chunk.YD34FGQX.js', 'js/chunk.MQ3LTYQ4.js', 'js/chunk.6ANULBO2.js', 'js/chunk.QFMEUIWR.js', 'js/chunk.BGKCLEGX.js', 'js/chunk.IIGDLKCM.js', 'js/chunk.OS77KS3P.js', 'js/chunk.5LO22SC3.js', 'js/chunk.O7RT7IIX.js', 'js/chunk.JOMJ4TSY.js', 'js/chunk.SZEN3QWC.js', 'js/chunk.PXNICUYQ.js', 'js/chunk.U6GFDOJN.js', 'js/chunk.BDAAZW2R.js', 'js/chunk.NUPEMZ35.js', 'js/render.worker.702ba68885.js', 'lib/maplibre-gl.js', 'lib/maplibre-gl.css', 'lib/fonts/fonts.css'];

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
