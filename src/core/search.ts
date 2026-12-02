/* City Map Studio — Recherche de la palette de commandes (Horizon 5, lot 1, #166). Calcul pur, testé sous Node (tests/node/search.test.ts).
 * Normalisation : décomposition NFD sans diacritiques, minuscules, apostrophes et tirets unifiés.
 * Classement par paliers (le plus bas l'emporte) : 0 début du libellé, 1 début d'un mot du libellé, 2 sous-chaîne du libellé (3 caractères et plus),
 * 3 mot-clé (début, ou sous-chaîne de 3 caractères et plus), 4 une faute de frappe tolérée (distance de Damerau-Levenshtein ≤ 1) sur un mot de 5 lettres et plus.
 * Requête de plusieurs mots : chaque mot doit trouver sa place ; le palier retenu est le plus mauvais des mots.
 * À palier égal : libellé le plus court, puis ordre du registre. Recherche linéaire : environ 200 entrées en bien moins de 1 ms.
 * Pas de bibliothèque (décision D7, comparatif dans la PR) : Fuse.js classe par proximité et non par paliers, pèse 7,1 Ko compressés
 * et ne traite pas les apostrophes. */

/** Texte normalisé : « L’Allure » → « l'allure », « Été » → « ete » */
export function norm(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[\u2019\u2018\u02bc`\u00b4]/g, "'").replace(/[\u2010-\u2015]/g, '-').replace(/\s+/g, ' ').trim();
}
const words = (s: string) => s.split(/[\s'’\-–—(),.:;/«»"]+/).filter(Boolean);

/** Distance de Damerau-Levenshtein (transposition adjacente comprise) bornée : rend 2 dès qu'elle dépasse 1 */
export function within1(a: string, b: string): boolean {
  if (a === b) return true;
  const la = a.length, lb = b.length; if (Math.abs(la - lb) > 1) return false;
  let i = 0; while (i < la && i < lb && a[i] === b[i]) i++;
  if (la === lb) return a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
  return la > lb ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
}

export interface Searchable { label: string; keywords?: string[] }
interface Prepared { label: string; words: string[]; kws: string[]; kwWords: string[] }
const cache = new WeakMap<Searchable, Prepared>();
function prep(e: Searchable): Prepared {
  let p = cache.get(e);
  if (!p) { const label = norm(e.label), kws = (e.keywords ?? []).map(norm); p = {label, words: words(label), kws, kwWords: kws.flatMap(words)}; cache.set(e, p); }
  return p;
}

/** Palier d'un mot (ou de la requête entière) pour une entrée ; -1 : absent */
function tier(p: Prepared, q: string): number {
  if (p.label.startsWith(q)) return 0;
  if (p.words.some(w => w.startsWith(q))) return 1;
  if (q.length >= 3 && p.label.includes(q)) return 2;   // sous-chaîne : 3 caractères au moins (« or » ne remonte pas « Exporter »)
  if (p.kws.some(k => k.startsWith(q) || (q.length >= 3 && k.includes(q)))) return 3;
  if (q.length >= 5 && [...p.words, ...p.kwWords].some(w => w.length >= 4 && (within1(q, w) || (w.length > q.length && within1(q, w.slice(0, q.length)))))) return 4;
  return -1;
}

/** Palier d'une entrée pour la requête normalisée, ou -1 */
export function rank(e: Searchable, q: string): number {
  const p = prep(e), whole = tier(p, q); if (whole >= 0 || !q.includes(' ')) return whole;
  let worst = 0;
  for (const w of q.split(' ')) { const t = tier(p, w); if (t < 0) return -1; worst = Math.max(worst, t); }
  return worst;
}

/** Entrées qui répondent à la requête, de la meilleure à la moins bonne ; requête vide : liste vide */
export function search<T extends Searchable>(entries: readonly T[], query: string, limit = 50): T[] {
  const q = norm(query); if (!q) return [];
  const hits: [T, number, number][] = [];
  entries.forEach((e, i) => { const t = rank(e, q); if (t >= 0) hits.push([e, t, i]); });
  hits.sort((a, b) => a[1] - b[1] || prep(a[0]).label.length - prep(b[0]).label.length || a[2] - b[2]);
  return hits.slice(0, limit).map(h => h[0]);
}
