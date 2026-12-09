/* City Map Studio — Cartes hors ligne (#203) : extraction des objets d'une zone depuis la carte GPU (tuiles chargées, hors écran) vers un fichier GeoJSON.
 * La zone est lue par fenêtres de 1 536 px au zoom 14 (une carte hors écran à la fois : file `mlQuery`), puis réunie sans doublons. */
import {ATTRIBUTION_TEXT, collector, LICENSE_TEXT, NOTE_TEXT, OMT_LAYERS, SOURCE_TEXT, type RawFeature} from '../core/offline/omt-geojson.js';
import {bboxKm, type Bbox} from '../core/offline/tiles.js';
import {MAX_WIN, WINDOW_ZOOM, windows} from '../core/offline/windows.js';
import {mlQuery} from './engines.js';
import {packActive, activePack} from './offline-source.js';

export class ExtractError extends Error { constructor(message: string, readonly code: 'cancelled' | 'size' | 'empty' | 'gpu') { super(message); } }
const Z = WINDOW_ZOOM, MAX_WINDOWS = MAX_WIN;

export interface ExtractResult { blob: Blob; count: number; counts: Record<string, number>; bbox: Bbox }
/** Lit les objets de la zone ; la carte GPU (réseau ou carte hors ligne activée) doit pouvoir charger ses tuiles */
export async function extractObjects(bbox: Bbox, o: {name: string; signal: AbortSignal; onProgress: (done: number, total: number) => void; version: string}): Promise<ExtractResult> {
  const wins = windows(bbox); if (wins.length > MAX_WINDOWS) throw new ExtractError(`Zone trop grande pour extraire les objets (${bboxKm(bbox).w.toFixed(0)} × ${bboxKm(bbox).h.toFixed(0)} km) : rapprochez la carte`, 'size');
  const col = collector(bbox); o.onProgress(0, wins.length);
  for (let i = 0; i < wins.length; i++) {
    if (o.signal.aborted) throw new ExtractError('Extraction annulée', 'cancelled');
    const w = wins[i]!, fs = await mlQuery({center: {lat: w.lat, lon: w.lon}, zoom: Z, bearing: 0, pitch: 0, marker: {lat: w.lat, lon: w.lon}} as never, (map: any) => {
      const out: RawFeature[] = [];
      for (const layer of OMT_LAYERS) { let fs: any[] = []; try { fs = map.querySourceFeatures('omt', {sourceLayer: layer}); } catch { /* couche absente */ }
        for (const f of fs) out.push({layer, geometry: f.geometry, properties: f.properties}); }
      return out;
    }, w.w, w.h);
    if (!fs) throw new ExtractError('La carte GPU n’a pas pu charger ses tuiles', 'gpu');
    col.add(fs); o.onProgress(i + 1, wins.length);
  }
  if (!col.count()) throw new ExtractError('Aucun objet dans cette zone : vérifiez la connexion, ou déplacez la carte', 'empty');
  const pk = packActive() ? activePack() : null;
  const blob = col.finish({name: o.name, savedAt: new Date().toISOString(), zoom: Z, source: pk ? `Carte hors ligne « ${pk.name} » (${SOURCE_TEXT})` : SOURCE_TEXT,
    attribution: ATTRIBUTION_TEXT, license: LICENSE_TEXT, app: 'City Map Studio ' + o.version, note: NOTE_TEXT});
  return {blob, count: col.count(), counts: col.counts(), bbox};
}
