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
const VERSION = '2.4.0+051187b';   // remplacée au build (scripts/build.mjs) : <version de package.json>+<empreinte> (SemVer)
// Cache propre à ce dossier : une autre copie de l'application sur la même origine ne touche pas à ses fichiers
const SCOPE = new URL(self.registration.scope).pathname, CACHE = `${VERSION}@${SCOPE}`;
const APP = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'css/app.7fdfa0c017.css', 'js/app.X525BRLZ.js', 'js/chunk.JAWDPYGN.js', 'js/chunk.7DMSKSRY.js', 'js/chunk.EJPJTLPC.js', 'js/chunk.4UBRAODR.js', 'js/chunk.DPHLYKPL.js', 'js/chunk.AUYCRMVS.js', 'js/chunk.HMA7VJJ3.js', 'js/chunk.2RUODW4Q.js', 'js/chunk.XNIKITPU.js', 'js/chunk.KHVGBDUS.js', 'js/chunk.NJW4VG53.js', 'js/chunk.WZEO7SPD.js', 'js/chunk.VTB7LX55.js', 'js/chunk.AYK3ZJKV.js', 'js/chunk.BKHWCIZE.js', 'js/chunk.YJE3ZJJD.js', 'js/chunk.DGCCYDXK.js', 'js/chunk.325VZYZ5.js', 'js/chunk.IZ6PWIAE.js', 'js/chunk.3NC7ME7H.js', 'js/chunk.Z3N2BOF3.js', 'js/chunk.EP5C6MW4.js', 'js/chunk.P72SID53.js', 'js/chunk.S7YEFKB5.js', 'js/chunk.YX2DNSDD.js', 'js/chunk.IWLAIKAH.js', 'js/chunk.LHXGM53A.js', 'js/chunk.ZY42XD4K.js', 'js/chunk.Y57SE7LQ.js', 'js/chunk.NJMYGIJW.js', 'js/chunk.IEB6EKKN.js', 'js/chunk.MT5EDVTG.js', 'js/chunk.AXW77O33.js', 'js/chunk.2WV7UPX6.js', 'js/chunk.CLYMGBVZ.js', 'js/chunk.HTADV4AM.js', 'js/chunk.BHW2DNO3.js', 'js/chunk.6BIGN5JX.js', 'js/chunk.X75EER52.js', 'js/chunk.5GVWJLBW.js', 'js/chunk.7ZVSZSEM.js', 'js/chunk.6VCLSJYQ.js', 'js/chunk.C4GGEYI6.js', 'js/chunk.MQ3LTYQ4.js', 'js/chunk.6ANULBO2.js', 'js/chunk.TMM2GGKP.js', 'js/chunk.BGKCLEGX.js', 'js/chunk.243MDKKB.js', 'js/chunk.NUV54XQR.js', 'js/chunk.CUBI42HK.js', 'js/chunk.WDHUDBU4.js', 'js/chunk.YRYMLROD.js', 'js/chunk.OXZ5G62D.js', 'js/chunk.6L74SREU.js', 'js/chunk.HVMUS3BY.js', 'js/chunk.BDAAZW2R.js', 'js/chunk.YVFVMQEO.js', 'js/render.worker.83438bcce8.js', 'lib/maplibre-gl.js', 'lib/maplibre-gl.css', 'lib/fonts/fonts.css'];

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
