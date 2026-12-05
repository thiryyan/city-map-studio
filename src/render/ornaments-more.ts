/* City Map Studio — Ornements cartographiques (#187, lot 15) : quatre styles de rose des vents, bordure graduée en minutes d'arc,
 * cartouche ancien (titre et coordonnées dans un cadre à enroulements), légende automatique des calques affichés. Dessinés sur la
 * carte (sous sa découpe), sous les repères, comme l'échelle et la rose d'origine (poster-ornaments.ts). */
import {placeCoordText, project, textLine, unproject, type Rect} from '../core/geo/geo.js';
import {doc} from '../core/scene.js';
import {extraColors, layerColors} from './layer-paint.js';
import {FERRY_INK, fxInk} from './vectors.js';
import {hexA, paint} from './poster-paint.js';
import {drawText} from './poster-text.js';
import {mapColors} from './night-city.js';
import type {Ctx, MapView} from './poster-types.js';

/** Plaque de papier semi-opaque (lisible sur la carte) */
const plate = (ctx: Ctx, x: number, y: number, w: number, h: number) => { ctx.save(); ctx.fillStyle = hexA(doc.style.colors.paper)(0.86); ctx.fillRect(x, y, w, h); ctx.restore(); };

// ---------- Roses des vents ----------
/** Pointe en losange de (x, y) vers l'angle a (0 : nord), longueur l, demi-largeur w ; moitié droite à l'encre, gauche au papier */
function point(ctx: Ctx, x: number, y: number, a: number, l: number, w: number, ink: string | CanvasGradient, paper: string) {
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.sin(a) * l, y - Math.cos(a) * l);
    ctx.lineTo(x + Math.sin(a + s * Math.PI / 2) * w, y - Math.cos(a + s * Math.PI / 2) * w); ctx.closePath(); ctx.fillStyle = s > 0 ? ink : paper; ctx.fill(); ctx.stroke(); }
}
/** Rose « Ancienne » : trente-deux aires (cardinales, intercardinales, quarts), double couronne, fleur de lys au nord. Repère droit (déjà tourné) */
export function compassOld(ctx: Ctx, x: number, y: number, R: number, U: number) {
  const c = doc.style.colors, ink = paint(c.text);
  ctx.fillStyle = hexA(c.paper)(0.86); ctx.beginPath(); ctx.arc(x, y, R * 1.45, 0, 7); ctx.fill();
  ctx.strokeStyle = ink; ctx.lineWidth = 0.0008 * U; ctx.lineJoin = 'round';
  for (const k of [1.2, 1.3]) { ctx.beginPath(); ctx.arc(x, y, R * k, 0, 7); ctx.stroke(); }
  for (let k = 0; k < 64; k++) { const a = k * Math.PI / 32, q = k % 2 ? 1.25 : 1.2; ctx.beginPath(); ctx.moveTo(x + Math.sin(a) * R * q, y - Math.cos(a) * R * q); ctx.lineTo(x + Math.sin(a) * R * 1.3, y - Math.cos(a) * R * 1.3); ctx.stroke(); }
  for (let k = 0; k < 32; k++) { const a = k * Math.PI / 16; if (k % 2) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.sin(a) * R * 0.62, y - Math.cos(a) * R * 0.62); ctx.stroke(); } }
  for (const k of [2, 6, 10, 14]) point(ctx, x, y, k * Math.PI / 8, R * 0.72, R * 0.1, ink, c.paper);
  for (const k of [1, 3, 5, 7]) point(ctx, x, y, k * Math.PI / 4, R * 0.86, R * 0.12, ink, c.paper);
  for (const k of [0, 2, 4, 6]) point(ctx, x, y, k * Math.PI / 4, k ? R * 1.12 : R * 0.95, R * 0.16, ink, c.paper);
  ctx.beginPath(); ctx.arc(x, y, R * 0.08, 0, 7); ctx.fillStyle = c.paper; ctx.fill(); ctx.stroke();
  // fleur de lys au-dessus de la pointe du nord : pétale central et deux pétales recourbés, bandeau
  const t = y - R * 0.95, s = R * 0.22; ctx.fillStyle = ink; ctx.beginPath();
  ctx.moveTo(x, t - s * 1.5); ctx.quadraticCurveTo(x + s * 0.5, t - s * 0.6, x, t); ctx.quadraticCurveTo(x - s * 0.5, t - s * 0.6, x, t - s * 1.5);
  for (const d of [-1, 1]) { ctx.moveTo(x, t - s * 0.2); ctx.bezierCurveTo(x + d * s * 0.9, t - s * 1.3, x + d * s * 1.4, t - s * 0.3, x + d * s * 0.7, t + s * 0.05); ctx.quadraticCurveTo(x + d * s * 0.6, t - s * 0.35, x, t - s * 0.2); }
  ctx.fill(); ctx.fillRect(x - s * 0.55, t - s * 0.05, s * 1.1, s * 0.18);
}
/** Rose « Minimale » : un cercle fin, une flèche du nord, quatre traits */
export function compassMin(ctx: Ctx, x: number, y: number, R: number, U: number) {
  const c = doc.style.colors, ink = paint(c.text);
  ctx.fillStyle = hexA(c.paper)(0.86); ctx.beginPath(); ctx.arc(x, y, R * 1.05, 0, 7); ctx.fill();
  ctx.strokeStyle = ink; ctx.lineWidth = 0.0007 * U; ctx.beginPath(); ctx.arc(x, y, R * 0.78, 0, 7); ctx.stroke();
  ctx.beginPath(); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; ctx.moveTo(x + Math.sin(a) * R * 0.66, y - Math.cos(a) * R * 0.66); ctx.lineTo(x + Math.sin(a) * R * 0.9, y - Math.cos(a) * R * 0.9); } ctx.stroke();
  ctx.fillStyle = ink; ctx.beginPath(); ctx.moveTo(x, y - R * 0.62); ctx.lineTo(x + R * 0.16, y + R * 0.3); ctx.lineTo(x, y + R * 0.16); ctx.lineTo(x - R * 0.16, y + R * 0.3); ctx.closePath(); ctx.fill();
}
/** Rose « Étoile » : étoile à quatre branches effilées, diagonales courtes, cœur en losange */
export function compassStar(ctx: Ctx, x: number, y: number, R: number, U: number) {
  const c = doc.style.colors, ink = paint(c.text);
  ctx.fillStyle = hexA(c.paper)(0.86); ctx.beginPath(); ctx.arc(x, y, R * 1.25, 0, 7); ctx.fill();
  ctx.strokeStyle = ink; ctx.lineWidth = 0.0008 * U; ctx.lineJoin = 'miter';
  for (const k of [1, 3, 5, 7]) point(ctx, x, y, k * Math.PI / 4, R * 0.5, R * 0.07, ink, c.paper);
  for (const k of [0, 2, 4, 6]) point(ctx, x, y, k * Math.PI / 4, R * 1.15, R * 0.13, ink, c.paper);
  ctx.beginPath(); ctx.arc(x, y, R * 0.36, 0, 7); ctx.stroke();
}

