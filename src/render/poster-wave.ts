/* City Map Studio — Onde sonore sur l'affiche (Horizon 5, lot 2, #167 ; D13). Fonction de dessin pure : le document en donne les niveaux (`wave.bars`), le rendu ne lit
 * ni fichier, ni audio. Dessinée dans la passe « over » (donc sous le papier de l'export, comme les textes, et avec la dorure), inscrite au journal d'emprises :
 * inspecteur, zone de sécurité, guides magnétiques et déplacement en Modifier fonctionnent d'office. Trois styles : barres arrondies, ligne symétrique, cercle (rayons
 * autour d'un centre ; il épouse le disque de la carte du gabarit Médaillon, sinon il est autonome).
 * Emplacements : ceux du code QR (`qr: QrSlot[]`), plus « sous » et « à côté du code QR » qui forment le bloc « Son et souvenir ». Module chargé à la demande
 * (src/render/wave-hook.ts) ; le Worker d'export le contient. */
import {MARKER_BASE} from '../content/config.js';
import {QR_PAGE} from '../content/layouts/shared.js';
import {layoutOf} from '../content/layouts/index.js';
import type {QrSlot} from '../content/layouts/types.js';
import {doc, ui} from '../core/scene.js';
import {project, type Geom, type Rect} from '../core/geo/geo.js';
import {QR_SAFE_MM, shortSideMm} from '../core/qr-model.js';
import {decodeBars, barsValid, levelFrac, resampleLevels} from '../core/wave.js';
import {BAR_FILL, CIRCLE_INNER, WAVE_ASPECT, waveCount} from '../core/wave-geom.js';
import {evaluate} from './layout-expr.js';
import {journal} from './layout-journal.js';
import {paint} from './poster-paint.js';
import {drawText, tScale} from './poster-text.js';
import type {Ctx} from './poster-types.js';
import {qrPainter} from './qr-hook.js';
import {waveInfo, wavePainter} from './wave-hook.js';

