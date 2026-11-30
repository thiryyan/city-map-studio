/* City Map Studio — Décor du gabarit « Carte postale » (#140) : filet de séparation, timbre dentelé, cachet de la poste avec ses ondes
 * et lignes d'adresse. Dessiné d'après les zones `aux.*` du gabarit (src/content/layouts/postcard.ts) ; le texte est celui du cartouche. */
import type {Geom} from '../core/geo/geo.js';
import type {Ctx} from './poster-types.js';
import {doc} from '../core/scene.js';
import {hexA, paint} from './poster-paint.js';

export function drawPostcard(ctx: Ctx, g: Geom): void {
  const a = g.aux, c = doc.style.colors, U = g.U;
  if (!a) return;
  ctx.save(); ctx.strokeStyle = paint(c.frame); ctx.lineCap = 'round';
  const d = a.divider; if (d) { ctx.lineWidth = 0.0014 * U; ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x + d.w, d.y + d.h); ctx.stroke(); }
  const s = a.stamp; if (s) {   // timbre : bord dentelé (tirets), puis un filet à l'intérieur
    ctx.lineWidth = 0.004 * U; ctx.setLineDash([0.006 * U, 0.006 * U]); ctx.strokeRect(s.x, s.y, s.w, s.h); ctx.setLineDash([]);
    const i = 0.014 * U; ctx.lineWidth = 0.0012 * U; ctx.strokeRect(s.x + i, s.y + i, s.w - 2 * i, s.h - 2 * i);
  }
  const p = a.postmark; if (p) {   // cachet : deux cercles et quatre ondes qui filent sur le timbre
    const cx = p.x + p.w / 2, cy = p.y + p.h / 2, R = p.w / 2;
    ctx.lineWidth = 0.0016 * U; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 2 * Math.PI); ctx.stroke();
    ctx.lineWidth = 0.001 * U; ctx.beginPath(); ctx.arc(cx, cy, R * 0.78, 0, 2 * Math.PI); ctx.stroke();
    const x0 = cx + R, x1 = s ? s.x + s.w : x0 + 0.1 * U, amp = 0.004 * U, step = 0.012 * U;
    ctx.lineWidth = 0.0013 * U;
    for (let k = 0; k < 4; k++) {
      const y = cy - 1.5 * step + k * step; ctx.beginPath(); ctx.moveTo(x0, y);
      for (let x = x0; x <= x1; x += 0.004 * U) ctx.lineTo(x, y + amp * Math.sin((x - x0) / (0.012 * U) * Math.PI));
      ctx.stroke();
    }
  }
  const r = a.rules; if (r) {   // lignes d'adresse
    ctx.strokeStyle = hexA(c.text)(0.4); ctx.lineWidth = 0.0012 * U;
    for (let k = 1; k <= 3; k++) { const y = r.y + r.h * k / 3; ctx.beginPath(); ctx.moveTo(r.x, y); ctx.lineTo(r.x + r.w, y); ctx.stroke(); }
  }
  ctx.restore();
}
