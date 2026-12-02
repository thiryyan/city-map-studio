// Aides des tests Node : documents v2 construits depuis un correctif partiel (fusion en profondeur, tableaux et null remplacés).
import {defaultDoc, normDoc, type PosterDoc} from '../../src/core/doc/schema.js';

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
function merge(base: Record<string, unknown>, patch: Record<string, unknown>): Record<string, unknown> {
  for (const [k, v] of Object.entries(patch)) base[k] = isObj(v) && isObj(base[k]) ? merge(base[k] as Record<string, unknown>, v) : v;
  return base;
}
/** Document lu sans rien de connu (valeurs de repli du schéma) : comme le document d'une nouvelle affiche, sauf le gabarit (« souvenir » ; « Cadre » pour une nouvelle affiche, #152) */
export const FALLBACK_DOC = (): PosterDoc => { const d = defaultDoc(); d.style.layout = 'souvenir'; return d; };
export type Patch = Record<string, unknown>;
/** Document v2 : valeurs par défaut, puis le correctif, le tout lu par le schéma (comme un document venu de l'extérieur) */
export const D = (patch: Patch = {}): PosterDoc => normDoc(merge(structuredClone(defaultDoc()) as unknown as Record<string, unknown>, patch));
/** Le même document, sans passer par le schéma (correctif brut) : états invalides pour les tests de correction */
export const raw = (patch: Patch = {}): PosterDoc => merge(structuredClone(defaultDoc()) as unknown as Record<string, unknown>, patch) as unknown as PosterDoc;
