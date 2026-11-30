/* City Map Studio — Série ouverte (#127) : « Les villes de notre vie ».
 * Ouvrir une Série fait de l'une de ses affiches le document en cours (posterOf) : les quatre étapes la règlent comme n'importe quelle
 * affiche. Chaque modification est répartie par splitPoster : le style, le type et la sortie vont à toute la Série (bandeau « Ce réglage
 * change les N affiches »), le lieu et les textes à cette affiche seule. Annuler / rétablir suivent l'historique du document ouvert (remis à
 * zéro à chaque changement d'affiche), rangé dans le magasin « history » sous « series:<id> » ; la Série s'enregistre à chaque geste
 * (src/storage/series.ts) ; l'affiche courante de l'utilisateur est mise de côté, puis reprise à la sortie (src/storage/documents.ts). */
import {effect, signal} from '@preact/signals-core';
import {emit} from '../core/events.js';
import {toast} from '../core/dom.js';
import {replaceState, revision, snapshotDoc} from '../core/doc/store.js';
import {addItem, applyQrToAll, createSeries, moveItem, orderedItems, parseSeries, posterOf, removeItem, renameSeries, seriesFile, splitPoster, makeId, type Series} from '../core/doc/series.js';
import {currentPoster, seriesHistory, setSeriesSlot, swapHistory} from '../storage/documents.js';
import {deleteSeries, flushSeries, getSeries, listSeries, loadSeries, putSeries, putSeriesLater, type SeriesRecord} from '../storage/series.js';

/** Série ouverte et affiche ouverte ; null : aucune Série ouverte */
export const active = signal<{id: string; itemId: string} | null>(null);
/** La Série ouverte, à jour de chaque geste */
export const seriesNow = signal<Series | null>(null);
/** Séries enregistrées (liste de l'interface) */
export const seriesList = signal<SeriesRecord[]>([]);
/** Bandeau : dernier réglage de style qui a changé toute la Série */
export const notice = signal('');
let noticeT = 0, syncing = false;
const refresh = () => { seriesList.value = listSeries(); };
/** Lit les Séries enregistrées (démarrage) */
export async function initSeries(): Promise<void> { await loadSeries(); refresh(); }

const say = (t: string) => { notice.value = t; clearTimeout(noticeT); noticeT = setTimeout(() => { notice.value = ''; }, 6000) as unknown as number; };
/** Suspend la synchronisation vers la Série le temps de `fn` (le document en cours change sans que la Série le suive) */
export async function withoutSync<T>(fn: () => Promise<T>): Promise<T> { const was = syncing; syncing = true; try { return await fn(); } finally { syncing = was; } }

// ---------- Du document à la Série ----------
// Chaque révision du document ouvert se répartit entre le style commun et l'affiche.
effect(() => {
  revision.value;
  const a = active.peek(), s = seriesNow.peek(); if (!a || !s || syncing) return;
  const r = splitPoster(s, a.itemId, snapshotDoc());
  if (r.series === s) return;
  seriesNow.value = r.series; putSeriesLater(r.series); refresh();
  if (r.sharedChanged && r.series.items.length > 1) say(`Ce réglage change les ${r.series.items.length} affiches de la Série`);
});

/** Remplace le document en cours par l'affiche de la Série et resynchronise l'interface, l'aperçu et la vue */
function show(s: Series, itemId: string): void {
  syncing = true;
  try { replaceState(posterOf(s, itemId)); } finally { syncing = false; }
  emit('history:applied', {viewChanged: true}); emit('history:changed');
}
/** Ouvre la Série `s` à l'affiche `itemId` (la première par défaut) */
export async function openSeries(s: Series, itemId = orderedItems(s)[0].id): Promise<void> {
  flushSeries();
  const first = !active.peek();
  if (first || active.peek()!.id !== s.id) setSeriesSlot(s.id);
  seriesNow.value = s; active.value = {id: s.id, itemId};
  const h = await seriesHistory(s.id);
  show(s, itemId); swapHistory(h);   // l'historique rangé ne sert que s'il correspond à l'affiche relue
  refresh();
}
/** Ouvre une affiche de la Série dans les quatre étapes */
export function openItem(itemId: string): void {
  const a = active.peek(), s = seriesNow.peek(); if (!a || !s || a.itemId === itemId) return;
  flushSeries(); active.value = {...a, itemId};
  show(s, itemId); swapHistory(null);
}
/** Quitte la Série : l'affiche courante de l'utilisateur est reprise telle qu'il l'avait laissée */
export async function leaveSeries(): Promise<void> {
  flushSeries();
  const back = await currentPoster();
  setSeriesSlot(''); active.value = null; seriesNow.value = null; notice.value = '';
  syncing = true; try { if (back) { replaceState(back.doc); swapHistory(back.history); } } finally { syncing = false; }
  emit('history:applied', {viewChanged: true}); emit('history:changed'); refresh();
}

