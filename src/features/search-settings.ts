/* Recherche des réglages (#182) : classement générique (src/core/search.ts) + vocabulaire de l'utilisateur (search-terms.ts) + élargissement progressif.
 * On ne montre d'abord que les bonnes réponses (début de libellé ou de mot, synonyme exact) ; s'il y en a trop peu, on élargit aux sous-chaînes et
 * aux mots-clés, puis aux fautes de frappe. Un résultat faible ne noie plus un bon. */
import {searchRanked} from '../core/search.js';
import {exactSynonymsOf, synonymsOf} from '../content/search-terms.js';
import type {Setting} from '../content/settings.js';

/** Nombre de bonnes réponses au-delà duquel on n'élargit pas */
const ENOUGH = 3;
interface Entry { label: string; keywords: string[]; exact: string[]; s: Setting }
const prepared = new WeakMap<readonly Setting[], Entry[]>();
function entries(all: readonly Setting[]): Entry[] {
  let e = prepared.get(all);
  if (!e) { e = all.map(s => ({label: s.label, keywords: [...(s.keywords ?? []), ...synonymsOf(s.id)], exact: exactSynonymsOf(s.id), s})); prepared.set(all, e); }
  return e;
}

export interface Hit { s: Setting; tier: number }
/** Les choix d'une même famille (thèmes, gabarits, symboles du repère…) se ressemblent : au-delà de ce nombre par famille, ils passent après les autres réponses */
const PER_FAMILY = 3;
/** Un réglage ou une commande passe avant un simple choix de même palier (« repère » mène d'abord à « Placer le repère », puis aux symboles) */
const CHOICE_PENALTY = 1.5;
const family = (id: string) => id.slice(0, id.lastIndexOf('.'));
/** Réponses à la saisie : `top` s'affiche d'emblée, `more` (choix en surnombre dans une famille) derrière « Afficher les autres » */
export function searchHits(all: readonly Setting[], query: string): {top: Hit[]; more: Hit[]} {
  const ranked = searchRanked(entries(all), query).map(r => ({s: r.e.s, tier: r.tier}));
  const strong = ranked.filter(h => h.tier <= 1);
  const base = strong.length >= ENOUGH ? strong : (ranked.filter(h => h.tier <= 3).length >= 3 ? ranked.filter(h => h.tier <= 3) : ranked);
  const key = (h: Hit) => h.tier + (h.s.kind === 'choice' ? CHOICE_PENALTY : 0);
  const sorted = base.map((h, i) => ({h, i})).sort((a, b) => key(a.h) - key(b.h) || a.i - b.i).map(x => x.h);
  const seen = new Map<string, number>(), head: Hit[] = [], tail: Hit[] = [];
  for (const h of sorted) {
    if (h.s.kind !== 'choice') { head.push(h); continue; }
    const f = family(h.s.id), n = seen.get(f) ?? 0; seen.set(f, n + 1);
    (n < PER_FAMILY ? head : tail).push(h);
  }
  return {top: head, more: tail};
}
export const searchSettings = (all: readonly Setting[], query: string): Setting[] => { const r = searchHits(all, query); return [...r.top, ...r.more].map(h => h.s); };
