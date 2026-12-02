/* City Map Studio — Frise chronologique du gabarit « Frise » (Horizon 4, lot 4, #152) : les étapes (numéro, date, nom du lieu) le long d'un axe,
 * horizontal sous la carte (portrait) ou vertical à droite (paysage). Dessinée d'après la zone `aux.frieze` du gabarit (src/content/layouts/frieze.ts) ;
 * les numéros sont ceux des pastilles de la carte (src/render/poster-marker.ts). Un nom trop long est réduit jusqu'à 70 %, puis tronqué par « … ». */
import type {Geom} from '../core/geo/geo.js';
import type {Ctx} from './poster-types.js';
import {doc, ui} from '../core/scene.js';
import {clipToFit, friezeSteps} from '../core/chrono.js';
import {journal} from './layout-journal.js';
import {paint} from './poster-paint.js';
import {drawText, fontStr, noteFit, textW, tScale} from './poster-text.js';

const MIN_SCALE = 0.7;
/** Taille et texte d'un libellé qui doit tenir dans `maxW` : réduit jusqu'à MIN_SCALE × `size`, puis tronqué */
function fitLabel(ctx: Ctx, t: string, size: number, maxW: number, o: {key: string; italic?: boolean}): {t: string; size: number} {
  const w = (s: string, z: number) => { ctx.font = fontStr(z, o); return textW(ctx, s, 0, z); };
  if (w(t, size) <= maxW) return {t, size};
  const z = Math.max(size * MIN_SCALE, size * maxW / w(t, size));
  noteFit(o.key, z / size);
  return {t: clipToFit(t, s => w(s, z) <= maxW), size: z};
}

/** Pastille numérotée de la frise : même dessin que celle de la carte */
function dot(ctx: Ctx, x: number, y: number, n: number, d: number): void {
  const c = doc.style.colors;
  ctx.save(); ctx.fillStyle = paint(c.marker); ctx.strokeStyle = c.paper; ctx.lineWidth = d * 0.12;
  ctx.beginPath(); ctx.arc(x, y, d / 2, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = c.paper; ctx.font = `600 ${d * 0.62}px Montserrat, Arial, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(n), x, y + d * 0.04); ctx.restore();
}

/** Zone de la frise : celle du gabarit, déplacée de `style.friezeShift` et rangée dans l'affiche (marge du gabarit) */
export function friezeZone(g: Geom, W: number, H: number): {x: number; y: number; w: number; h: number} | null {
  const z = g.aux?.frieze; if (!z) return null;
  const sh = doc.style.friezeShift;
  if (!sh || (!sh.x && !sh.y) || !W || !H) return z;
  const lim = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
  // Horizontalement la frise occupe déjà toute la largeur utile : déplacée de dx, elle se resserre (largeur − 2 |dx|, au plus 60 % de retrait) pour rester entre les marges
  const dx = lim(sh.x * W, -0.3 * z.w, 0.3 * z.w), w = z.w - 2 * Math.abs(dx);
  return {...z, w, x: z.x + z.w / 2 + dx - w / 2, y: lim(z.y + sh.y * H, g.m * 0.5, Math.max(g.m * 0.5, H - g.m * 0.5 - z.h))};
}
export function drawFrieze(ctx: Ctx, g: Geom, W: number, H: number): void {
  const z = friezeZone(g, W, H); if (!z || doc.kind === 'illustration') return;
  const steps = friezeSteps({label: doc.places.markerLabel, date: doc.places.markerDate}, doc.places.markers2 || []);
  if (!steps.length) return;
  const c = doc.style.colors, U = g.U, n = steps.length, d = 0.026 * U, vertical = z.h > z.w;
  const dateSize = 0.0185 * U * tScale('date'), nameSize = 0.0235 * U * tScale('dedication');
  ctx.save();
  ctx.strokeStyle = paint(c.frame); ctx.lineWidth = 0.0016 * U; ctx.lineCap = 'round';
  if (!vertical) {
    // Axe horizontal : un point par étape au centre de sa case ; la date au-dessus, le nom au-dessous
    const cw = z.w / n, ay = z.y + z.h * 0.46;
    ctx.beginPath(); ctx.moveTo(z.x + cw / 2, ay); ctx.lineTo(z.x + z.w - cw / 2, ay); ctx.stroke();
    steps.forEach((s, i) => {
      const cx = z.x + cw * (i + 0.5), maxW = cw * 0.92;
      dot(ctx, cx, ay, s.n, d);
      if (s.date) { const f = fitLabel(ctx, s.date, dateSize, maxW, {key: 'legend'}); drawText(ctx, f.t, cx, ay - d * 0.95, {size: f.size, key: 'legend', spacing: 0.08, align: 'center', color: c.text}); }
      const f = fitLabel(ctx, s.label, nameSize, maxW, {key: 'legend', italic: true});
      drawText(ctx, f.t, cx, ay + d * 0.95 + f.size * 0.85, {size: f.size, key: 'legend', italic: true, align: 'center', color: c.text});
    });
  } else {
    // Axe vertical : un point par étape à sa ligne ; la date à gauche du nom
    const rh = z.h / n, ax = z.x + d * 0.7, tx = ax + d * 1.2, maxW = z.x + z.w - tx;
    ctx.beginPath(); ctx.moveTo(ax, z.y + rh / 2); ctx.lineTo(ax, z.y + z.h - rh / 2); ctx.stroke();
    steps.forEach((s, i) => {
      const cy = z.y + rh * (i + 0.5);
      dot(ctx, ax, cy, s.n, d);
      if (s.date) { const f = fitLabel(ctx, s.date, dateSize, maxW, {key: 'legend'}); drawText(ctx, f.t, tx, cy - 0.004 * U, {size: f.size, key: 'legend', spacing: 0.08, align: 'left', color: c.text}); }
      const f = fitLabel(ctx, s.label, nameSize, maxW, {key: 'legend', italic: true});
      drawText(ctx, f.t, tx, cy + f.size * (s.date ? 1.05 : 0.35), {size: f.size, key: 'legend', italic: true, align: 'left', color: c.text});
    });
  }
  ctx.restore();
  if (ui.journal) journal.box(ctx, 'legend', z.x, z.y, z.x + z.w, z.y + z.h);
}