/** Hauteur de la légende sous l'onde, en U */
const CAP_H = 0.026, GAP = 0.012;
export interface WavePlacement {
  x: number; y: number; w: number; h: number;
  /** Cadre de l'onde elle-même (sans la légende) */
  art: Rect; slot: string; free: boolean; n: number; reduced: boolean; levels: number[];
  /** Cercle autour du disque de la carte (Médaillon) : centre et rayon du disque */
  ring: {cx: number; cy: number; r: number} | null;
}
const hit = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const clamp = (v: number, [lo, hi]: [number, number]) => Math.max(lo, Math.min(hi, v));
/** Bornes du coin haut-gauche d'un bloc de côté `w` dans une longueur `L`, marge de sécurité `safe` : centré si la marge ne laisse pas de place */
const bounds = (L: number, w: number, safe: number): [number, number] => {
  const lo = Math.ceil(safe), hi = Math.floor(L - safe - w);
  return hi < lo ? [Math.round((L - w) / 2), Math.round((L - w) / 2)] : [lo, hi];
};
const slotsOf = (kind: string, layout: string): readonly QrSlot[] => kind === 'map' && layoutOf(layout).qr?.length ? layoutOf(layout).qr! : QR_PAGE;
/** Zones qu'une onde ne doit pas couvrir en placement automatique : repères, cartouche, carnet de texte, code QR */
function obstacles(g: Geom, W: number, H: number): Rect[] {
  const o: Rect[] = [];
  if (doc.kind === 'map') {
    const r = MARKER_BASE * W * doc.style.markerSize / 100 * 0.7;
    for (const p of g.places) { const q = project(p.view.marker.lat, p.view.marker.lon, p.rect, p.view); o.push({x: q.x - r, y: q.y - r, w: 2 * r, h: 2 * r}); }
    if (g.text) o.push({x: g.text.cx - g.text.maxW / 2, y: g.text.y0, w: g.text.maxW, h: g.text.avail});
    if (g.box) o.push(g.box);
  }
  const q = doc.qr.content ? qrPainter.place?.(g, W, H) : null; if (q) o.push(q);
  return o;
}
/** Place du bloc (onde, légende) : emplacement choisi, ou premier emplacement libre (`auto`) ; `null` sans onde valide */
export function wavePlacement(g: Geom, W: number, H: number): WavePlacement | null {
  const wv = doc.wave; if (!barsValid(wv.bars, wv.n) || !wv.bars) return null;
  const U = g.U, kmm = U / shortSideMm(doc.output.format), count = waveCount(wv), levels = resampleLevels(decodeBars(wv.bars)!, count.n);
  let aw = wv.size * kmm, ah = wv.style === 'circle' ? aw : aw * WAVE_ASPECT, ring: WavePlacement['ring'] = null;
  const med = wv.style === 'circle' && doc.kind === 'map' && wv.pos === 'auto' && !wv.free && g.map.shape === 'circle' && g.map.w > 0 ? g.map : null;
  if (med) { const R = med.w / 2, ext = Math.min(R * 0.16, (Math.min(W, H) - Math.min(med.w, med.h)) / 2 - g.m * 0.3); ring = {cx: med.x + med.w / 2, cy: med.y + med.h / 2, r: R}; aw = ah = 2 * (R + Math.max(ext, R * 0.06)); }
  const cap = wv.caption.trim() ? Math.round(CAP_H * U) : 0, w = Math.round(aw), h = Math.round(ah + (cap ? cap + GAP * U : 0));
  const env = {W, H, U, m: g.m, land: g.land ? 1 : 0, q: w, qh: h, map: g.map, rects: g.rects, sky: g.sky, text: g.text, box: g.box};
  const safe = QR_SAFE_MM * kmm, bx = bounds(W, w, safe), by = bounds(H, h, safe), obs = obstacles(g, W, H);
  const at = (s: QrSlot): Rect => {
    const z = g.land ? s.landscape : s.portrait;
    return {x: clamp(Math.round(Number(evaluate(z.x as string | number, env))), [0, W - w]), y: clamp(Math.round(Number(evaluate(z.y as string | number, env))), [0, H - h]), w, h};
  };
  const done = (r: Rect, slot: string, free: boolean): WavePlacement => ({...r, art: {x: r.x, y: r.y, w: Math.round(aw), h: Math.round(ah)}, slot, free, n: count.n, reduced: count.reduced, levels, ring});
  const qrBox = doc.qr.content ? qrPainter.place?.(g, W, H) ?? null : null;
  if (ring) { const r: Rect = {x: Math.round(ring.cx - aw / 2), y: Math.round(ring.cy - ah / 2), w, h}; return done({...r, x: clamp(r.x, [0, W - w]), y: clamp(r.y, [0, H - h])}, 'ring', true); }
  // Position libre : centre du bloc en fraction de l'affiche, rangé dans l'affiche moins la marge de sécurité
  if (wv.free) { const r: Rect = {x: clamp(Math.round(wv.free.x * W - w / 2), bx), y: clamp(Math.round(wv.free.y * H - h / 2), by), w, h}; return done(r, 'free', !obs.some(o => hit(r, o))); }
  // « Sous » et « à côté du code QR » : le bloc « Son et souvenir » ; sans code, l'emplacement automatique
  if ((wv.pos === 'under-qr' || wv.pos === 'beside-qr') && qrBox) {
    const gap = Math.round(GAP * U); let r: Rect;
    const free = (c: Rect) => !obs.some(o => o !== qrBox && hit(c, o)) && !hit(c, qrBox);
    if (wv.pos === 'under-qr') {   // dessous ; au-dessus du code si la place manque ou si le dessous recouvre un texte ou le repère
      const cx = clamp(Math.round(qrBox.x + qrBox.w / 2 - w / 2), bx), below: Rect = {x: cx, y: qrBox.y + qrBox.h + gap, w, h}, above: Rect = {x: cx, y: qrBox.y - gap - h, w, h};
      const ok = (c: Rect) => c.y >= by[0] && c.y <= by[1] && free(c);
      r = ok(below) || !ok(above) ? below : above;
    } else {
      const left = qrBox.x + qrBox.w / 2 > W / 2, y = Math.round(qrBox.y + qrBox.h / 2 - h / 2);
      const near: Rect = {x: left ? qrBox.x - gap - w : qrBox.x + qrBox.w + gap, y, w, h}, far: Rect = {...near, x: left ? qrBox.x + qrBox.w + gap : qrBox.x - gap - w};
      const ok = (c: Rect) => c.x >= bx[0] && c.x <= bx[1] && free(c);
      r = ok(near) || !ok(far) ? near : far;
    }
    r = {...r, x: clamp(r.x, bx), y: clamp(r.y, by)}; return done(r, wv.pos, !obs.some(o => o !== qrBox && hit(r, o)) && !hit(r, qrBox));
  }
  const slots = slotsOf(doc.kind, g.lay), chosen = slots.find(s => s.id === wv.pos);
  const slot = chosen ?? slots.find(s => !obs.some(r => hit(at(s), r))) ?? slots[0], r = at(slot);
  return done(r, slot.id, !obs.some(o => hit(r, o)));
}

/** Encre : couleur du texte, des filets ou du repère ; dorure comprise (paint) */
const inkOf = (c: string): string => doc.style.colors[c === 'frame' ? 'frame' : c === 'marker' ? 'marker' : 'text'];

