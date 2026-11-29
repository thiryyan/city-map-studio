/* City Map Studio — Version de l'application.
 * Identique à VERSION de sw.js (les deux générées par le build ; vérifié par tests/node/site.test.ts) : la page connaît sa version
 * même sans service worker (première visite, hors ligne, tests). Format SemVer (#118) : <version de package.json>+<empreinte du
 * contenu>, par exemple 2.0.0-alpha.1+3522713. */
export const version: string = '0.0.0-dev';   // remplacée au build (scripts/build.mjs), comme VERSION de sw.js
/** Libellé lisible : « 2.0.0-alpha.1 (3522713) » ; ancien format « cms-2026-11-28-3522713 » → « 28/11/2026 (3522713) »
 *  (copie hors ligne d'avant #118) ; autre format rendu tel quel */
export const label = (v?: string): string => {
  const s = /^(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)(?:\+([0-9A-Za-z.-]+))?$/.exec(v || '');
  if (s) return s[1] + (s[2] ? ` (${s[2]})` : '');
  const m = /^cms-(\d{4})-(\d\d)-(\d\d)-?(.*)$/.exec(v || '');
  return m ? `${m[3]}/${m[2]}/${m[1]}` + (m[4] ? ` (${m[4]})` : '') : (v || 'inconnue');
};
export const build = {version, label};
