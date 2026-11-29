// Charge des modules de src/ directement (Vitest les transforme) et pose leurs exports en noms globaux : les tests évaluent
// ensuite des expressions par ces noms (normState, DEFAULT_STATE, CMS.geo…), comme avant le passage à Vitest sous Node.
const ROOT = new URL('../../', import.meta.url).pathname;

export async function load(files: string[]) {
  Object.assign(globalThis, await import('./support.js'), await import('../../src/core/doc/schema.js'), await import('../../src/core/doc/poster-doc.js'));
  for (const f of ['src/core/cms.ts', ...files]) Object.assign(globalThis, await import(/* @vite-ignore */ ROOT + f));
  return globalThis;
}
/** Évalue une expression dans l'espace global (les exports des modules chargés y sont visibles) */
export const ev = (_ctx: unknown, expr: string): any => (0, eval)(expr);
