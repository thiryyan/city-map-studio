/* City Map Studio — « Mes recettes » (#167) : magasin « recipes » de la base city-map-studio (DB_VERSION = 5), un enregistrement par recette de style
 * {id, name, updatedAt, thumb, recipe}. Lecture à l'ouverture du panneau, miroir synchrone pour l'interface. Sans IndexedDB, les recettes restent en
 * mémoire le temps de la visite. 30 recettes au plus. Un ajout au stockage, pas une migration du document. */
import {parseRecipe, RECIPE_MAX, type Recipe} from '../core/doc/recipe.js';
import {dbDelete, dbGetAll, dbPut} from './db.js';

export interface RecipeRecord { id: string; name: string; updatedAt: string; thumb: string; recipe: Recipe }
const records = new Map<string, RecipeRecord>();
const THUMB_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/, THUMB_MAX = 60 * 1024, ID = /^[a-z0-9]{6,24}$/;

/** Enregistrement relu : champs vérifiés, recette validée par parseRecipe ; `null` si inexploitable */
export function normRecord(r: unknown): RecipeRecord | null {
  if (!r || typeof r !== 'object' || Array.isArray(r)) return null;
  const o = r as Record<string, unknown>;
  if (typeof o.id !== 'string' || !ID.test(o.id) || !o.recipe || typeof o.recipe !== 'object') return null;
  const t = typeof o.updatedAt === 'string' ? Date.parse(o.updatedAt) : NaN;
  return {id: o.id, name: (typeof o.name === 'string' ? o.name.trim().slice(0, 80) : '') || 'Ma recette', updatedAt: Number.isFinite(t) ? new Date(t).toISOString() : new Date(0).toISOString(),
    thumb: typeof o.thumb === 'string' && o.thumb.length <= THUMB_MAX && THUMB_RE.test(o.thumb) ? o.thumb : '', recipe: parseRecipe(o.recipe)};
}
/** Recettes relues (celles qui ne sont pas valides sont ignorées) */
export async function loadRecipes(): Promise<void> {
  try { for (const r of await dbGetAll<unknown>('recipes')) { const n = normRecord(r); if (n) records.set(n.id, n); } } catch { /* sans IndexedDB */ }
}
/** Recettes, la plus récente en tête */
export const listRecipes = (): RecipeRecord[] => [...records.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
export const recipeCount = (): number => records.size;
/** Nom libre : « Mon style », puis « Mon style (2) »… (deux recettes ne portent jamais le même nom) */
export function freeName(name: string): string {
  const base = name.trim().slice(0, 74) || 'Ma recette', taken = new Set([...records.values()].map(r => r.name.toLowerCase()));
  if (!taken.has(base.toLowerCase())) return base;
  for (let i = 2; i < 1000; i++) if (!taken.has(`${base} (${i})`.toLowerCase())) return `${base} (${i})`;
  return base;
}
/** Ajoute une recette ; lève une erreur au-delà de 30 ou si le stockage refuse (la recette reste alors en mémoire) */
export async function putRecipe(rec: RecipeRecord): Promise<void> {
  if (!records.has(rec.id) && records.size >= RECIPE_MAX) throw new Error(`${RECIPE_MAX} recettes au plus : supprimez-en une d'abord`);
  records.set(rec.id, rec);
  await dbPut('recipes', rec.id, rec);
}
export async function deleteRecipe(id: string): Promise<void> {
  const prev = records.get(id); records.delete(id);
  try { await dbDelete('recipes', id); } catch (e) { if (prev) records.set(id, prev); throw e; }
}
