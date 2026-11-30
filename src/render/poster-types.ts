/* City Map Studio — Types du rendu de l'affiche (extrait de render/poster.ts, #119). */
import type {Ctx2D} from '../core/canvas.js';
import {type LatLon, type Rect, type View} from '../core/geo/geo.js';
/** Contexte de dessin 2D ; options de tracé d'un texte, d'un repère, d'un cartouche (sacs d'options, non typés) */
export type Ctx = Ctx2D;
export type {DedOpts, MarkerOpts, RunOpts, RunPart, TextOpts} from '../core/text-types.js';
import type {TextOpts} from '../core/text-types.js';
/** Cartouche centré : position et mode de la zone, lignes à écrire (CART_ROWS par défaut) ou sélection par clé */
export interface CartoucheBox { cx: number; maxW: number; y0: number; avail: number; mode: string; rows?: Row[]; only?: readonly string[] | null }
/** Ligne d'un cartouche : clé de ligne, écart au-dessus (U), style */
export type Row = [string, number, TextOpts];
/** Planète : nom, éléments orbitaux à J2000 et leur dérive par siècle, magnitude */
export type Planet = [string, number[], number[], number];
/** Vue d'une carte : centre, zoom, repère (l'état de l'affiche, ou l'autre lieu du gabarit Deux lieux) */
export type MapView = View & {marker: LatLon};
/** Dessin de la carte dans un cadre de l'affiche (moteur MapLibre ou Fichier) */
/** Dessin d'un caractère (graphème) à une position */
export type GlyphFn = (g: string, x: number, y: number)=>void;
export type MapFn = (ctx: Ctx, rect: Rect, view: MapView, i: number)=>void;
