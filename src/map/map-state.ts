/* City Map Studio — Liens de la carte : carte MapLibre, état de la librairie, données OSM importées (moteur Fichier).
 * Modules ES : une variable importée ne se réaffecte pas ; les autres fichiers passent par les fonctions set*. */
import type {OsmData} from '../core/osm-types.js';
import {mlLibSignal} from '../core/ui-signals.js';

/** Point géographique de MapLibre */
export interface MlLngLat { lat: number; lng: number }
/** Couche d'un style MapLibre (les filtres sont des expressions) */
export interface MlStyleLayer { id: string; filter: unknown[] }
/** Carte MapLibre : la partie de l'API que l'application utilise */
export interface MlMap {
  easeTo(o: {zoom?: number; duration?: number}): void;
  getCenter(): MlLngLat;
  getZoom(): number;
  getPixelRatio(): number;
  setPixelRatio(pr: number): void;
  getCanvas(): HTMLCanvasElement;
  getContainer(): HTMLElement;
  getStyle(): {layers?: MlStyleLayer[]} | undefined;
  jumpTo(o: {center: [number, number]; zoom: number; bearing?: number; pitch?: number}): void;
  keyboard: {disableRotation(): void};
  touchZoomRotate: {disableRotation(): void};
  on(type: 'click', fn: (e: {lngLat: MlLngLat}) => void): void;
  on(type: 'styleimagemissing', fn: (e: {id: string}) => void): void;
  on(type: 'data', fn: (e: {dataType?: string; sourceId?: string; isSourceLoaded?: boolean}) => void): void;
  on(type: 'error', fn: (e: {error?: {message?: string}}) => void): void;
  on(type: 'move' | 'moveend' | 'render' | 'idle' | 'dataloading' | 'webglcontextlost' | 'webglcontextrestored', fn: () => void): void;
  remove(): void;
  resize(): void;
  setFilter(layerId: string, filter: unknown[]): void;
  setStyle(style: unknown): void;
  triggerRepaint(): void;
}
/** Librairie MapLibre chargée (maplibregl) : constructeur de carte */
export interface MlLib { Map: new (options: Record<string, unknown>) => MlMap }

let mlMap: MlMap | null = null, osmData: OsmData | null = null;   // carte MapLibre, données OSM importées
let mlLib = 'loading', mlSource = '', mlFailMsg = '';                 // état de la librairie MapLibre
const setMlMap = (v: MlMap | null) => { mlMap = v; }, setOsmData = (v: OsmData | null) => { osmData = v; };
const setMlLib = (v: string) => { mlLib = v; mlLibSignal.value = v; }, setMlSource = (v: string) => { mlSource = v; }, setMlFailMsg = (v: string) => { mlFailMsg = v; };

export {mlSource, mlFailMsg, mlLib, mlMap, osmData, setMlSource, setMlFailMsg, setMlLib, setMlMap, setOsmData};
