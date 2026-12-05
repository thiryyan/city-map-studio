/* City Map Studio — Perspective (#187, lot 13) : la carte se trace à plat sur une emprise agrandie (même échelle, plus large et plus
 * haute vers le haut), puis bascule ligne à ligne dans le cadre : chaque ligne de l'écran correspond à une ligne de la carte à plat,
 * réduite autour de l'axe du cadre (projection exacte de la caméra de MapLibre, voir tilt dans geo.ts). Même bascule pour le moteur
 * Fichier et l'export du moteur GPU ; la carte interactive du moteur GPU bascule d'elle-même (pitch de MapLibre, même caméra). */
import {D2R, TILT_D, tiltExtent, unproject, type Rect} from '../core/geo/geo.js';
import {createCanvas} from '../core/canvas.js';
import type {MapView} from './poster-types.js';

/** Emprise à plat d'un cadre de w × h en perspective p, en px entiers : taille du canevas à plat (W, H), position du centre du cadre
 *  dans ce canevas (cx, top) */
export function tiltPlan(w: number, h: number, p: number) {
  const e = tiltExtent(w / 2, h / 2, p), hw = Math.ceil(e.hw) + 2, top = Math.ceil(e.top) + 2, bot = Math.ceil(e.bot) + 2;
  return {W: 2 * hw, H: top + bot, cx: hw, top, bot};
}
/** Vue à plat centrée sur le canevas agrandi (même zoom pour un cadre de même largeur) : le centre glisse de (bot − top) / 2 vers le bas
 *  de l'écran à plat, orientation comprise */
export function flatView<V extends MapView>(view: V, w: number, h: number, pl: {top: number; bot: number}): V {
  const flat = {...view, pitch: 0}, oy = (pl.bot - pl.top) / 2;
  return {...flat, center: unproject(w / 2, h / 2 + oy, {x: 0, y: 0, w, h}, flat)};
}
/** Bascule : src = carte à plat (canevas du plan pl, k px par px du cadre) → dst (wPx × hPx px entiers, cadre de w × h px) */
export function tiltWarp(dst: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, wPx: number, hPx: number, src: CanvasImageSource,
  pl: {cx: number; top: number}, p: number, h: number, k: number) {
  const s = Math.sin(p * D2R), c = Math.cos(p * D2R), D = TILT_D * h, flatY = (y: number) => y * D / (D * c + y * s);
  dst.imageSmoothingEnabled = true; dst.imageSmoothingQuality = 'high';
  for (let j = 0; j < hPx; j++) {
    const ya = j / hPx * h - h / 2, yb = (j + 1) / hPx * h - h / 2, a = flatY(ya), b = flatY(yb), half = wPx / k / 2 * (D - flatY((ya + yb) / 2) * s) / D;
    dst.drawImage(src, (pl.cx - half) * k, (pl.top + a) * k, 2 * half * k, Math.max(1e-3, (b - a) * k), 0, j, wPx, 1);
  }
}
/** Carte en perspective dans un canevas wPx × hPx (cadre de w × h px du dessin) ; draw(ctx, cadre, vue à plat) trace la carte à plat sur
 *  un canevas agrandi, déjà mis à l'échelle k = wPx / w */
export function drawTilted(wPx: number, hPx: number, w: number, h: number, view: MapView, draw: (ctx: CanvasRenderingContext2D, r: Rect, v: MapView, ext: {hw: number; hh: number}) => void) {
  const p = view.pitch || 0, k = wPx / w, pl = tiltPlan(w, h, p), src = createCanvas(Math.ceil(pl.W * k), Math.ceil(pl.H * k));
  const x = src.getContext('2d') as CanvasRenderingContext2D; x.scale(k, k);
  draw(x, {x: pl.W / 2 - w / 2, y: pl.H / 2 - h / 2, w, h}, flatView(view, w, h, pl), {hw: pl.W / 2, hh: pl.H / 2});
  const out = createCanvas(wPx, hPx); tiltWarp(out.getContext('2d') as CanvasRenderingContext2D, wPx, hPx, src as CanvasImageSource, pl, p, h, k);
  src.width = src.height = 0; return out;
}
/** Même bascule pour un rendu asynchrone (export du moteur GPU) : render(W, H, vue à plat) rend la carte à plat sur le canevas agrandi,
 *  à la même échelle (k = 1 : les px du cadre sont ceux de la sortie) */
export async function renderTilted<T extends {canvas: HTMLCanvasElement}>(wPx: number, hPx: number, view: MapView, render: (w: number, h: number, v: MapView) => Promise<T>): Promise<T> {
  const p = view.pitch || 0, pl = tiltPlan(wPx, hPx, p), flat = await render(pl.W, pl.H, flatView(view, wPx, hPx, pl));
  const out = document.createElement('canvas'); out.width = wPx; out.height = hPx;
  tiltWarp(out.getContext('2d')!, wPx, hPx, flat.canvas, pl, p, hPx, 1); flat.canvas.width = flat.canvas.height = 0;
  return {...flat, canvas: out};
}
