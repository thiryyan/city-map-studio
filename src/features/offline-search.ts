/* City Map Studio — Recherche hors ligne et disponibilité d'un lieu (#205) : à partir des cartes gardées sur l'appareil (src/storage/offline-maps.ts),
 * retrouver un lieu par son nom sans réseau et dire quelles cartes gardées le couvrent. Morceau chargé à la demande. */
import {inBox, matchLocal, placesFromText, type Box, type LocalHit} from '../core/offline/places.js';
import {getBlob, listMaps, putMap, type MapRecord} from '../storage/offline-maps.js';

/** Cartes gardées, noms de lieux compris ; une carte gardée avant leur enregistrement les relit une fois dans son fichier d'objets */
export async function indexedMaps(): Promise<MapRecord[]> {
  const all = await listMaps();
  for (const m of all) {
    if (m.places || !m.objects) continue;
    try { const b = await getBlob(m.id, 'objects'); if (!b) continue; m.places = placesFromText(await b.text()); await putMap({...m}, {}); } catch { m.places = []; }
  }
  return all;
}
/** Lieux gardés dont le nom correspond à la requête */
export async function searchLocal(q: string): Promise<LocalHit[]> {
  return matchLocal(q, (await indexedMaps()).map(m => ({id: m.id, name: m.name, bbox: m.bbox as Box, places: m.places})));
}
/** Cartes gardées dont le cadre contient le point : pour chacune, ce qu'elle apporte (tuiles pour la carte GPU, objets pour le moteur Fichier) */
export async function coverageOf(points: {lat: number; lon: number}[]): Promise<{id: string; name: string; tiles: boolean; objects: boolean}[][]> {
  const all = await listMaps();
  return points.map(p => all.filter(m => inBox(m.bbox as Box, p.lat, p.lon)).map(m => ({id: m.id, name: m.name, tiles: !!m.tiles, objects: !!m.objects})));
}
