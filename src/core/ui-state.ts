/* City Map Studio — État de l'interface (non enregistré) : champs lus et écrits par les modules, typés.
 * `ui` (src/core/doc/state.ts) est l'instance de la page ; le rendu en reçoit les champs utiles avec sa scène (src/core/scene.ts). */
import type {Geom, Rect} from './geo/geo.js';

/** Moteur cartographique : état de la session (en mémoire : ni dans l'affiche, ni dans les préférences de l'appareil, #126) */
export type Engine = 'maplibre' | 'file';
/** Genre d'un élément du journal d'emprises : les douze genres de l'inspecteur, plus ceux que lit la zone de sécurité (mention des sources, légende des lieux, texte libre) */
export type JournalKind = 'title' | 'subtitle' | 'dedication' | 'names' | 'date' | 'coords' | 'marker' | 'map' | 'illustration' | 'plate' | 'ornament' | 'sky' | 'attribution' | 'legend' | 'text' | 'wave' | 'qr' | 'loupe';
/** Élément relevé pendant le dessin de l'aperçu (src/render/layout-journal.ts) : boîte en px du canevas et section qui le règle (« étape.section ») */
export interface JournalEntry { key: string; kind: JournalKind; bbox: {x1: number; y1: number; x2: number; y2: number}; section: string }
/** Style des textes du mode Carte posé pendant le dessin du gabarit (src/render/illustration-text.ts : textStyle) */
export interface TextFx { vint: boolean; color: string; shadow: string; outline: string; off: number }
/** Vue figée du lieu non édité (gabarit Deux lieux) */
export interface PlaceSnap { key: string; canvas: CanvasImageSource }

export interface UiState {
  engine: Engine;
  /** Noms sur la carte (#187, lot 11), un jeu par lieu : données du fichier ou des tuiles GPU */
  mapLabels: (import('../render/map-labels.js').MapLabel[] | null | undefined)[];
  /** Débord du cadre (#187, lot 12) : eau du cadre agrandi, une par lieu (opaque sur transparent) */
  overflow?: (CanvasImageSource | null | undefined)[];
  /** Loupe (#187, lot 18) : carte agrandie du médaillon (vue du lieu principal) ; absente : le médaillon montre la terre */
  loupe?: CanvasImageSource | null;
  /** Allumage du néon (#187, lot 22) : 1 par défaut ; moins pour l'image « éteinte » du clignotement de la vidéo */
  neonLevel?: number;
  /** Choix de la Modification : 'map' | 'mark' | 'illus' | 'text' */
  intent: string;
  clean: boolean; comparing: boolean; placing: boolean; placeIdx: number; framing: boolean; thumb: boolean; glLost: boolean; safeOn: boolean;
  /** Onglet affiché, état du panneau coulissant ('peek' | 'half' | 'full') et celui d'avant la Modification */
  tab: string; sheet: string; sheetBefore: string | null;
  /** Tailles de l'aperçu en px CSS : affiche, cadre de la carte, densité de pixels */
  posterCss: {w: number; h: number}; slotCss: Rect; dpr: number;
  /** Zoom de la vue en Modification (1 = affiche ajustée à la scène) et décalage de l'affiche agrandie, en px */
  vzoom: number; vpan: {x: number; y: number};
  geomCss: Geom | null; snap: PlaceSnap | null;
  /** Valeurs d'avant la comparaison « avant / après » */
  cmpKeep: Record<string, unknown> | null;
  /** Journal d'emprises (tableau pendant le rendu de l'aperçu, sinon null) */
  journal: JournalEntry[] | null; textFx: TextFx | null; textHide: Set<string> | null;
}
/** Réglages d'un rendu : ceux de UiState dont le rendu a besoin (un Worker n'en reçoit que le moteur) */
export type RenderUi = Partial<UiState>;
