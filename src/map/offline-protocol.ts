/* City Map Studio — Carte GPU hors ligne (#203) : lecture des tuiles d'une archive PMTiles gardée dans IndexedDB, pour le protocole « cmsmap:// » de MapLibre
 * (src/map/offline-source.ts). Morceau chargé à la demande : seul le moteur GPU avec une carte hors ligne activée en a besoin. */
import {PmReader} from '../core/offline/pmtiles.js';
import {getBlob} from '../storage/offline-maps.js';

const readers = new Map<string, Promise<PmReader | null>>();
/** Lecteur de l'archive d'une carte (ouvert une fois) ; null si elle est introuvable ou illisible */
export function readerOf(id: string): Promise<PmReader | null> {
  let r = readers.get(id);
  if (!r) { r = getBlob(id, 'tiles').then(b => b ? PmReader.open(b) : null).catch(() => null); readers.set(id, r); }
  return r;
}
export const forgetReader = (id: string): void => { readers.delete(id); };
/** Tuile d'une adresse « cmsmap://<carte>/<z>/<x>/<y> » ; hors de l'archive : tuile vide */
export async function readTile(url: string): Promise<{data: ArrayBuffer}> {
  const m = /^cmsmap:\/\/([^/]+)\/(\d+)\/(\d+)\/(\d+)/.exec(url), empty = {data: new ArrayBuffer(0)};
  if (!m) return empty;
  try { const t = await (await readerOf(m[1]!))?.getTile(+m[2]!, +m[3]!, +m[4]!); return t ? {data: t.buffer.slice(t.byteOffset, t.byteOffset + t.byteLength) as ArrayBuffer} : empty; } catch { return empty; }
}
