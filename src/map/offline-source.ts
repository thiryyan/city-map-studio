/* City Map Studio — Carte GPU hors ligne (#203) : source des tuiles du moteur Vectoriel GPU. Sans carte activée, ce sont les tuiles d'OpenFreeMap
 * (réseau, après l'accord de l'utilisateur). Avec une carte activée (archive PMTiles gardée dans IndexedDB), MapLibre lit ses tuiles par le protocole
 * « cmsmap:// » : aucune requête réseau, et la carte reste vide hors de la zone enregistrée. L'archive activée est une préférence de l'appareil.
 * Ce fichier est dans le démarrage : il reste minimal, la lecture des archives est un morceau chargé à la demande (src/map/offline-protocol.ts). */
import {OFM_ATTRIBUTION, OFM_URL} from '../content/config.js';
import {prefKey} from '../core/prefs.js';
import {maplibre} from './maplibre-loader.js';

import {packView} from '../core/ui-signals.js';

export interface ActivePack { id: string; name: string; bounds: [number, number, number, number]; zmin: number; zmax: number }
const KEY = prefKey('offlinePack');
let active: ActivePack | null = null;
try { const o = JSON.parse(localStorage.getItem(KEY) || 'null'); if (o && typeof o.id === 'string' && o.bounds?.length === 4 && Number.isFinite(o.zmin) && Number.isFinite(o.zmax)) active = o; } catch { /* préférence illisible */ }

packView.value = active?.name ?? '';
/** Une carte hors ligne alimente le moteur GPU */
export const packActive = (): boolean => !!active;
export const activePack = (): ActivePack | null => active;
export function setActivePack(p: ActivePack | null): void {
  active = p; packView.value = p?.name ?? '';
  try { if (p) localStorage.setItem(KEY, JSON.stringify(p)); else localStorage.removeItem(KEY); } catch { /* sans localStorage */ }
}
let registered = false;
/** Source « omt » du style de la carte GPU ; le protocole est déclaré avant la première tuile demandée */
export function omtSource(): Record<string, unknown> {
  if (!active) return {type: 'vector', url: OFM_URL, attribution: OFM_ATTRIBUTION};
  const lib = maplibre.lib as unknown as {addProtocol?: (n: string, f: (p: {url: string}) => Promise<{data: ArrayBuffer}>) => void} | null;
  if (!registered && lib?.addProtocol) { lib.addProtocol('cmsmap', async p => (await import('./offline-protocol.js')).readTile(p.url)); registered = true; }
  return {type: 'vector', tiles: [`cmsmap://${active.id}/{z}/{x}/{y}`], minzoom: active.zmin, maxzoom: active.zmax, bounds: active.bounds, attribution: OFM_ATTRIBUTION};
}
