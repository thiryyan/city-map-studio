/* City Map Studio — Ondes de distance (#187, lot 17) : cercles concentriques autour du repère principal (500 m, 1 km…), chacun avec sa
 * distance. Espacement au choix : automatique (le pas est un nombre rond choisi pour que la dernière onde tienne dans le cadre), pas fixe,
 * progressif (le double à chaque onde), temps de marche (5 km/h) ou distances saisies ; étiquettes au haut du cercle, le long de l'arc ou
 * à un angle libre ; épaisseur, profil d'opacité, remplissage et onde mise en valeur. Les cercles sont des cercles géographiques
 * (points à distance fixe du repère) projetés comme la carte : ils suivent l'orientation et la perspective. Tracés sous le repère, dans
 * la découpe de la carte ; une onde plus grande que le cadre est tracée et coupée par la carte. */
import {D2R, project, type Rect} from '../core/geo/geo.js';
import {doc} from '../core/scene.js';
import {RING_WALK_KMH} from '../content/enums.js';
import {Ctx, MapView} from './poster-types.js';
import {metersPerPx, NICE_M} from './poster-ornaments.js';
import {hexA} from './poster-paint.js';
import {mapColors} from './night-city.js';
import {personalInk} from './personal-layers.js';

/** Réglages des ondes (le document : `doc.style.rings`) */
export type RingsOpts = typeof doc.style.rings;
/** Une onde : rayon (m) et texte de la distance */
export interface RingSpec { m: number; label: string }

/** Part de la demi-dimension la plus courte du cadre occupée par la dernière onde */
export const RINGS_REACH = 0.85;
/** Pas des ondes (m) : le plus grand nombre rond dont n ondes tiennent dans le cadre */
export function ringStep(r: Rect, view: MapView, n: number) {
  const max = Math.min(r.w, r.h) / 2 * RINGS_REACH * metersPerPx(view, r.w) / n;
  return NICE_M.filter(m => m <= max).pop() || NICE_M[0];
}
/** Distance lisible : « 500 m », « 1 km », « 2,5 km » */
export const ringLabel = (m: number) => m >= 1000 ? `${Math.round(m) / 1000} km`.replace('.', ',') : `${Math.round(m)} m`;
/** Nombre d'ondes tracées : le nombre de distances saisies en mode personnalisé, sinon le réglage */
export const ringCount = (o: RingsOpts) => o.mode === 'custom' ? Math.min(6, new Set(o.dists).size) : o.count;
/** Distance parcourue à pied en `min` minutes (m) */
export const walkMeters = (min: number) => min * RING_WALK_KMH * 1000 / 60;
/** Les ondes à tracer, de la plus proche à la plus lointaine, selon le mode d'espacement */
export function ringSpecs(r: Rect, view: MapView, o: RingsOpts): RingSpec[] {
  const up = (f: (i: number) => number) => Array.from({length: o.count}, (_, k) => f(k + 1));
  switch (o.mode) {
    case 'fixed': return up(i => o.step * i).map(m => ({m, label: ringLabel(m)}));
    case 'growing': return up(i => o.start * 2 ** (i - 1)).map(m => ({m, label: ringLabel(m)}));
    case 'walk': return up(i => o.walk * i).map(min => ({m: walkMeters(min), label: `${min} min`}));
    case 'custom': return [...new Set(o.dists)].sort((a, b) => a - b).slice(0, 6).map(m => ({m, label: ringLabel(m)}));
    default: { const st = ringStep(r, view, o.count); return up(i => st * i).map(m => ({m, label: ringLabel(m)})); }
  }
}
/** Point du cercle géographique de rayon m (m) à l'angle `a` (radians, 0 au nord, sens horaire), projeté dans le cadre */
export function ringPoint(lat: number, lon: number, m: number, a: number, r: Rect, view: MapView) {
  return project(lat + m / 111320 * Math.cos(a), lon + m / (111320 * Math.cos(lat * D2R)) * Math.sin(a), r, view);
}
/** Points d'un cercle géographique de rayon m (m) autour de (lat, lon), projetés dans le cadre ; le premier est au nord */
export function ringPath(lat: number, lon: number, m: number, r: Rect, view: MapView, steps = 96) {
  return Array.from({length: steps}, (_, i) => ringPoint(lat, lon, m, i / steps * 2 * Math.PI, r, view));
}
/** Places des lettres d'un texte le long d'une courbe fermée, centré sur son premier point : position et rotation de chaque lettre.
 *  `widths` : largeur de chaque lettre. Le texte se lit toujours à l'endroit : si la courbe part à l'envers au centre, on la parcourt à rebours. */
