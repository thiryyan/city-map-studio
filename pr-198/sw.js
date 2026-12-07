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
const VERSION = '2.4.0+3cfa13a';   // remplacée au build (scripts/build.mjs) : <version de package.json>+<empreinte> (SemVer)
// Cache propre à ce dossier : une autre copie de l'application sur la même origine ne touche pas à ses fichiers
const SCOPE = new URL(self.registration.scope).pathname, CACHE = `${VERSION}@${SCOPE}`;
const APP = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'css/app.63cedabcdc.css', 'js/app.6WNQXMGW.js', 'js/chunk.MTQK2IHD.js', 'js/chunk.DNUEAWKY.js', 'js/chunk.KGZG6LSC.js', 'js/chunk.FKOYDZQN.js', 'js/chunk.I45ILMQJ.js', 'js/chunk.USDWB5QU.js', 'js/chunk.VWRNJQVI.js', 'js/chunk.QZJIB27D.js', 'js/chunk.OTNUL3HH.js', 'js/chunk.ZBI7MFZC.js', 'js/chunk.RQFSU4EI.js', 'js/chunk.6OE2NIYW.js', 'js/chunk.3F2VWRYO.js', 'js/chunk.L5DYT3UT.js', 'js/chunk.SLJLMDEP.js', 'js/chunk.AGQLWZJF.js', 'js/chunk.33FEPEC7.js', 'js/chunk.LVB3FNIK.js', 'js/chunk.AYK3ZJKV.js', 'js/chunk.RWUZ4G7F.js', 'js/chunk.QKMP5K33.js', 'js/chunk.CFQ5CKOJ.js', 'js/chunk.76AOPLJJ.js', 'js/chunk.5GLXTWUS.js', 'js/chunk.CKNCLOYJ.js', 'js/chunk.NDPHETS5.js', 'js/chunk.IXPVEPVQ.js', 'js/chunk.GEGKVCLJ.js', 'js/chunk.AOWAXF2E.js', 'js/chunk.C3OO4GE3.js', 'js/chunk.CZQF7LJT.js', 'js/chunk.NEAU227V.js', 'js/chunk.S7YEFKB5.js', 'js/chunk.YKA6EUTF.js', 'js/chunk.GNTIRK7G.js', 'js/chunk.FNJUROZI.js', 'js/chunk.RMO5EPLP.js', 'js/chunk.CHBAN3PG.js', 'js/chunk.TMZVCICV.js', 'js/chunk.ISBHRNL2.js', 'js/chunk.NQCJTWB6.js', 'js/chunk.XSU2YFTL.js', 'js/chunk.FAFQUQSC.js', 'js/chunk.SSWXYFSY.js', 'js/chunk.5AT2FVWN.js', 'js/chunk.2MCPMGIC.js', 'js/chunk.WVDZQNXE.js', 'js/chunk.PZ25GVQE.js', 'js/chunk.ADYIAU76.js', 'js/chunk.SKBSRVJE.js', 'js/chunk.T3OX53JQ.js', 'js/chunk.SJODYUPY.js', 'js/chunk.BWARQEFM.js', 'js/chunk.MQ3LTYQ4.js', 'js/chunk.6ANULBO2.js', 'js/chunk.S2VRLVXN.js', 'js/chunk.BGKCLEGX.js', 'js/chunk.MUV2LFLS.js', 'js/chunk.UWMH2C2S.js', 'js/chunk.3XPGJ4OP.js', 'js/chunk.AF2TV5UT.js', 'js/chunk.HETJ2ZBT.js', 'js/chunk.MXDUFJRG.js', 'js/chunk.7A2VEL4X.js', 'js/chunk.NIV6POXB.js', 'js/chunk.BDAAZW2R.js', 'js/chunk.ZJXIYRUW.js', 'js/render.worker.25bbf0c557.js', 'lib/maplibre-gl.js', 'lib/maplibre-gl.css', 'lib/fonts/fonts.css'];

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
