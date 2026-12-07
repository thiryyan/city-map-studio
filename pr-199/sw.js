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
const VERSION = '2.4.0+5d8ef2a';   // remplacée au build (scripts/build.mjs) : <version de package.json>+<empreinte> (SemVer)
// Cache propre à ce dossier : une autre copie de l'application sur la même origine ne touche pas à ses fichiers
const SCOPE = new URL(self.registration.scope).pathname, CACHE = `${VERSION}@${SCOPE}`;
const APP = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'css/app.7dc9bbbefa.css', 'js/app.3Y5UA673.js', 'js/chunk.AJGEGTBA.js', 'js/chunk.3P3DMDBU.js', 'js/chunk.7OLVZ72O.js', 'js/chunk.T4OCNCFH.js', 'js/chunk.ML2CYCHC.js', 'js/chunk.WRCGIRHE.js', 'js/chunk.RBWQURVT.js', 'js/chunk.4NFICLIS.js', 'js/chunk.JZUVXUUH.js', 'js/chunk.KEWAQ5ZQ.js', 'js/chunk.5GZHDEM3.js', 'js/chunk.WXRAMRM2.js', 'js/chunk.EZFGN2LY.js', 'js/chunk.D2WTWLMJ.js', 'js/chunk.T4KFR5ET.js', 'js/chunk.O3ROOFBT.js', 'js/chunk.MDJL2QL7.js', 'js/chunk.GFGDEJOO.js', 'js/chunk.FK5RUFU7.js', 'js/chunk.AYK3ZJKV.js', 'js/chunk.UZP7B3QP.js', 'js/chunk.JUJHKVGZ.js', 'js/chunk.VBGAV2EE.js', 'js/chunk.M4NFTZ7C.js', 'js/chunk.374Z3YT3.js', 'js/chunk.CKNCLOYJ.js', 'js/chunk.PY444FKG.js', 'js/chunk.IXPVEPVQ.js', 'js/chunk.47UKP4UT.js', 'js/chunk.AOWAXF2E.js', 'js/chunk.C3OO4GE3.js', 'js/chunk.CZQF7LJT.js', 'js/chunk.NEAU227V.js', 'js/chunk.S7YEFKB5.js', 'js/chunk.7YUSQLVT.js', 'js/chunk.TGZATMM6.js', 'js/chunk.MWBWYFPB.js', 'js/chunk.HDTDXSNI.js', 'js/chunk.JZ4HOKLY.js', 'js/chunk.OOS6LC57.js', 'js/chunk.5RV3XOTL.js', 'js/chunk.HEPQIN5O.js', 'js/chunk.XSU2YFTL.js', 'js/chunk.EHFPJDJD.js', 'js/chunk.BKVQ5R2N.js', 'js/chunk.RZQND46X.js', 'js/chunk.YBF3KB5I.js', 'js/chunk.WVDZQNXE.js', 'js/chunk.KQKQ6RM5.js', 'js/chunk.DA64STYY.js', 'js/chunk.U2U4KUCM.js', 'js/chunk.HWBCQCPZ.js', 'js/chunk.KBAOELVY.js', 'js/chunk.2PTAECWZ.js', 'js/chunk.MQ3LTYQ4.js', 'js/chunk.6ANULBO2.js', 'js/chunk.NTGGAKYM.js', 'js/chunk.BGKCLEGX.js', 'js/chunk.FIRWZIRM.js', 'js/chunk.OLJDP3SL.js', 'js/chunk.XGXCDB5H.js', 'js/chunk.XLDRJLSP.js', 'js/chunk.HETJ2ZBT.js', 'js/chunk.MXDUFJRG.js', 'js/chunk.7A2VEL4X.js', 'js/chunk.NIV6POXB.js', 'js/chunk.BDAAZW2R.js', 'js/chunk.ZJXIYRUW.js', 'js/render.worker.25bbf0c557.js', 'lib/maplibre-gl.js', 'lib/maplibre-gl.css', 'lib/fonts/fonts.css'];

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
