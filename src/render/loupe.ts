/* City Map Studio — Loupe sur le repère (#187, lot 18) : un médaillon montre les abords du repère agrandis (× 1,5 à × 6), relié au repère par un
 * filet qui part d'un petit cercle (la zone agrandie). La carte du médaillon est une vue à part (centrée sur le repère, zoom plus fort, même
 * orientation, à plat), rendue par le moteur de l'appareil : vecteurs du moteur Fichier, ou rendu MapLibre hors écran (aperçu, export, Worker).
 * Géométrie pure (loupeGeom) : testée sous Node. Sans image (vignettes), le médaillon montre la terre et le repère. */
import {project, type Rect} from '../core/geo/geo.js';
import {doc, ui} from '../core/scene.js';
import {journal} from './layout-journal.js';
import {MARKER_BASE} from '../content/config.js';
import type {LOUPE_POS} from '../content/enums.js';
import {Ctx, MapView} from './poster-types.js';
import {hexA, paint} from './poster-paint.js';
import {mapColors} from './night-city.js';
import {drawMarker, markerOpts} from './poster-marker.js';
import {context2d, createCanvas} from '../core/canvas.js';
import type {OsmData} from '../core/osm-types.js';
import {drawVectors} from './vectors.js';
import {finishMap} from './marker-fade.js';

export type LoupePos = (typeof LOUPE_POS)[number];
export type LoupeOpts = {zoom: number; size: number; pos: LoupePos; free?: {x: number; y: number} | null};
export type LoupeGeom = {x: number; y: number; R: number; mx: number; my: number; r: number; view: MapView};
const CORNERS: Exclude<LoupePos, 'auto'>[] = ['top-left', 'top-right', 'bottom-left', 'bottom-right'];

/** Centre du médaillon ramené là où il tient : contre les bords d'un cadre droit, dans le disque d'une forme (cercle, cœur, arche) */
export function clampLoupe(rect: Rect, R: number, pad: number, x: number, y: number): {x: number; y: number} {
  const S = Math.min(rect.w, rect.h), cx = rect.x + rect.w / 2, cy = rect.y + rect.h / 2;
  if (rect.shape) { const lim = Math.max(0, S / 2 - R - pad), dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy); return d > lim ? {x: cx + dx / d * lim, y: cy + dy / d * lim} : {x, y}; }
  const lx = Math.max(0, rect.w / 2 - R - pad), ly = Math.max(0, rect.h / 2 - R - pad);
  return {x: Math.min(cx + lx, Math.max(cx - lx, x)), y: Math.min(cy + ly, Math.max(cy - ly, y))};
}
/** Dernier médaillon dessiné à l'aperçu : carte et rayon (px du canevas), lus par le glisser (src/ui/loupe-hit.ts) */
export const loupeSeen: {v: {rect: Rect; R: number; W: number; H: number; pad: number} | null} = {v: null};
/** Médaillon d'une carte : centre (x, y) et rayon R (px), repère (mx, my), rayon r du petit cercle (la zone agrandie), vue du médaillon */
export function loupeGeom(rect: Rect, view: MapView, o: LoupeOpts): LoupeGeom {
  const S = Math.min(rect.w, rect.h), R = S * o.size / 200, pad = S * 0.035, m = project(view.marker.lat, view.marker.lon, rect, view);
  const cx = rect.x + rect.w / 2, cy = rect.y + rect.h / 2;
  // centre du médaillon dans un coin : contre les bords d'un cadre droit ; dans une forme (cercle, cœur, arche), sur la diagonale, à l'intérieur
  const at = (c: Exclude<LoupePos, 'auto'>) => {
    const sx = c.endsWith('left') ? -1 : 1, sy = c.startsWith('top') ? -1 : 1;
    if (rect.shape) { const d = Math.max(0, S / 2 - R - pad) * 0.7071; return {x: cx + sx * d, y: cy + sy * d}; }
    return {x: cx + sx * Math.max(0, rect.w / 2 - R - pad), y: cy + sy * Math.max(0, rect.h / 2 - R - pad)};
  };
  // place libre (#197) : centre posé à la main, en fraction de la carte, ramené dans la carte (un autre format ou une autre forme ne le fait pas sortir)
  const freeAt = () => clampLoupe(rect, R, pad, rect.x + (o.free?.x ?? 0.5) * rect.w, rect.y + (o.free?.y ?? 0.5) * rect.h);
  const c = o.pos === 'free' && o.free ? freeAt() : o.pos === 'free' || o.pos === 'auto' ? CORNERS.map(at).reduce((a, b) => Math.hypot(b.x - m.x, b.y - m.y) > Math.hypot(a.x - m.x, a.y - m.y) ? b : a) : at(o.pos);
  const k = Math.max(1, o.zoom);
  return {x: c.x, y: c.y, R, mx: m.x, my: m.y, r: R / k,
    view: {center: {...view.marker}, marker: {...view.marker}, zoom: view.zoom + Math.log2(k * rect.w / (2 * R)), bearing: view.bearing || 0, pitch: 0}};
}
/** Côté (px) de l'image carrée de la carte du médaillon */
export const loupeSide = (g: LoupeGeom) => Math.max(1, Math.round(2 * g.R));
/** Options de la loupe du document, ou null si elle est éteinte */
export const loupeOn = () => doc.style.loupe?.on ? doc.style.loupe : null;