// ---------- Opérations sur la Série ----------
const fail = (e: unknown) => toast(String((e as Error).message || e), true);
/** « Créer une Série à partir de cette affiche » : son style devient le style commun */
export async function createFromCurrent(name: string): Promise<void> {
  try {
    const s = createSeries(snapshotDoc(), name || 'Ma série');
    await putSeries(s); await openSeries(s); toast(`Série « ${s.name} » créée : ajoutez des lieux`);
  } catch (e) { fail(e); }
}
function change(s: Series): void { seriesNow.value = s; putSeriesLater(s); refresh(); }
/** « Ajouter un lieu » : une affiche copiée de l'affiche ouverte, ouverte pour recevoir son lieu, son titre et sa date ; renvoie son identifiant */
export function addPlace(): string | null {
  const a = active.peek(), s = seriesNow.peek(); if (!a || !s) return null;
  try { const r = addItem(s, a.itemId); change(r.series); openItem(r.id); return r.id; } catch (e) { fail(e); return null; }
}
/** « Enregistrer la Série » : écrit tout de suite la Série ouverte (elle s'enregistre aussi à chaque geste) et le confirme */
export async function saveSeriesNow(): Promise<void> {
  const s = seriesNow.peek(); if (!s) return;
  try { await putSeries(s); refresh(); toast(`Série « ${s.name} » enregistrée dans ce navigateur`); } catch (e) { fail(e); }
}
/** Retire l'affiche ; si elle est ouverte, la précédente (ou la suivante) l'est à sa place */
export function removePlace(itemId: string): void {
  const a = active.peek(), s = seriesNow.peek(); if (!a || !s) return;
  const order = orderedItems(s).map(i => i.id), at = order.indexOf(itemId), next = removeItem(s, itemId); if (next === s) return;
  change(next);
  if (a.itemId === itemId) { const to = order[at > 0 ? at - 1 : 1]; active.value = {...a, itemId: to}; show(next, to); swapHistory(null); }
}
export function movePlace(itemId: string, delta: number): void { const s = seriesNow.peek(); if (s) change(moveItem(s, itemId, delta)); }
/** « Appliquer à toute la Série » (#141, Q8) : le code QR de l'affiche ouverte devient celui de toutes les affiches de la Série */
export function applyQrToSeries(): void {
  const a = active.peek(), s = seriesNow.peek(); if (!a || !s) return;
  change(applyQrToAll(s, a.itemId)); say(`Code QR appliqué aux ${s.items.length} affiches de la Série`);
}
export function renameCurrent(name: string): void { const s = seriesNow.peek(); if (s) change(renameSeries(s, name)); }
/** Supprime une Série enregistrée (la quitte d'abord si elle est ouverte) */
export async function removeSeries(id: string): Promise<void> {
  try { if (active.peek()?.id === id) await leaveSeries(); await deleteSeries(id); refresh(); toast('Série supprimée'); } catch (e) { fail(e); }
}

// ---------- Fichier de configuration ----------
/** Télécharge le fichier de configuration de la Série */
export function exportConfig(s: Series): void {
  const blob = new Blob([JSON.stringify(seriesFile(s), null, 1)], {type: 'application/json'});
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `serie-${s.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'serie'}.json`;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
/** Importe un fichier de configuration (relu par le schéma) ; une Série de même identifiant reçoit un nouvel identifiant */
export async function importConfig(file: File): Promise<void> {
  try {
    if (file.size > 1024 * 1024) throw new Error('Fichier trop volumineux pour une Série (1 Mo au plus)');
    const s = parseSeries(JSON.parse(await file.text())), own = getSeries(s.id) ? {...s, id: makeId()} : s;
    await putSeries(own); refresh(); toast(`Série « ${own.name} » importée · ${own.items.length} affiche${own.items.length > 1 ? 's' : ''}`);
  } catch (e) { fail(e instanceof SyntaxError ? new Error('Fichier illisible : ce n\'est pas une Série') : e); }
}
export {getSeries};