export function arcPositions(poly: readonly {x: number; y: number}[], widths: readonly number[]) {
  const n = poly.length, cum = [0]; for (let i = 0; i < n; i++) cum.push(cum[i]! + Math.hypot(poly[(i + 1) % n]!.x - poly[i]!.x, poly[(i + 1) % n]!.y - poly[i]!.y));
  const L = cum[n]!, total = widths.reduce((a, b) => a + b, 0);
  const at = (s: number) => { s = ((s % L) + L) % L; let i = 0; while (i < n - 1 && cum[i + 1]! <= s) i++;
    const a = poly[i]!, b = poly[(i + 1) % n]!, t = (s - cum[i]!) / ((cum[i + 1]! - cum[i]!) || 1); return {x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, tx: b.x - a.x, ty: b.y - a.y}; };
  const c0 = at(0), d = Math.cos(Math.atan2(c0.ty, c0.tx)) < 0 ? -1 : 1;
  let x = 0; return widths.map(w => { const p = at(d * (x + w / 2 - total / 2)); x += w; return {x: p.x, y: p.y, rot: Math.atan2(d * p.ty, d * p.tx)}; });
}
/** Écrit une distance le long de l'arc, centrée au haut du cercle, sur un liseré de la couleur de la terre */
function arcText(ctx: Ctx, text: string, poly: readonly {x: number; y: number}[], ink: string, halo: string, U: number) {
  const chars = [...text], ws = chars.map(c => ctx.measureText(c).width), pos = arcPositions(poly, ws);
  for (const [k, p] of pos.entries()) { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.lineWidth = 0.005 * U; ctx.strokeStyle = halo; ctx.strokeText(chars[k]!, 0, 0); ctx.fillStyle = ink; ctx.fillText(chars[k]!, 0, 0); ctx.restore(); }
}
/** Opacité du trait de la onde `i` (0 : la plus proche) sur `n` : profil, onde mise en valeur à part */
export function ringAlpha(o: RingsOpts, i: number, n: number) {
  const t = n > 1 ? i / (n - 1) : 0, base = o.fade === 'flat' ? 0.75 : o.fade === 'in' ? 0.45 + 0.45 * t : 0.9 - 0.45 * t;
  return o.accent > 0 ? (i + 1 === o.accent ? 1 : base * 0.7) : base;
}
/** Ondes autour du repère de la vue : traits fins à la couleur du repère, distances sur chaque cercle */
export function drawRings(ctx: Ctx, r: Rect, view: MapView, U: number) {
  const o = doc.style.rings; if (!o?.on) return;
  const specs = ringSpecs(r, view, o), n = specs.length; if (!n) return;
  const ink = personalInk(o.color, o.ink), a = hexA(ink), halo = mapColors().land, {lat, lon} = view.marker, accent = Math.round(o.accent);
  const polys = specs.map(sp => ringPath(lat, lon, sp.m, r, view, o.lblPos === 'arc' ? 240 : 96));
  const trace = (q: {x: number; y: number}[]) => { q.forEach((p, j) => j ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.closePath(); };
  ctx.save(); ctx.lineJoin = 'round';
  if (o.fill === 'tint' || o.fill === 'alt') {   // remplissage sous les traits : anneaux alternés (1re, 3e, 5e) ou teinte qui s'éclaircit vers l'extérieur
    for (let i = n - 1; i >= 0; i--) {
      ctx.beginPath(); trace(polys[i]!);
      if (o.fill === 'alt') { if (i % 2) continue; if (i > 0) trace(polys[i - 1]!); ctx.fillStyle = a(0.1); ctx.fill('evenodd'); } else { ctx.fillStyle = a(0.06); ctx.fill(); }
    }
  }
  for (let i = 0; i < n; i++) {
    const top = accent === i + 1; ctx.strokeStyle = a(ringAlpha({...o, accent}, i, n)); ctx.lineWidth = 0.0018 * U * o.width * (top ? 1.8 : 1);
    ctx.setLineDash(o.dash && !top ? [0.008 * U, 0.006 * U] : []);
    ctx.beginPath(); trace(polys[i]!); ctx.stroke();
  }
  ctx.setLineDash([]);
  if (o.labels) {
    ctx.font = `600 ${0.012 * U}px Montserrat, Arial, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    const ang = o.lblPos === 'angle' ? o.lblAngle * D2R : 0;   // 0 : au nord du repère, haut du cercle sans orientation
    specs.forEach((sp, i) => {
      const w = ctx.measureText(sp.label).width, per = polys[i]!.reduce((s, p, j, q) => s + Math.hypot(p.x - q[(j + 1) % q.length]!.x, p.y - q[(j + 1) % q.length]!.y), 0);
      if (o.lblPos === 'arc' && w < per * 0.5) { arcText(ctx, sp.label, polys[i]!, ink, halo, U); return; }
      const p = ringPoint(lat, lon, sp.m, ang, r, view);
      ctx.lineWidth = 0.005 * U; ctx.strokeStyle = halo; ctx.strokeText(sp.label, p.x, p.y); ctx.fillStyle = ink; ctx.fillText(sp.label, p.x, p.y);
    });
  }
  ctx.restore();
}
