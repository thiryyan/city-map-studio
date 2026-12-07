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
const VERSION = '2.4.0+0efdfe0';   // remplacée au build (scripts/build.mjs) : <version de package.json>+<empreinte> (SemVer)
// Cache propre à ce dossier : une autre copie de l'application sur la même origine ne touche pas à ses fichiers
const SCOPE = new URL(self.registration.scope).pathname, CACHE = `${VERSION}@${SCOPE}`;
const APP = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'css/app.3d986d8a17.css', 'js/app.KY2AXEWO.js', 'js/chunk.5TJ5VO5G.js', 'js/chunk.4ARC2BAK.js', 'js/chunk.QI2ZU5MU.js', 'js/chunk.ULM3Y526.js', 'js/chunk.NA7V5OVC.js', 'js/chunk.GQZRZGGD.js', 'js/chunk.5JVOV2QI.js', 'js/chunk.IM6FJXFT.js', 'js/chunk.ACFPXK4I.js', 'js/chunk.HJZKNMAV.js', 'js/chunk.BHNEE5IL.js', 'js/chunk.YGKHUE22.js', 'js/chunk.3BGDSGPS.js', 'js/chunk.PXC6VOEL.js', 'js/chunk.D23Z4VZD.js', 'js/chunk.TD3FCLOJ.js', 'js/chunk.MDJL2QL7.js', 'js/chunk.HL2YT47E.js', 'js/chunk.FRZAKUBA.js', 'js/chunk.AYK3ZJKV.js', 'js/chunk.SGKGUQNN.js', 'js/chunk.6DVEIGDZ.js', 'js/chunk.VBGAV2EE.js', 'js/chunk.Z3BOABEM.js', 'js/chunk.6P7TSBKB.js', 'js/chunk.CKNCLOYJ.js', 'js/chunk.W7GK7PLA.js', 'js/chunk.IXPVEPVQ.js', 'js/chunk.47UKP4UT.js', 'js/chunk.AOWAXF2E.js', 'js/chunk.C3OO4GE3.js', 'js/chunk.CZQF7LJT.js', 'js/chunk.NEAU227V.js', 'js/chunk.S7YEFKB5.js', 'js/chunk.NOOOJTL3.js', 'js/chunk.EVGEPFBW.js', 'js/chunk.3HQTQXHX.js', 'js/chunk.3RRROR6O.js', 'js/chunk.J335VZXJ.js', 'js/chunk.T3I2RAKG.js', 'js/chunk.B5T5ZQTL.js', 'js/chunk.EDWBJDNQ.js', 'js/chunk.XSU2YFTL.js', 'js/chunk.SNXE55VI.js', 'js/chunk.KDQMQN2Y.js', 'js/chunk.IH4YFI7K.js', 'js/chunk.I2GA7YYN.js', 'js/chunk.WVDZQNXE.js', 'js/chunk.HWKVO3VP.js', 'js/chunk.JLJ53ZYD.js', 'js/chunk.2ZCLI7TI.js', 'js/chunk.L4GOG2ER.js', 'js/chunk.KBAOELVY.js', 'js/chunk.STAXXHJ2.js', 'js/chunk.MQ3LTYQ4.js', 'js/chunk.6ANULBO2.js', 'js/chunk.NTGGAKYM.js', 'js/chunk.BGKCLEGX.js', 'js/chunk.SQ7PCYX7.js', 'js/chunk.LVDPF4UH.js', 'js/chunk.SOOE2PLQ.js', 'js/chunk.XLDRJLSP.js', 'js/chunk.HETJ2ZBT.js', 'js/chunk.MXDUFJRG.js', 'js/chunk.7A2VEL4X.js', 'js/chunk.NIV6POXB.js', 'js/chunk.BDAAZW2R.js', 'js/chunk.ZJXIYRUW.js', 'js/render.worker.25bbf0c557.js', 'lib/maplibre-gl.js', 'lib/maplibre-gl.css', 'lib/fonts/fonts.css'];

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