// ---------- Bordure graduée ----------
/** Pas des graduations (minutes d'arc) : valeurs et cases alternées */
const NEAT_MIN = [0.25, 0.5, 1, 2, 5, 10, 15, 30, 60, 120];
const minText = (v: number, pos: string, neg: string) => { const a = Math.abs(v), d = Math.floor(a + 1e-9), m = Math.round((a - d) * 60 * 100) / 100;
  return `${d}°${String(m).replace('.', ',').padStart(2, '0')}′${v >= 0 ? pos : neg}`; };
/** Bordure de la carte en cases noires et blanches d'une subdivision de minute d'arc, valeurs aux pas ronds (cadre rectangulaire, carte non
 *  tournée et à plat). Renvoie false si la carte ne s'y prête pas. */
export function drawNeatline(ctx: Ctx, r: Rect, view: MapView, U: number): boolean {
  if (r.shape || view.bearing || view.pitch) return false;
  const nw = unproject(r.x, r.y, r, view), se = unproject(r.x + r.w, r.y + r.h, r, view), span = (se.lon - nw.lon) * 60;
  const step = NEAT_MIN.find(s => span / s <= 5) || 120, sub = step / (step >= 2 && step % 5 === 0 ? 5 : 4), c = doc.style.colors, ink = paint(c.text), bw = 0.007 * U, fs = 0.0088 * U;
  const xs = (a: number) => project(view.center.lat, a, r, view).x, ys = (a: number) => project(a, view.center.lon, r, view).y;
  ctx.save(); ctx.fillStyle = c.paper; ctx.fillRect(r.x, r.y, r.w, bw); ctx.fillRect(r.x, r.y + r.h - bw, r.w, bw); ctx.fillRect(r.x, r.y, bw, r.h); ctx.fillRect(r.x + r.w - bw, r.y, bw, r.h);
  ctx.fillStyle = ink;
  const cells = (a0: number, a1: number, at: (v: number) => number, put: (p: number, q: number) => void) => {
    const d = sub / 60; for (let v = Math.floor(Math.min(a0, a1) / d) * d, i = Math.round(v / d); v < Math.max(a0, a1); v += d, i++) if (i % 2 === 0) put(at(v), at(v + d)); };
  cells(nw.lon, se.lon, xs, (p, q) => { ctx.fillRect(p, r.y, q - p, bw); ctx.fillRect(p, r.y + r.h - bw, q - p, bw); });
  cells(se.lat, nw.lat, ys, (p, q) => { ctx.fillRect(r.x, q, bw, p - q); ctx.fillRect(r.x + r.w - bw, q, bw, p - q); });
  ctx.strokeStyle = ink; ctx.lineWidth = 0.0008 * U; ctx.strokeRect(r.x + bw, r.y + bw, r.w - 2 * bw, r.h - 2 * bw); ctx.strokeRect(r.x + 0.0004 * U, r.y + 0.0004 * U, r.w - 0.0008 * U, r.h - 0.0008 * U); ctx.restore();
  const deg = step / 60;
  for (let v = Math.ceil(nw.lon / deg) * deg; v < se.lon; v += deg) { const x = xs(v); if (x < r.x + 0.05 * U || x > r.x + r.w - 0.05 * U) continue;
    plate(ctx, x - fs * 2.4, r.y + bw + 0.002 * U, fs * 4.8, fs * 1.35);
    drawText(ctx, minText(v, 'E', 'O'), x, r.y + bw + fs * 1.15, {size: fs, align: 'center', color: c.text}); }
  for (let v = Math.ceil(se.lat / deg) * deg; v < nw.lat; v += deg) { const y = ys(v); if (y < r.y + 0.05 * U || y > r.y + r.h - 0.05 * U) continue;
    ctx.save(); ctx.translate(r.x + bw + fs * 1.1, y); ctx.rotate(-Math.PI / 2); plate(ctx, -fs * 2.4, -fs * 1.0, fs * 4.8, fs * 1.35);
    drawText(ctx, minText(v, 'N', 'S'), 0, 0, {size: fs, align: 'center', color: c.text}); ctx.restore(); }
  return true;
}