/** Dessine le médaillon : filet, petit cercle autour du repère, médaillon (papier, carte, repère), double filet de cadre */
export function drawLoupe(ctx: Ctx, rect: Rect, view: MapView, U: number, img?: CanvasImageSource | null) {
  const o = loupeOn(); if (!o) return;
  const g = loupeGeom(rect, view, o), c = doc.style.colors, ink = paint(c.frame), lw = 0.0016 * U;
  if (ui.journal) { const e = g.R + 0.008 * U; journal.box(ctx, 'loupe', g.x - e, g.y - e, g.x + e, g.y + e, 'loupe'); loupeSeen.v = {rect, R: g.R, W: ctx.canvas.width, H: ctx.canvas.height, pad: Math.min(rect.w, rect.h) * 0.035}; }
  const dx = g.x - g.mx, dy = g.y - g.my, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
  ctx.save(); ctx.lineCap = 'round'; ctx.strokeStyle = ink; ctx.lineWidth = lw;
  ctx.beginPath(); ctx.arc(g.mx, g.my, g.r, 0, 7); ctx.stroke();   // la zone agrandie
  if (d > g.R + g.r) { ctx.beginPath(); ctx.moveTo(g.mx + ux * g.r, g.my + uy * g.r); ctx.lineTo(g.x - ux * g.R, g.y - uy * g.R); ctx.stroke(); }   // le filet
  // médaillon : anneau de papier, carte, repère au centre
  ctx.fillStyle = hexA(c.paper)(1); ctx.beginPath(); ctx.arc(g.x, g.y, g.R + 0.008 * U, 0, 7); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.arc(g.x, g.y, g.R, 0, 7); ctx.clip();
  ctx.fillStyle = mapColors().land; ctx.fillRect(g.x - g.R, g.y - g.R, 2 * g.R, 2 * g.R);
  if (img) ctx.drawImage(img, g.x - g.R, g.y - g.R, 2 * g.R, 2 * g.R);
  const size = U * MARKER_BASE * doc.style.markerSize / 100;
  drawMarker(ctx, g.x, g.y, Math.min(size, g.R * 0.6), markerOpts());
  ctx.restore();
  ctx.strokeStyle = ink; ctx.lineWidth = 0.0024 * U; ctx.beginPath(); ctx.arc(g.x, g.y, g.R, 0, 7); ctx.stroke();
  ctx.lineWidth = 0.0009 * U; ctx.beginPath(); ctx.arc(g.x, g.y, g.R + 0.008 * U, 0, 7); ctx.stroke();
  ctx.restore();
}
/** Lieu de la loupe : le lieu principal de la géométrie */
export const loupePlace = (g: {places: {rect: Rect; view: MapView; main?: boolean}[]}) => g.places.find(p => p.main) ?? g.places[0];
/** Carte du médaillon tirée des vecteurs du moteur Fichier, tirage compris (le dégradé du repère n'y est pas : le médaillon est tout près) */
export function loupeFromVectors(osm: OsmData, rect: Rect, view: MapView) {
  const o = loupeOn(); if (!o) return null;
  const g = loupeGeom(rect, view, o), s = loupeSide(g), cv = createCanvas(s, s), x = context2d(cv);
  x.fillStyle = mapColors().land; x.fillRect(0, 0, s, s); drawVectors(x, {x: 0, y: 0, w: s, h: s}, osm, g.view); finishMap(x as CanvasRenderingContext2D, s, s);
  return cv;
}
