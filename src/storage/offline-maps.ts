/* City Map Studio — « Mes cartes hors ligne » (#203) : cartes gardées sur l'appareil, dans la base IndexedDB commune (src/storage/db.ts).
 *   maps      : une description par carte {id, name, savedAt, bbox, objects?, tiles?}, clé = identifiant
 *   mapblobs  : les fichiers, clé « <id>:objects » (GeoJSON ou fichier OSM d'origine, relu par le moteur Fichier) ou « <id>:tiles » (archive PMTiles)
 * Les fichiers sont écrits avant leur description : une écriture interrompue laisse des fichiers orphelins (retirés par `sweep`), jamais une description sans fichier.
 * Sans IndexedDB (navigation privée stricte, stockage bloqué), les cartes ne sont gardées que pendant la visite. */
import type {PlaceRef} from '../core/offline/places.js';
import {dbDelete, dbGet, dbGetAll, dbKeys, dbPut} from './db.js';

export type MapKind = 'objects' | 'tiles';
export interface ObjectsInfo { bytes: number; count: number; format: 'geojson' | 'osm' | 'json'; origin: 'app' | 'import'; file: string }
export interface TilesInfo { bytes: number; count: number; zmin: number; zmax: number }
export interface MapRecord { id: string; name: string; savedAt: string; bbox: [number, number, number, number]; source: string; hash?: string; objects?: ObjectsInfo; tiles?: TilesInfo; places?: PlaceRef[] }

const mem = {maps: new Map<string, MapRecord>(), blobs: new Map<string, Blob>()};
const bkey = (id: string, k: MapKind) => `${id}:${k}`;
/** true tant que les écritures de cette visite ont toutes réussi dans IndexedDB */
let persistent = true; let warned = false;
export const isPersistent = () => persistent;
/** Nouvel identifiant de carte */
export const newMapId = () => 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

const valid = (r: unknown): r is MapRecord => !!r && typeof r === 'object' && typeof (r as MapRecord).id === 'string' && typeof (r as MapRecord).name === 'string'
  && Array.isArray((r as MapRecord).bbox) && (r as MapRecord).bbox.length === 4 && ((r as MapRecord).objects || (r as MapRecord).tiles) != null;

/** Cartes gardées, la plus récente d'abord (celles de la visite comprises) */
export async function listMaps(): Promise<MapRecord[]> {
  let stored: unknown[] = []; try { stored = await dbGetAll<unknown>('maps'); } catch { persistent = false; }
  const all = new Map<string, MapRecord>(); for (const r of stored) if (valid(r)) all.set(r.id, r);
  for (const r of mem.maps.values()) all.set(r.id, r);
  return [...all.values()].sort((a, b) => b.savedAt.localeCompare(a.savedAt));
}
export async function getMap(id: string): Promise<MapRecord | undefined> {
  let r: unknown; try { r = await dbGet<unknown>('maps', id); } catch { /* sans IndexedDB */ }
  return valid(r) ? r : mem.maps.get(id);
}
export async function getBlob(id: string, kind: MapKind): Promise<Blob | undefined> {
  let b: unknown; try { b = await dbGet<unknown>('mapblobs', bkey(id, kind)); } catch { /* sans IndexedDB */ }
  return b instanceof Blob ? b : mem.blobs.get(bkey(id, kind));
}
/** Enregistre (ou complète) une carte : `blobs` ajoute ou remplace ses fichiers. Renvoie false si le stockage a refusé (la carte reste alors en mémoire) */
export async function putMap(rec: MapRecord, blobs: Partial<Record<MapKind, Blob>>): Promise<boolean> {
  let ok = true;
  for (const k of ['objects', 'tiles'] as MapKind[]) {
    const b = blobs[k]; if (!b) continue;
    try { await dbPut('mapblobs', bkey(rec.id, k), b); mem.blobs.delete(bkey(rec.id, k)); } catch { ok = false; mem.blobs.set(bkey(rec.id, k), b); }
  }
  try { await dbPut('maps', rec.id, rec); mem.maps.delete(rec.id); } catch { ok = false; mem.maps.set(rec.id, rec); }
  if (!ok) persistent = false;
  if (ok && !warned) { warned = true; try { void navigator.storage?.persist?.(); } catch { /* sans API de stockage */ } }   // stockage persistant demandé une fois
  return ok;
}
export const renameMap = async (id: string, name: string) => { const r = await getMap(id); if (r) await putMap({...r, name: name.trim().slice(0, 120) || r.name}, {}); };
/** Retire une carte ou l'un de ses deux fichiers ; une carte sans fichier disparaît */
export async function removeMap(id: string, kind?: MapKind): Promise<void> {
  const r = await getMap(id); if (!r) return;
  const kinds: MapKind[] = kind ? [kind] : ['objects', 'tiles'];
  for (const k of kinds) { mem.blobs.delete(bkey(id, k)); try { await dbDelete('mapblobs', bkey(id, k)); } catch { /* sans IndexedDB */ } }
  const left = {...r}; for (const k of kinds) delete left[k];
  if (left.objects || left.tiles) { await putMap(left, {}); return; }
  mem.maps.delete(id); try { await dbDelete('maps', id); } catch { /* sans IndexedDB */ }
}
/** Retire les fichiers dont la carte n'existe plus (écriture interrompue) */
export async function sweep(): Promise<number> {
  let n = 0;
  try { const ids = new Set((await listMaps()).map(r => r.id)); for (const k of await dbKeys('mapblobs')) if (!ids.has(k.split(':')[0]!)) { await dbDelete('mapblobs', k); n++; } } catch { /* sans IndexedDB */ }
  return n;
}
/** Espace utilisé et disponible dans le navigateur (octets), si le navigateur le sait */
export async function usage(): Promise<{used: number; quota: number} | null> {
  try { const e = await navigator.storage?.estimate?.(); return e && Number.isFinite(e.usage) && e.quota ? {used: e.usage!, quota: e.quota} : null; } catch { return null; }
}
/** Une écriture refusée (espace plein) : le message d'avertissement n'est dit qu'une fois par visite */
export const quotaMessage = () => 'Stockage du navigateur plein ou indisponible : la carte n’est gardée que pendant cette visite. Libérez de l’espace ou supprimez une carte.';
