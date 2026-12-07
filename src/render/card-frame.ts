/* City Map Studio — Cadre de la carte (#197) : trait autour de la carte d'un gabarit (aucun, simple, double, triple, épais et fin, tirets, points,
 * tiret et point, coins, crayon), ombre portée et fondu des bords vers le papier. Le fondu est une couche de papier (dégradé en alpha) posée sur
 * la carte, comme celui du gabarit Fondu : identique à l'aperçu (carte GPU dessous) et à l'export ; elle est mémorisée par taille. Géométrie en
 * unités U (petit côté de l'affiche) : même rendu à toute résolution. Réglage « Celui du gabarit » (auto) : rien n'est dessiné ici. */
import {clipMap, shapeD, strokeShape, type Rect} from '../core/geo/geo.js';
import {doc} from '../core/scene.js';
import {context2d, createCanvas} from '../core/canvas.js';
import {paint} from './poster-paint.js';
import type {Ctx} from './poster-types.js';

export const cardFrameOn = () => (doc.style.cardFrame?.line ?? 'auto') !== 'auto';
const BASE_W = 0.0016, BASE_OFF = 0.012;
/** Chemin de la forme de la carte, repositionné en (x, y) */
function pathOf(r: Rect, dx = 0, dy = 0, w = r.w, h = r.h): Path2D {
  const p = new Path2D(); p.addPath(new Path2D(shapeD(r.shape ?? undefined, w, h)), new DOMMatrix().translate(r.x + dx, r.y + dy)); return p;
}

/** Fondu : papier du bord vers l'intérieur (transparent au bord de la fondu), sur `fade` % du petit côté de la carte */
const fades = new Map<string, HTMLCanvasElement | OffscreenCanvas>();
export function drawCardFade(ctx: Ctx, rect: Rect): void {
  const f = doc.style.cardFrame?.fade ?? 0, S = Math.min(rect.w, rect.h), fp = f / 100 * S; if (fp < 1) return;
  const w = Math.max(2, Math.ceil(rect.w)), h = Math.max(2, Math.ceil(rect.h)), paper = doc.style.colors.paper, key = [w, h, rect.shape || '', fp.toFixed(1), paper].join('|');
  let cv = fades.get(key);
  if (!cv) {
    const d = fp * 0.5, B = fp * 0.55, BIG = w + h + 4 * fp + 100;   // silhouette rentrée de d, floutée (ombre portée hors de la page, ramenée par son décalage)
    const cm = createCanvas(w, h), m = context2d(cm)!;
    m.shadowColor = '#000'; m.shadowBlur = B; m.shadowOffsetX = -BIG; m.fillStyle = '#000';
    m.fill(pathOf({...rect, x: BIG, y: 0}, d, d, Math.max(2, w - 2 * d), Math.max(2, h - 2 * d)));
    cv = createCanvas(w, h); const x = context2d(cv)!;
    x.fillStyle = paper; x.fillRect(0, 0, w, h); x.globalCompositeOperation = 'destination-out'; x.drawImage(cm as CanvasImageSource, 0, 0);
    if (fades.size > 12) fades.clear();
    fades.set(key, cv);
  }
  ctx.save(); clipMap(ctx, rect); ctx.drawImage(cv as CanvasImageSource, rect.x, rect.y, rect.w, rect.h); ctx.restore();
}

/** Ombre portée de la carte : hors de la carte seulement (la découpe exclut sa forme) */
function drawCardShadow(ctx: Ctx, rect: Rect, U: number, W: number, H: number): void {
  const clip = new Path2D(); clip.rect(0, 0, W, H); clip.addPath(pathOf(rect));
  ctx.save(); ctx.clip(clip, 'evenodd');
  ctx.shadowColor = 'rgba(0,0,0,0.38)'; ctx.shadowBlur = 0.018 * U; ctx.shadowOffsetX = 0.004 * U; ctx.shadowOffsetY = 0.006 * U;
  ctx.fillStyle = '#000'; ctx.fill(pathOf(rect)); ctx.restore();
}

/** Trait de la carte, selon le réglage ; `rect` : carte, `W`, `H` : affiche (px) */
export function drawCardFrame(ctx: Ctx, rect: Rect, U: number, W: number, H: number): void {
  const cf = doc.style.cardFrame; if (!cf || cf.line === 'auto') return;
  if (cf.shadow) drawCardShadow(ctx, rect, U, W, H);
  if (cf.line === 'none') return;
  const ink = cf.color === 'auto' ? paint(doc.style.colors.frame) : cf.color, lw = BASE_W * U * cf.width, off = BASE_OFF * U * cf.gap, shaped = !!rect.shape;
  const line = (o: number, w: number, dash: number[] = [], cap: CanvasLineCap = 'butt') => { ctx.lineWidth = w; ctx.lineCap = cap; ctx.setLineDash(dash); strokeShape(ctx, rect, o); };
  ctx.save(); ctx.strokeStyle = ink; ctx.lineJoin = 'round';
  const sp = 0.0045 * U + lw;
  switch (cf.line) {
    case 'single': line(off, lw); break;
    case 'double': line(off, lw); line(off + sp * 1.2, lw); break;
    case 'triple': line(off, lw); line(off + sp, lw * 0.6); line(off + sp * 2, lw); break;
    case 'thickthin': line(off + sp * 1.3, lw * 2.4); line(off, lw * 0.6); break;
    case 'dashed': line(off, lw, [lw * 6, lw * 3.5]); break;
    case 'dotted': line(off, lw * 1.5, [0, lw * 3.2], 'round'); break;
    case 'dashdot': line(off, lw, [lw * 7, lw * 3, lw * 1.2, lw * 3], 'round'); break;
    case 'pencil': ctx.globalAlpha *= 0.85; line(off, lw * 0.7, [lw * 40, lw * 2, lw * 18, lw * 3]); line(off + 0.0016 * U, lw * 0.55, [lw * 22, lw * 3, lw * 30, lw * 2]); break;
    case 'corners':
      if (shaped) { line(off, lw, [lw * 14, lw * 9]); break; }   // une forme n'a pas de coins : tirets
      { const a = rect.x - off, b = rect.y - off, c = rect.x + rect.w + off, d = rect.y + rect.h + off, L = Math.min(rect.w, rect.h) * 0.12 + 0.01 * U;
        ctx.lineWidth = lw * 1.4; ctx.lineCap = 'square'; ctx.beginPath();
        ctx.moveTo(a, b + L); ctx.lineTo(a, b); ctx.lineTo(a + L, b); ctx.moveTo(c - L, b); ctx.lineTo(c, b); ctx.lineTo(c, b + L);
        ctx.moveTo(a, d - L); ctx.lineTo(a, d); ctx.lineTo(a + L, d); ctx.moveTo(c - L, d); ctx.lineTo(c, d); ctx.lineTo(c, d - L); ctx.stroke();
        ctx.fillStyle = ink; ctx.lineWidth = lw * 0.6; const k = 0.0035 * U;   // petit losange dans chaque angle
        for (const [x, y] of [[a, b], [c, b], [a, d], [c, d]] as const) { ctx.beginPath(); ctx.moveTo(x, y - k); ctx.lineTo(x + k, y); ctx.lineTo(x, y + k); ctx.lineTo(x - k, y); ctx.closePath(); ctx.fill(); } }
      break;
  }
  ctx.restore();
}
