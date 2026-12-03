/* City Map Studio — Recettes de style (Horizon 5, lot 2, #167 ; décision D12). Fonctions pures, sans DOM ni état global (tests/node/recipe.test.ts).
 * Une recette est un sous-ensemble de ce qu'une Série partage (`{kind, style, output, mix}`, src/core/doc/series.ts) : le `style` entier (gabarit, thème,
 * couleurs, marges, effets, papier, plis, ornements, repère, itinéraire, ciel, typographie et plaques, positions libres de texte comprises), le type
 * d'affiche (`kind`) et la sortie (`output`, donc le format). Hors recette, par construction : lieux, textes, code QR, onde sonore, image.
 * La frontière est portée par le schéma lui-même (RecipeSchema ne nomme que ces trois parties) : un champ ajouté plus tard à `places`, `texts`,
 * `qr`, `wave` ou `illustration` ne peut pas y entrer sans qu'on le veuille.
 * Lien `#s=` : seuls les champs qui diffèrent des valeurs par défaut du schéma sont codés (puis compressés par src/features/recipes.ts). */
import * as v from 'valibot';
import {parseLenient} from './lenient.js';
import {defaultDoc, normDoc, PosterDocSchema, type PosterDoc} from './schema.js';

/** Format du fichier `.cms-style.json` */
export const RECIPE_FORMAT = 'city-map-studio/style';
export const RECIPE_VERSION = 1;
/** Recettes gardées dans « Mes recettes » (IndexedDB) */
export const RECIPE_MAX = 30;
/** Extension du fichier d'une recette */
export const RECIPE_EXT = '.cms-style.json';

const E = PosterDocSchema.entries;
export const RecipeSchema = v.object({kind: E.kind, style: E.style, output: E.output});
export type Recipe = {kind: PosterDoc['kind']; style: PosterDoc['style']; output: PosterDoc['output']};
/** Les seules parties d'une affiche qu'une recette garde */
export const RECIPE_PARTS = ['kind', 'style', 'output'] as const;

const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
/** Recette lue d'une source extérieure (lien, fichier, enregistrement) : chaque champ invalide reprend sa valeur par défaut ; ce qui n'est pas du style est ignoré */
export const parseRecipe = (input: unknown): Recipe => parseLenient(RecipeSchema, input && typeof input === 'object' ? input : {}) as Recipe;
/** Recette de l'affiche : copie de son style, de son type et de sa sortie */
export const recipeOf = (d: Pick<PosterDoc, 'kind' | 'style' | 'output'>): Recipe => clone({kind: d.kind, style: d.style, output: d.output});
/** Affiche avec la recette appliquée : lieux, textes, code QR, onde et illustration restent ceux de `d` ; le résultat est validé */
export const applyRecipe = (d: PosterDoc, r: Recipe): PosterDoc => normDoc(clone({...d, kind: r.kind, style: r.style, output: r.output}));
/** Valeurs par défaut du schéma, celles qu'un champ absent d'un lien reprend (le gabarit d'une affiche neuve, « classic », est un choix d'application : defaultDoc) */
const SCHEMA_DEFAULTS: Recipe = parseRecipe({});
/** Recette d'une affiche neuve (vignette « de départ », comparaison) */
export const startingRecipe = (): Recipe => recipeOf(defaultDoc());

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
/** Part de `a` qui diffère de `base` (récursif sur les objets ; tableaux et valeurs simples comparés en entier) ; `undefined` si rien ne diffère */
function diff(a: unknown, base: unknown): unknown {
  if (!isObj(a) || !isObj(base)) return JSON.stringify(a) === JSON.stringify(base) ? undefined : a;
  const out: Record<string, unknown> = {};
  for (const k of Object.keys(a)) { const d = diff(a[k], base[k]); if (d !== undefined) out[k] = d; }
  return Object.keys(out).length ? out : undefined;
}
/** Recette réduite à ce qui diffère des valeurs par défaut du schéma : la matière du lien `#s=` (une recette typique : 150 à 400 caractères compressés) */
export const recipeDiff = (r: Recipe): Record<string, unknown> => (diff(r, SCHEMA_DEFAULTS) as Record<string, unknown> | undefined) ?? {};

/** Enveloppe du fichier `.cms-style.json` */
export const recipeFile = (name: string, r: Recipe) => ({format: RECIPE_FORMAT, version: RECIPE_VERSION, name: name.trim().slice(0, 80) || 'Ma recette', style: clone(r.style), kind: r.kind, output: clone(r.output)});
/** Fichier lu : nom et recette ; `null` si ce n'est pas une recette. Lecture indulgente comme un lien : champs inconnus ignorés, champs invalides par défaut. */
export function parseRecipeFile(o: unknown): {name: string; recipe: Recipe} | null {
  if (!isObj(o) || o.format !== RECIPE_FORMAT || !isObj(o.style)) return null;
  const name = typeof o.name === 'string' ? o.name.trim().slice(0, 80) : '';
  return {name: name || 'Ma recette', recipe: parseRecipe({kind: o.kind, style: o.style, output: o.output})};
}
/** Nom proposé pour une recette : celui du gabarit et du thème, à défaut « Ma recette » */
export const recipeDefaultName = (layoutName: string, themeName: string): string => [layoutName, themeName].filter(Boolean).join(' · ') || 'Ma recette';
