/* City Map Studio — Données de l'appareil (#206) : tout ce que l'application garde dans le navigateur (IndexedDB « city-map-studio » et préférences « cms: »
 * de localStorage), par catégorie : taille, export, import, effacement ; sauvegarde complète en un fichier (format : src/core/device-data/backup.ts).
 * Morceau chargé à la demande depuis les Préférences. Après un import ou un effacement, la page est rechargée par l'appelant : les copies en mémoire
 * (affiche ouverte, Séries, recettes) sont relues depuis la base. */
import {dbClear, dbDelete, dbGet, dbKeys, dbPut, type StoreName} from './db.js';
import {backupName, CATS, catOf, openBackup, packBackup, STORE_NAMES, type CatId, type Entry, type Opened} from '../core/device-data/backup.js';

const cats = (ids?: CatId[]) => new Set<CatId>(ids ?? CATS.map(c => c.id));
const STORES_OF: Record<Exclude<CatId, 'prefs'>, StoreName[]> = {posters: ['documents', 'history'], series: ['series', 'history'], recipes: ['recipes'], images: ['images'], maps: ['maps', 'mapblobs']};

/** Préférences de l'appareil : toutes les clés « cms: » de localStorage */
export function readPrefs(): Record<string, string> {
  const out: Record<string, string> = {};
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (k.startsWith('cms:')) out[k] = localStorage.getItem(k) ?? ''; } } catch { /* sans localStorage */ }
  return out;
}
/** Effectif et octets de chaque catégorie (les octets sont une estimation : texte JSON des enregistrements, taille des fichiers binaires) */
export async function measure(): Promise<Record<CatId, {count: number; bytes: number}>> {
  const out = Object.fromEntries(CATS.map(c => [c.id, {count: 0, bytes: 0}])) as Record<CatId, {count: number; bytes: number}>;
  for (const store of STORE_NAMES) {
    let keys: string[] = []; try { keys = await dbKeys(store); } catch { continue; }
    for (const key of keys) {
      let v: unknown; try { v = await dbGet<unknown>(store, key); } catch { continue; }
      const c = out[catOf(store, key)]; c.bytes += sizeOf(v, store);
      if (store !== 'history' && store !== 'mapblobs') c.count++;
    }
  }
  const p = readPrefs(); out.prefs = {count: Object.keys(p).length, bytes: Object.entries(p).reduce((n, [k, v]) => n + k.length + v.length, 0)};
  return out;
}
function sizeOf(v: unknown, store: StoreName): number {
  if (v instanceof Blob) return v.size;
  if (store === 'images' && v && typeof v === 'object' && (v as {blob?: unknown}).blob instanceof Blob) return (v as {blob: Blob}).blob.size;
  try { return JSON.stringify(v)?.length ?? 0; } catch { return 0; }
}
/** Enregistrements des catégories demandées */
async function collect(ids: Set<CatId>): Promise<Entry[]> {
  const out: Entry[] = [];
  for (const store of STORE_NAMES) {
    let keys: string[] = []; try { keys = await dbKeys(store); } catch { continue; }
    for (const key of keys) if (ids.has(catOf(store, key))) { try { out.push({store, key, value: await dbGet<unknown>(store, key)}); } catch { /* enregistrement illisible : ignoré */ } }
  }
  return out;
}
/** Fichier de sauvegarde des catégories demandées (toutes par défaut) */
export async function exportBackup(app: string, ids?: CatId[]): Promise<{blob: Blob; name: string}> {
  const want = cats(ids);
  return {blob: packBackup(await collect(want), want.has('prefs') ? readPrefs() : {}, app), name: backupName(new Date(), ids && ids.length === 1 ? ids[0] : undefined)};
}
export const readBackup = (f: Blob): Promise<Opened> => openBackup(f);
/** Écrit les catégories demandées d'une sauvegarde ouverte : les éléments de même identifiant sont remplacés, rien d'autre n'est supprimé. Renvoie le nombre d'éléments écrits. */
export async function restoreBackup(o: Opened, ids?: CatId[]): Promise<number> {
  const want = cats(ids); let n = 0;
  for (const e of o.entries) if (want.has(catOf(e.store, e.key))) { await dbPut(e.store, e.key, e.value); n++; }
  if (want.has('prefs')) for (const [k, v] of Object.entries(o.prefs)) { try { localStorage.setItem(k, v); n++; } catch { /* stockage plein */ } }
  return n;
}
/** Efface les catégories demandées (toutes : remise à zéro des données ; la copie hors ligne de l'application n'est pas touchée) */
export async function clearData(ids?: CatId[]): Promise<void> {
  const want = cats(ids);
  for (const id of want) {
    if (id === 'prefs') continue;
    for (const store of STORES_OF[id]) {
      if (store !== 'history') { await dbClear(store); continue; }
      for (const k of await dbKeys('history')) if (catOf('history', k) === id) await dbDelete('history', k);
    }
  }
  if (want.has('posters')) { try { localStorage.removeItem('cms:currentId'); } catch { /* sans localStorage */ } }
  if (want.has('maps')) { try { localStorage.removeItem('cms:offlinePack'); localStorage.removeItem('cms:lastMap'); } catch { /* sans localStorage */ } }
  if (want.has('prefs')) { try { for (const k of Object.keys(readPrefs())) if (k !== 'cms:currentId' || want.has('posters')) localStorage.removeItem(k); } catch { /* sans localStorage */ } }
}
