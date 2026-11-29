/* City Map Studio — État de l'interface (non enregistré) : champs lus et écrits par les modules, typés.
 * `ui` (src/core/doc/state.ts) est l'instance de la page ; le rendu en reçoit les champs utiles avec sa scène (src/core/scene.ts). */
import type {Geom, Rect} from './geo/geo.js';

/** Moteur cartographique : réglage de l'appareil (localStorage cms:engine), pas de l'affiche */
export type Engine = 'maplibre' | 'file';
/** Emprise d'un texte ou d'un repère relevée pendant le rendu de l'aperçu (zone de sécurité) */
export interface InkBox { k: string; x1: number; y1: number; x2: number; y2: number }
/** Style des textes du mode Carte posé pendant le dessin du gabarit (src/render/illustration-text.ts : textStyle) */
export interface TextFx { vint: boolean; color: string; shadow: string; outline: string; off: number }
/** Vue figée du lieu non édité (gabarit Deux lieux) */
export interface PlaceSnap { key: string; canvas: CanvasImageSource }

export interface UiState {
  engine: Engine;
  /** Choix de la Modification : 'map' | 'mark' | 'illus' | 'text' */
  intent: string;
  clean: boolean; comparing: boolean; placing: boolean; placeIdx: number; framing: boolean; thumb: boolean; glLost: boolean; safeOn: boolean;
  /** Onglet affiché, état du panneau coulissant ('peek' | 'half' | 'full') et celui d'avant la Modification */
  tab: string; sheet: string; sheetBefore: string | null;
  /** Tailles de l'aperçu en px CSS : affiche, cadre de la carte, densité de pixels */
  posterCss: {w: number; h: number}; slotCss: Rect; dpr: number;
  geomCss: Geom | null; snap: PlaceSnap | null;
  /** Valeurs d'avant la comparaison « avant / après » */
  cmpKeep: Record<string, unknown> | null;
  /** Relevé d'emprise des textes (tableau pendant le rendu de l'aperçu si la zone de sécurité est active) */
  inkSink: InkBox[] | null; textFx: TextFx | null; textHide: Set<string> | null;
}
/** Réglages d'un rendu : ceux de UiState dont le rendu a besoin (un Worker n'en reçoit que le moteur) */
export type RenderUi = Partial<UiState>;