/** Dessine l'onde (et sa légende) sur le rendu ; sans niveaux valides, ne fait rien */
export function paintWave(ctx: Ctx, g: Geom, W: number, H: number): void {
  const P = wavePlacement(g, W, H); if (!P) return;
  const wv = doc.wave, kmm = g.U / shortSideMm(doc.output.format), ink = paint(inkOf(wv.color)), a = P.art, n = P.n, lv = P.levels;
  ctx.save(); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.shadowColor = 'transparent'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.strokeStyle = ink; ctx.fillStyle = ink;
  if (wv.style === 'circle') {
    const cx = a.x + a.w / 2, cy = a.y + a.h / 2, R = a.w / 2, r0 = P.ring ? P.ring.r * 1.04 : R * CIRCLE_INNER;
    const thick = 2 * Math.PI * r0 / n * BAR_FILL, span = R - r0;
    ctx.lineWidth = thick;
    for (let i = 0; i < n; i++) {
      const ang = -Math.PI / 2 + (i + 0.5) / n * 2 * Math.PI, len = Math.max(0, levelFrac(lv[i]) * span - thick), c = Math.cos(ang), s = Math.sin(ang);
      ctx.beginPath(); ctx.moveTo(cx + c * (r0 + thick / 2), cy + s * (r0 + thick / 2)); ctx.lineTo(cx + c * (r0 + thick / 2 + len), cy + s * (r0 + thick / 2 + len)); ctx.stroke();
    }
  } else if (wv.style === 'line') {
    const cy = a.y + a.h / 2, step = a.w / (n - 1 || 1), top = lv.map((l, i) => ({x: a.x + i * step, y: cy - Math.max(0.5, levelFrac(l) * a.h / 2)})), bot = top.map(p => ({x: p.x, y: 2 * cy - p.y}));
    const curve = (pts: {x: number; y: number}[]) => { ctx.moveTo(pts[0].x, pts[0].y); for (let i = 1; i < pts.length - 1; i++) ctx.quadraticCurveTo(pts[i].x, pts[i].y, (pts[i].x + pts[i + 1].x) / 2, (pts[i].y + pts[i + 1].y) / 2); const l = pts[pts.length - 1]; ctx.lineTo(l.x, l.y); };
    ctx.lineWidth = Math.max(0.35 * kmm, 1);   // jamais plus fin que 0,35 mm
    ctx.beginPath(); curve(top); ctx.stroke(); ctx.beginPath(); curve(bot); ctx.stroke();
    ctx.lineWidth = Math.max(0.25 * kmm, 1); ctx.globalAlpha = 0.55; ctx.beginPath(); ctx.moveTo(a.x, cy); ctx.lineTo(a.x + a.w, cy); ctx.stroke(); ctx.globalAlpha = 1;
  } else {
    const pitch = a.w / n, thick = pitch * BAR_FILL, cy = a.y + a.h / 2;
    ctx.lineWidth = thick;
    for (let i = 0; i < n; i++) {
      const x = a.x + (i + 0.5) * pitch, len = Math.max(0, levelFrac(lv[i]) * a.h - thick);   // longueur du trait, bouts ronds en plus : un niveau 0 reste un point
      ctx.beginPath(); ctx.moveTo(x, cy - len / 2); ctx.lineTo(x, cy + len / 2); ctx.stroke();
    }
  }
  const cap = wv.caption.trim();
  if (cap) { ui.textFx = null; drawText(ctx, cap, P.x + P.w / 2, a.y + a.h + (P.h - a.h) * 0.62, {size: 0.0145 * g.U * tScale('dedication'), align: 'center', color: inkOf(wv.color), maxW: Math.max(P.w, a.w) * 0.96}); }
  ctx.restore();
  if (ui.journal) { journal.rect('wave', 'wave', P); noteHit(g, P, W, H); }
}
wavePainter.paint = paintWave;

/** Relevé pour le geste (aperçu seulement) : emprise du bloc, bornes du centre, centres des emplacements du gabarit (fractions de l'affiche) */
function noteHit(g: Geom, P: WavePlacement, W: number, H: number): void {
  const slots = slotsOf(doc.kind, g.lay), kmm = g.U / shortSideMm(doc.output.format), safe = QR_SAFE_MM * kmm, bx = bounds(W, P.w, safe), by = bounds(H, P.h, safe);
  const env = {W, H, U: g.U, m: g.m, land: g.land ? 1 : 0, q: P.w, qh: P.h, map: g.map, rects: g.rects, sky: g.sky, text: g.text, box: g.box};
  waveInfo.fresh = true;
  waveInfo.v = {
    x: P.x / W, y: P.y / H, w: P.w / W, h: P.h / H, overlap: !P.free,
    lo: {x: (bx[0] + P.w / 2) / W, y: (by[0] + P.h / 2) / H}, hi: {x: (bx[1] + P.w / 2) / W, y: (by[1] + P.h / 2) / H},
    slots: P.ring ? [] : slots.map(s => {
      const z = g.land ? s.landscape : s.portrait;
      const x = Math.max(0, Math.min(W - P.w, Math.round(Number(evaluate(z.x as string | number, env))))), y = Math.max(0, Math.min(H - P.h, Math.round(Number(evaluate(z.y as string | number, env)))));
      return {id: s.id, x: (x + P.w / 2) / W, y: (y + P.h / 2) / H};
    }),
  };
}
