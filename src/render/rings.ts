/* City Map Studio — Ondes de distance (#187, lot 17) : cercles concentriques autour du repère principal (500 m, 1 km…), chacun avec sa
 * distance. Le pas est un nombre rond choisi pour que la dernière onde tienne dans le cadre ; les cercles sont des cercles géographiques
 * (points à distance fixe du repère) projetés comme la carte : ils suivent l'orientation et la perspective. Tracés sous le repère, dans
 * la découpe de la carte. */
import {D2R, project, type Rect} from '../core/geo/geo.js';
import {doc} from '../core/scene.js';
import {Ctx, MapView} from './poster-types.js';
import {metersPerPx, NICE_M} from './poster-ornaments.js';
import {hexA} from './poster-paint.js';
import {mapColors} from './night-city.js';

/** Part de la demi-dimension la plus courte du cadre occupée par la dernière onde */
export const RINGS_REACH = 0.85;
/** Pas des ondes (m) : le plus grand nombre rond dont n ondes tiennent dans le cadre */
export function ringStep(r: Rect, view: MapView, n: number) {
  const max = Math.min(r.w, r.h) / 2 * RINGS_REACH * metersPerPx(view, r.w) / n;
  return NICE_M.filter(m => m <= max).pop() || NICE_M[0];
}
/** Distance lisible : « 500 m », « 1 km », « 2,5 km » */
export const ringLabel = (m: number) => m >= 1000 ? `${m / 1000} km`.replace('.', ',') : `${m} m`;
/** Points d'un cercle géographique de rayon m (m) autour de (lat, lon), projetés dans le cadre */
export function ringPath(lat: number, lon: number, m: number, r: Rect, view: MapView, steps = 96) {
  const dLat = m / 111320, dLon = m / (111320 * Math.cos(lat * D2R));
  return Array.from({length: steps}, (_, i) => { const a = i / steps * 2 * Math.PI; return project(lat + dLat * Math.cos(a), lon + dLon * Math.sin(a), r, view); });
}
/** Ondes autour du repère de la vue : traits fins à la couleur du repère, distances sur le haut de chaque cercle */
export function drawRings(ctx: Ctx, r: Rect, view: MapView, U: number) {
  const o = doc.style.rings; if (!o?.on) return;
  const n = o.count, step = ringStep(r, view, n), ink = doc.style.colors.marker, a = hexA(ink), halo = mapColors().land, {lat, lon} = view.marker;
  ctx.save(); ctx.lineWidth = 0.0018 * U; ctx.lineJoin = 'round';
  for (let i = 1; i <= n; i++) {
    const q = ringPath(lat, lon, step * i, r, view); ctx.strokeStyle = a(0.9 - 0.45 * (i - 1) / Math.max(1, n - 1));
    if (o.dash) ctx.setLineDash([0.008 * U, 0.006 * U]);
    ctx.beginPath(); q.forEach((p, j) => j ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.closePath(); ctx.stroke();
  }
  ctx.setLineDash([]);
  if (o.labels) {
    ctx.font = `600 ${0.012 * U}px Montserrat, Arial, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    for (let i = 1; i <= n; i++) {
      const t = ringLabel(step * i), p = project(lat + step * i / 111320, lon, r, view);   // au nord du repère : haut du cercle sans orientation
      ctx.lineWidth = 0.005 * U; ctx.strokeStyle = halo; ctx.strokeText(t, p.x, p.y); ctx.fillStyle = ink; ctx.fillText(t, p.x, p.y);
    }
  }
  ctx.restore();
}
