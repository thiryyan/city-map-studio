/* City Map Studio — Code QR sur l'affiche (#141, Q7 à Q9). Carré classique seulement : modules pleins alignés sur les pixels de l'export,
 * marge de 4 modules de la couleur du papier, contraste ≥ 4,5:1. Dessiné APRÈS le papier et les effets (jamais sous eux), sans dorure ni
 * texture. Module chargé à la demande (src/features/qr-loader.ts) ; il s'inscrit dans le crochet de src/render/qr-hook.ts. */
import {MARKER_BASE} from '../content/config.js';
import {QR_PAGE} from '../content/layouts/shared.js';
import {layoutOf} from '../content/layouts/index.js';
import type {QrSlot} from '../content/layouts/types.js';
import {contrast, lum} from '../core/color.js';
import {doc, ui} from '../core/scene.js';
import {project, type Geom, type Rect} from '../core/geo/geo.js';
import {QR_QUIET, QR_SAFE_MM, qrPayload, shortSideMm} from '../core/qr-model.js';
import {drawText, tScale} from './poster-text.js';
import {evaluate} from './layout-expr.js';
import {journal} from './layout-journal.js';
import type {Ctx} from './poster-types.js';
import {qrInfo, qrPainter} from './qr-hook.js';
import {qrcodegen} from './qrcodegen.js';

/** Hauteur de la légende sous le symbole, en U */
const CAP_H = 0.026;
export interface QrPlacement { x: number; y: number; w: number; h: number; sym: {x: number; y: number; w: number}; mod: number; n: number; slot: string; free: boolean }
export interface QrInk { modules: string; panel: string }

/** Encode le contenu (correction d'erreur moyenne) ; `null` si le contenu ne tient pas dans un code */
export function qrEncode(data: string): qrcodegen.QrCode | null {
  try { return qrcodegen.QrCode.encodeText(data, qrcodegen.QrCode.Ecc.MEDIUM); } catch { return null; }
}
/** Couleurs du code : couleur choisie (le texte par défaut) si elle contraste ≥ 4,5:1 avec le papier, sinon noir (blanc sur papier sombre).
 *  Papier sombre : le panneau reprend la couleur du texte et les modules celle du papier, pour garder un code sombre sur fond clair. */
export function qrInk(colors: {paper: string; text: string}, color: string, bg = 'auto'): QrInk {
  if (bg !== 'auto') {   // fond choisi : le panneau l'adopte ; les modules gardent leur couleur si elle contraste ≥ 4,5:1 avec lui, sinon noir ou blanc
    let ink = color === 'auto' ? colors.text : color;
    if (contrast(ink, bg) < 4.5) ink = contrast('#000000', bg) >= contrast('#ffffff', bg) ? '#000000' : '#ffffff';
    return {modules: ink, panel: bg};
  }
  const paper = colors.paper;
  let ink = color === 'auto' ? colors.text : color;
  if (contrast(ink, paper) < 4.5) ink = contrast('#000000', paper) >= 4.5 ? '#000000' : '#ffffff';
  return lum(paper) < 0.3 ? {modules: paper, panel: ink} : {modules: ink, panel: paper};
}
/** Emplacements permis pour l'affiche : ceux du gabarit (type Carte), sinon les coins de l'affiche */
export const qrSlots = (kind: string, layout: string): readonly QrSlot[] => kind === 'map' && layoutOf(layout).qr?.length ? layoutOf(layout).qr! : QR_PAGE;

