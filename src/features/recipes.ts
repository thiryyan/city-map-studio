/* City Map Studio — Recettes de style (Horizon 5, lot 2, #167) : enregistrer l'allure de l'affiche, la réappliquer, la partager par lien `#s=` ou par fichier
 * `.cms-style.json`. Module chargé à la demande (section « Mes recettes » de l'étape L'allure, lien `#s=`, fichier déposé) : le démarrage ne le contient pas.
 * Règles pures et frontière style / données personnelles : src/core/doc/recipe.ts. Appliquer une recette est une seule étape d'historique (applyConfig) ;
 * comme elle peut changer le format, « Comparer » (maintenir) montre l'affiche avant et après ; Annuler la retire. */
import {signal} from '@preact/signals-core';
import {toast} from '../core/dom.js';
import {LAYOUTS, THEMES} from '../content/config.js';
import {lendDoc, snapshotDoc} from '../core/doc/store.js';
import {doc, SHARE_MAX_BYTES, SHARE_MAX_CHARS, ui} from '../core/doc/state.js';
import {applyRecipe, parseRecipe, parseRecipeFile, recipeDefaultName, recipeDiff, recipeFile, recipeOf, RECIPE_EXT, RECIPE_MAX, type Recipe} from '../core/doc/recipe.js';
import {defaultDoc} from '../core/doc/schema.js';
import {makeId} from '../core/doc/series.js';
import {slug} from '../core/text.js';
import {drawPoster} from '../render/poster.js';
import {thumbMap} from '../view/thumbnails.js';
import {applyConfig, b64u, pipeBytes} from './share.js';
import {cmpSnap, noteChange} from './compare.js';
import {downloadJson} from './saves.js';
import {deleteRecipe, freeName, listRecipes, loadRecipes, putRecipe, type RecipeRecord} from '../storage/recipes.js';

/** Recettes enregistrées (miroir pour l'interface), la plus récente en tête */
export const recipes = signal<RecipeRecord[]>([]);
const refresh = () => { recipes.value = listRecipes(); };
let loaded = false;
export async function initRecipes(): Promise<void> { if (!loaded) { loaded = true; await loadRecipes(); } refresh(); }

/** Vignette : l'affiche de Blois par défaut (textes et lieu d'une affiche neuve) rendue avec le style de la recette, carte schématique, JPEG ~140 px.
 *  Le document est prêté le temps du rendu (lendDoc : aucune révision, aucun historique) ; le rendu est synchrone. */
export function recipeThumb(r: Recipe): string {
  const base = defaultDoc(), next = applyRecipe(base, r), land = next.output.orientation === 'landscape', cv = document.createElement('canvas');
  cv.width = land ? 198 : 140; cv.height = land ? 140 : 198;
  const ctx = cv.getContext('2d')!, restore = lendDoc(next);
  ui.thumb = true;
  try { drawPoster(ctx, cv.width, cv.height, 'all', thumbMap); drawPoster(ctx, cv.width, cv.height, 'over'); } finally { ui.thumb = false; restore(); }
  return cv.toDataURL('image/jpeg', 0.8);
}
const layoutName = (r: Recipe) => LAYOUTS.find(l => l[0] === r.style.layout)?.[1] ?? '';
const themeName = (r: Recipe) => THEMES[r.style.theme]?.name ?? '';
/** Nom proposé pour la recette de l'affiche en cours */
export const suggestedName = (): string => { const r = recipeOf(doc); return recipeDefaultName(layoutName(r), themeName(r)); };

/** « Enregistrer cette allure » : la recette de l'affiche en cours rejoint Mes recettes ; renvoie vrai si enregistrée */
export async function saveRecipe(name: string): Promise<boolean> {
  await initRecipes();
  const r = recipeOf(doc), rec: RecipeRecord = {id: makeId(), name: freeName(name || suggestedName()), updatedAt: new Date().toISOString(), thumb: '', recipe: r};
  try { rec.thumb = recipeThumb(r); } catch (e) { console.warn('Vignette de recette indisponible :', e); }
  try { await putRecipe(rec); } catch (e) { toast((e as Error).message.includes('au plus') ? (e as Error).message : 'Enregistrement impossible : espace du navigateur plein ou indisponible', true); refresh(); return false; }
  refresh(); toast(`Recette « ${rec.name} » enregistrée`); return true;
}
export async function removeRecipe(id: string): Promise<void> {
  const rec = recipes.value.find(r => r.id === id);
  try { await deleteRecipe(id); } catch (e) { toast((e as Error).message, true); return; }
  refresh(); if (rec) toast(`Recette « ${rec.name} » supprimée`);
}
/** Applique une recette : une étape d'historique annulable ; « Comparer » (maintenir) montre l'avant. Le lieu, les textes, le code QR, l'onde et l'image ne bougent pas. */
export function applyRecipeNow(r: Recipe, name: string): void {
  const before = cmpSnap(), kindBefore = doc.kind;
  applyConfig(applyRecipe(snapshotDoc(), r), `Recette « ${name} » appliquée · maintenez « Comparer » pour voir l'avant, « Annuler » pour la retirer`);
  noteChange(before, `la recette « ${name} »`);
  if (r.kind !== kindBefore && r.kind !== 'map' && !doc.illustration.img) toast('Cette recette est une affiche illustrée : importez une illustration pour la compléter');
}