// ---------- Cartouche ancien ----------
/** Position du cartouche (en bas à droite ; centré en bas d'un cercle ; pas sur un cœur) : centre et taille */
export function cartoucheBox(r: Rect, U: number): {x: number; y: number; w: number; h: number} | null {
  const w = Math.min(0.34 * U, r.w * 0.5), h = 0.074 * U;
  if (r.shape === 'heart') return null;
  if (r.shape === 'circle') return {x: r.x + r.w / 2, y: r.y + r.h * 0.72, w: Math.min(w, r.w * 0.42), h};
  return {x: r.x + r.w - 0.03 * U - w / 2, y: r.y + r.h - 0.03 * U - h / 2 - (doc.style.ornaments?.neatline ? 0.008 * U : 0), w, h};
}
/** Cartouche ancien : cadre double à coins rentrants, enroulements aux deux bouts, titre en capitales espacées et coordonnées en italique */
export function drawOldCartouche(ctx: Ctx, r: Rect, view: MapView, U: number) {
  const b = cartoucheBox(r, U); if (!b) return;
  const c = doc.style.colors, ink = paint(c.text), {x, y, w, h} = b, x0 = x - w / 2, y0 = y - h / 2, k = h * 0.18;
  const frame = (o: number) => { ctx.beginPath(); ctx.moveTo(x0 + k + o, y0 + o); ctx.lineTo(x0 + w - k - o, y0 + o); ctx.arc(x0 + w - o, y0 + o, k, Math.PI, Math.PI / 2, true);
    ctx.lineTo(x0 + w - o, y0 + h - k - o); ctx.arc(x0 + w - o, y0 + h - o, k, -Math.PI / 2, Math.PI, true); ctx.lineTo(x0 + k + o, y0 + h - o);
    ctx.arc(x0 + o, y0 + h - o, k, 0, -Math.PI / 2, true); ctx.lineTo(x0 + o, y0 + k + o); ctx.arc(x0 + o, y0 + o, k, Math.PI / 2, 0, true); ctx.closePath(); };
  ctx.save(); frame(0); ctx.fillStyle = hexA(c.paper)(0.92); ctx.fill();
  ctx.strokeStyle = ink; ctx.lineWidth = 0.0016 * U; ctx.stroke(); ctx.lineWidth = 0.0007 * U; frame(h * 0.09); ctx.stroke();
  // enroulements : volute à chaque bout, à mi-hauteur
  for (const d of [-1, 1]) { const ex = x + d * (w / 2 + h * 0.02), r0 = h * 0.16;
    ctx.beginPath(); for (let t = 0; t <= Math.PI * 3.2; t += 0.12) { const rr = r0 * (1 - t / (Math.PI * 3.6)), px = ex + d * (r0 + Math.cos(t) * rr) * 0.9, py = y + Math.sin(t) * rr * d; t ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
    ctx.fillStyle = hexA(c.paper)(0.92); ctx.fill(); ctx.stroke(); }
  ctx.restore();
  const title = textLine('title') || textLine('subtitle'), co = placeCoordText(view.marker);
  drawText(ctx, title, x, y - h * 0.04, {size: 0.019 * U, spacing: 0.14, upper: true, role: 'title', align: 'center', color: c.text, maxW: w * 0.8});
  drawText(ctx, co, x, y + h * 0.3, {size: 0.0105 * U, italic: true, align: 'center', color: c.text, maxW: w * 0.8});
  // filets de part et d'autre des coordonnées
  ctx.save(); ctx.strokeStyle = ink; ctx.lineWidth = 0.0006 * U; ctx.beginPath(); ctx.moveTo(x - w * 0.34, y + h * 0.12); ctx.lineTo(x + w * 0.34, y + h * 0.12); ctx.stroke(); ctx.restore();
}

// ---------- Légende des calques ----------
/** Calques affichés, dans l'ordre de la légende : clé, nom, couleur, tracé (aplat ou trait, plein ou pointillé) */
export function legendRows(): {k: string; name: string; color: string; line?: boolean; dash?: boolean}[] {
  const s = doc.style, m = mapColors(), c = layerColors(m, s.layerTone), x = extraColors(m, s.layerTone, h => fxInk(h, 0.35)), l = s.layers;
  return [
    {k: 'water', name: 'Eau', color: c.water},
    l.parks && {k: 'parks', name: 'Parcs', color: c.park},
    l.nature && {k: 'nature', name: 'Nature', color: x.nature},
    l.buildings && {k: 'buildings', name: 'Bâtiments', color: c.building},
    {k: 'roads', name: 'Rues', color: c.roadMajor, line: true},
    l.rail && {k: 'rail', name: 'Voies ferrées', color: c.rail, line: true},
    l.transit && {k: 'transit', name: 'Métro et tramway', color: x.transit, line: true},
    l.ferry && {k: 'ferry', name: 'Ferries', color: fxInk(c.water, FERRY_INK), line: true, dash: true},
  ].filter(Boolean) as ReturnType<typeof legendRows>;
}
/** Position de la légende (coin haut gauche ; plus bas dans l'arche ; à gauche du milieu d'un cercle ; lobe gauche d'un cœur) */
export function legendBox(r: Rect, U: number, n: number) {
  const lh = 0.017 * U, w = 0.15 * U, h = n * lh + 0.014 * U, m = 0.03 * U + (doc.style.ornaments?.neatline ? 0.024 * U : 0);
  const x = r.shape === 'circle' ? r.x + r.w * 0.1 : r.shape === 'heart' ? r.x + r.w * 0.12 : r.x + m;
  const y = r.shape === 'circle' ? r.y + r.h / 2 - h / 2 : r.shape === 'heart' ? r.y + r.h * 0.24 : r.shape === 'arch' ? r.y + r.w * 0.42 : r.y + m;
  return {x, y, w, h, lh};
}
export function drawLegend(ctx: Ctx, r: Rect, U: number) {
  const rows = legendRows(), b = legendBox(r, U, rows.length), c = doc.style.colors, fs = 0.0098 * U, sw = 0.022 * U;
  plate(ctx, b.x, b.y, b.w, b.h);
  ctx.save(); ctx.strokeStyle = paint(c.text); ctx.lineWidth = 0.0006 * U; ctx.strokeRect(b.x, b.y, b.w, b.h); ctx.restore();
  rows.forEach((row, i) => {
    const y = b.y + 0.007 * U + i * b.lh + b.lh / 2, x = b.x + 0.01 * U;
    ctx.save();
    if (row.line) { ctx.strokeStyle = row.color; ctx.lineWidth = 0.0035 * U; ctx.lineCap = 'round'; if (row.dash) ctx.setLineDash([0.004 * U, 0.003 * U]);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + sw, y); ctx.stroke(); }
    else { ctx.fillStyle = row.color; ctx.fillRect(x, y - b.lh * 0.3, sw, b.lh * 0.6); ctx.strokeStyle = hexA(c.text)(0.35); ctx.lineWidth = 0.0005 * U; ctx.strokeRect(x, y - b.lh * 0.3, sw, b.lh * 0.6); }
    ctx.restore();
    drawText(ctx, row.name, x + sw + 0.008 * U, y + fs * 0.36, {size: fs, align: 'left', color: c.text});
  });
}
