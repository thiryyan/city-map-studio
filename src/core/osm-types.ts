/* City Map Studio — Types des données du moteur Fichier (extrait de map/engines.ts, #119) : partagés par l'analyse (map) et le tracé (render). */
export interface Feature { rings: number[][][]; bb: number[]; cls?: string; tunnel?: boolean; bridge?: boolean; h?: number }
export interface Extent { w: number; e: number; s: number; n: number }
/** Données du moteur Fichier (parseOsm) : objets par classe, emprise, éléments nommés (pistes du prompt) */
export interface OsmData { water: Feature[]; waterLines: Feature[]; parks: Feature[]; buildings: Feature[]; rails: Feature[];
  /** Métro et tramway, nature (zones humides, terres agricoles), lignes de ferry (#187, lot 4) */
  transit: Feature[]; nature: Feature[]; ferries: Feature[];
  /** Noms sur la carte (#187, lot 11) */
  labels?: import('../render/map-labels.js').MapLabel[];
  roads: Record<string, Feature[]>; count: number; extent: Extent | null; named: {t: Record<string, string>; lat: number; lon: number}[];
  source?: string; bounds?: Extent | null; layers?: string }