const hit = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
/** Zones qu'un code ne doit pas couvrir en placement automatique : repères, cartouche, carnet de texte */
function obstacles(g: Geom, W: number): Rect[] {
  const o: Rect[] = [];
  if (doc.kind === 'map') {
    const r = MARKER_BASE * W * doc.style.markerSize / 100 * 0.7;
    for (const p of g.places) { const q = project(p.view.marker.lat, p.view.marker.lon, p.rect, p.view); o.push({x: q.x - r, y: q.y - r, w: 2 * r, h: 2 * r}); }
    if (g.text) o.push({x: g.text.cx - g.text.maxW / 2, y: g.text.y0, w: g.text.maxW, h: g.text.avail});
    if (g.box) o.push(g.box);
  }
  return o;
}
/** Place du bloc (symbole, marge, légende) : emplacement choisi, ou premier emplacement libre (`auto`) ; `null` sans contenu valide */
export function qrPlacement(g: Geom, W: number, H: number): QrPlacement | null {
  const qr = doc.qr, chk = qrPayload(qr); if (!chk.ok) return null;
  const code = qrEncode(chk.data); if (!code) return null;
  const n = code.size, U = g.U, raw = qr.size / shortSideMm(doc.output.format) * U / n;
  const mod = raw >= 4 ? Math.ceil(raw) : raw;   // à l'export : modules entiers, jamais plus petits que demandé
  const symW = n * mod, quiet = QR_QUIET * mod, w = Math.round(symW + 2 * quiet), cap = qr.caption.trim() ? Math.round(CAP_H * U) : 0, h = w + cap;
  const slots = qrSlots(doc.kind, g.lay), env = {W, H, U, m: g.m, land: g.land ? 1 : 0, q: w, qh: h, map: g.map, rects: g.rects, sky: g.sky, text: g.text, box: g.box};
  const at = (s: QrSlot): Rect => {
    const z = g.land ? s.landscape : s.portrait;
    const x = Math.max(0, Math.min(W - w, Math.round(Number(evaluate(z.x as string | number, env))))), y = Math.max(0, Math.min(H - h, Math.round(Number(evaluate(z.y as string | number, env)))));
    return {x, y, w, h};
  };
  const chosen = slots.find(s => s.id === qr.pos), obs = obstacles(g, W);
  // Position libre (#146) : centre du bloc en fraction de l'affiche, rangé dans l'affiche moins la marge de sécurité (affichée ou non : l'export ne dépend pas de la vue)
  const safe = QR_SAFE_MM / shortSideMm(doc.output.format) * U, bx = bounds(W, w, safe), by = bounds(H, h, safe);
  if (qr.free) {
    const r: Rect = {x: clamp(Math.round(qr.free.x * W - w / 2), bx), y: clamp(Math.round(qr.free.y * H - h / 2), by), w, h};
    return {...r, sym: {x: r.x + Math.round(quiet), y: r.y + Math.round(quiet), w: symW}, mod, n, slot: FREE_SLOT, free: !obs.some(o => hit(r, o))};
  }
  const slot = chosen ?? slots.find(s => !obs.some(r => hit(at(s), r))) ?? slots[0];
  const r = at(slot);
  return {...r, sym: {x: r.x + Math.round(quiet), y: r.y + Math.round(quiet), w: symW}, mod, n, slot: slot.id, free: !obs.some(o => hit(r, o))};
}
/** Identifiant de l'emplacement d'un code posé à la main (`qr.free`) */
export const FREE_SLOT = 'free';
/** Bornes du coin haut-gauche d'un bloc de côté `w` dans une longueur `L`, marge de sécurité `safe` : centré si la marge ne laisse pas de place */
const bounds = (L: number, w: number, safe: number): [number, number] => {
  const lo = Math.ceil(safe), hi = Math.floor(L - safe - w);
  return hi < lo ? [Math.round((L - w) / 2), Math.round((L - w) / 2)] : [lo, hi];
};
const clamp = (v: number, [lo, hi]: [number, number]) => Math.max(lo, Math.min(hi, v));
/** Relevé pour le geste (aperçu seulement) : emprise du bloc, bornes du centre, centres des emplacements du gabarit (fractions de l'affiche) */
function noteHit(g: Geom, P: QrPlacement, W: number, H: number): void {
  const slots = qrSlots(doc.kind, g.lay), env = {W, H, U: g.U, m: g.m, land: g.land ? 1 : 0, q: P.w, qh: P.h, map: g.map, rects: g.rects, sky: g.sky, text: g.text, box: g.box};
  const safe = QR_SAFE_MM / shortSideMm(doc.output.format) * g.U, bx = bounds(W, P.w, safe), by = bounds(H, P.h, safe);
  qrInfo.fresh = true;
  qrInfo.v = {
    x: P.x / W, y: P.y / H, w: P.w / W, h: P.h / H, overlap: !P.free,
    lo: {x: (bx[0] + P.w / 2) / W, y: (by[0] + P.h / 2) / H}, hi: {x: (bx[1] + P.w / 2) / W, y: (by[1] + P.h / 2) / H},
    slots: slots.map(s => {
      const z = g.land ? s.landscape : s.portrait;
      const x = Math.max(0, Math.min(W - P.w, Math.round(Number(evaluate(z.x as string | number, env))))), y = Math.max(0, Math.min(H - P.h, Math.round(Number(evaluate(z.y as string | number, env)))));
      return {id: s.id, x: (x + P.w / 2) / W, y: (y + P.h / 2) / H};
    }),
  };
}
/** Dessine le code (et sa légende) sur le rendu ; sans contenu valide, ne fait rien */
export function paintQr(ctx: Ctx, g: Geom, W: number, H: number): void {
  const P = qrPlacement(g, W, H); if (!P) return;
  const chk = qrPayload(doc.qr), code = chk.ok ? qrEncode(chk.data) : null; if (!code) return;
  const ink = qrInk(doc.style.colors, doc.qr.color, doc.qr.bg);
  ctx.save(); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.shadowColor = 'transparent';
  ctx.fillStyle = ink.panel; ctx.fillRect(P.x, P.y, P.w, P.h);
  ctx.fillStyle = ink.modules; ctx.beginPath();
  const {x: x0, y: y0} = P.sym, e = (i: number) => Math.round(i * P.mod);
  for (let j = 0; j < P.n; j++) for (let i = 0; i < P.n; i++) if (code.getModule(i, j)) ctx.rect(x0 + e(i), y0 + e(j), e(i + 1) - e(i), e(j + 1) - e(j));
  ctx.fill();
  const cap = doc.qr.caption.trim();
  if (cap) { ui.textFx = null; drawText(ctx, cap, P.x + P.w / 2, P.y + P.w + (P.h - P.w) * 0.62, {size: 0.0145 * g.U * tScale('dedication'), align: 'center', color: ink.modules, maxW: P.w * 0.92}); }
  ctx.restore();
  if (ui.journal) { journal.rect('qr', 'qr', P); noteHit(g, P, W, H); }
}
qrPainter.paint = paintQr;
/** Emprise du bloc du code pour l'onde sonore (« sous » et « à côté du code QR », #167) */
qrPainter.place = (g, W, H) => { const P = qrPlacement(g, W, H); return P && {x: P.x, y: P.y, w: P.w, h: P.h}; };