// ---------- Lien #s= ----------
/** Lien `#s=` d'une recette : seuls les champs qui diffèrent des valeurs par défaut, compressés (deflate-raw, base64url) ; rien n'est envoyé nulle part */
export async function encodeRecipeLink(r: Recipe): Promise<string> {
  const raw = new TextEncoder().encode(JSON.stringify(recipeDiff(r)));
  const data = window.CompressionStream ? 'z' + b64u.enc(await pipeBytes(raw, new CompressionStream('deflate-raw'))) : 'j' + b64u.enc(raw);
  return location.href.split('#')[0] + '#s=' + data;
}
export async function decodeRecipeLink(t: string): Promise<Recipe> {
  if (t.length > SHARE_MAX_CHARS) throw new Error('lien trop long');
  const bytes = b64u.dec(t.slice(1)), raw = t[0] === 'z' ? await pipeBytes(bytes, new DecompressionStream('deflate-raw'), SHARE_MAX_BYTES) : bytes;
  if (raw.length > SHARE_MAX_BYTES) throw new Error('contenu trop volumineux');
  const o = JSON.parse(new TextDecoder().decode(raw));
  if (!o || typeof o !== 'object' || Array.isArray(o)) throw new Error('contenu invalide');
  return parseRecipe(o);
}
export async function copyRecipeLink(rec: RecipeRecord): Promise<void> {
  try {
    const url = await encodeRecipeLink(rec.recipe); let ok = false;
    try { await navigator.clipboard.writeText(url); ok = true; } catch { /* presse-papiers refusé */ }
    toast(ok ? `Lien de la recette « ${rec.name} » copié (${url.split('#s=')[1].length} caractères)` : 'Copie refusée par le navigateur : utilisez le fichier de la recette', !ok);
  } catch (e) { toast('Lien impossible : ' + (e as Error).message, true); }
}
/** Lien `#s=` ouvert : la recette est appliquée (étape annulable) et proposée à l'enregistrement */
export async function openRecipeLink(t: string): Promise<void> {
  try { applyRecipeNow(await decodeRecipeLink(t), 'reçue par lien'); }
  catch (e) { toast('Lien de recette illisible : ' + (e as Error).message, true); }
}

// ---------- Fichier .cms-style.json ----------
export function downloadRecipe(rec: RecipeRecord): void {
  downloadJson(recipeFile(rec.name, rec.recipe), `${slug(rec.name) || 'recette'}${RECIPE_EXT}`);
  toast(`Recette « ${rec.name} » téléchargée`);
}
const RECIPE_FILE_MAX = 256 * 1024;
/** Fichier de recette : relu comme un lien (indulgent), appliqué et enregistré ; renvoie faux si ce n'est pas une recette */
export async function importRecipeFile(file: File, parsed?: unknown): Promise<boolean> {
  try {
    if (file.size > RECIPE_FILE_MAX) throw new Error('fichier trop volumineux');
    const o = parsed ?? JSON.parse(await file.text()), f = parseRecipeFile(o);
    if (!f) return false;
    await initRecipes();
    if (recipes.value.length < RECIPE_MAX) { const rec: RecipeRecord = {id: makeId(), name: freeName(f.name), updatedAt: new Date().toISOString(), thumb: '', recipe: f.recipe};
      try { rec.thumb = recipeThumb(f.recipe); } catch { /* sans vignette */ }
      try { await putRecipe(rec); refresh(); } catch { /* recette appliquée, non enregistrée */ } }
    applyRecipeNow(f.recipe, f.name); return true;
  } catch (e) { toast('Recette illisible : ' + (e as Error).message, true); return true; }
}
