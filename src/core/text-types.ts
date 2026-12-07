/* City Map Studio — Types des options de dessin des textes et des repères (#126 : remplacent le sac d'options `Opts`). */
/** Options de dessin d'une ligne de texte (drawText, drawRun, mesures) */
export interface TextOpts {
  size: number; key?: string; role?: string; ink?: string; color?: string; align?: 'left' | 'center' | 'right'; spacing?: number; maxW?: number;
  upper?: boolean; italic?: boolean; fk?: string; narrow?: number; rules?: boolean; weight?: number;
  /** Ombre décalée (nette) et contour des lettres (sous le remplissage) */
  shadow?: {color: string; dx: number; dy: number; blur?: number} | null; stroke?: {color: string; w: number} | null; alpha?: number;
}
/** Options communes d'une ligne composée (drawRun) : alignement, couleur, largeur disponible */
export interface RunOpts { align?: 'left' | 'center' | 'right'; color?: string; maxW?: number; ink?: string }
/** Options de la dédicace sur deux lignes : style, plus la largeur occupée à côté (en U) */
export type DedOpts = Partial<TextOpts> & {extraU?: number};
/** Morceau d'une ligne composée : texte, plus ses options (`keys` : lignes concernées par une réduction commune) */
export interface RunPart extends TextOpts { t: string; keys?: string[] }
/** Options d'un repère : style, couleur, remplissage, opacité, couleur des facettes */
export interface MarkerOpts { style: string; color: string; fill: boolean; opacity: number; facet: string }

import type {Rect} from './geo/geo.js';
/** Texte d'une ligne : simple, ou composé de morceaux [texte, options] posés sur la même ligne de base */
export type Part = [string, TextOpts];
export type Txt = string | Part[];
/** Ligne d'un bloc de texte : contenu, ligne de base depuis le haut du bloc, options ; `x` et `al` : gabarits du bas (depuis le bord gauche, alignement propre) */
export interface LayoutLine { t: Txt; at: number; o: TextOpts; x?: number; al?: Align }
export type Align = 'left' | 'center' | 'right';
/** Filet d'un gabarit du bas */
export interface LayoutRule { x1: number; y1: number; x2: number; y2: number }
/** Bloc de lignes mesuré, pas encore placé */
export interface RawBlock { lines: LayoutLine[]; w: number; h: number; rules?: LayoutRule[] }
/** Lettres le long d'un cercle : [lettre, x, y, rotation], options de dessin, boîte */
export interface ArcText { glyphs: [string, number, number, number][]; o: TextOpts; box: Rect }
/** Bloc placé : emplacement, alignement, présentation (`deco`), rectangle de prise (`rect`) et de plaque (`box`) */
export interface PlacedBlock extends RawBlock {
  left: number; top: number; align: Align; ax: number; rect: Rect; box: Rect; deco: string;
  cl?: number; fixed?: boolean; arcs?: (ArcText | null)[]; seal?: {cx: number; cy: number; R: number; d: number; ri: number}; cx?: number; cy?: number; rot?: number;
}
/** Les deux blocs de texte d'une affiche : titre (avec sous-titre) et lignes du bas */
export interface TextBlocks { title: PlacedBlock | null; foot: PlacedBlock | null }
/** Enveloppe de la mise en page d'un bloc : cadre de la carte (pour l'arc), zone sur la carte (halo), dessous occupé */
export interface LayoutEnv { map?: Rect | null; halo?: boolean; below?: boolean }
/** Zone de placement d'un bloc : position prédéfinie ou centre libre (fraction de la zone) */
export interface BlockSpec { pos?: string; free?: {x: number; y: number} | null }
