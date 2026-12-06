/* City Map Studio — Calques personnels (#187, lot 21) : zones teintées (un quartier dessiné au doigt ou choisi par son nom) et annotations
 * (flèches à main levée, mots manuscrits). Tout est en latitudes et longitudes : les calques suivent le cadrage, l'orientation, la
 * perspective, le format. Dessinés dans la passe « over » (aperçu, export, Worker), sur la carte et sous les repères. */
import {project, type Rect} from '../core/geo/geo.js';
import {doc} from '../core/scene.js';
import {FONTS} from '../content/config.js';
import {Ctx, MapView} from './poster-types.js';
import {hexA} from './poster-paint.js';
import {mapColors} from './night-city.js';

type PlaceZone = (typeof doc.places.zones)[number]; type PlaceNote = (typeof doc.places.notes)[number];

/** Police des mots manuscrits : Courgette (ronde et lisible) */
export const NOTE_FONT = 'courgette';
const INK = {marker: 'marker', water: 'water', park: 'park', 'road-major': 'roadMajor', frame: 'frame', text: 'text'} as const;
/** Encre d'un calque personnel : une couleur du thème (la carte « Ville la nuit » prête la sienne à l'eau et aux parcs) */
export function personalInk(k: keyof typeof INK | 'custom', ink?: string): string {
  if (k === 'custom') return ink || doc.style.colors.marker;
  const key = INK[k];
  return key === 'water' || key === 'park' ? mapColors()[key] : doc.style.colors[key];
}
/** Contour (latitudes, longitudes) projeté dans le cadre */
const toPx = (pts: readonly (readonly [number, number])[], r: Rect, view: MapView) => pts.map(([la, lo]) => project(la, lo, r, view));

/** Style effectif d'une zone : ses propres réglages, sinon les réglages communs */
export const zoneLook = (z: PlaceZone) => { const st = doc.style.zoneStyle;
  return {color: z.color ?? st.color, ink: z.ink, alpha: z.alpha ?? st.alpha, outline: z.outline ?? st.outline, treatment: z.treatment ?? 'fill'}; };
/** Style effectif d'une annotation */
export const noteLook = (n: PlaceNote) => { const st = doc.style.noteStyle; return {color: n.color ?? st.color, ink: n.ink, size: n.size ?? st.size,
  width: n.width ?? 1, dash: n.dash ?? 'solid', head: n.head ?? 'open', curve: n.curve ?? 'curved'}; };

/** Zones teintées : aplat translucide, hachures à 45° ou contour seul ; nom au centre si demandé. Les zones masquées sont absentes. */
export function drawZones(ctx: Ctx, r: Rect, view: MapView, U: number) {
  const zs = doc.places.zones; if (!zs?.length) return;
  ctx.save(); ctx.lineJoin = 'round';
  for (const z of zs) {
    if (z.hidden) continue;
    const q = toPx(z.pts, r, view); if (q.length < 3) continue;
    const st = zoneLook(z), a = hexA(personalInk(st.color, st.ink));
    const path = () => { ctx.beginPath(); q.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.closePath(); };
    if (st.treatment === 'fill') { path(); ctx.fillStyle = a(st.alpha); ctx.fill(); }
    else if (st.treatment === 'hatch') {
      const xs = q.map(p => p.x), ys = q.map(p => p.y), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), step = 0.007 * U;
      ctx.save(); path(); ctx.clip(); ctx.strokeStyle = a(Math.min(1, st.alpha + 0.3)); ctx.lineWidth = 0.0016 * U; ctx.beginPath();
      for (let o = x0 - (y1 - y0); o < x1; o += step) { ctx.moveTo(o, y1); ctx.lineTo(o + (y1 - y0), y0); }
      ctx.stroke(); ctx.restore();
    }
    if (st.outline || st.treatment === 'outline') { path(); ctx.strokeStyle = a(Math.min(1, st.alpha + 0.45)); ctx.lineWidth = (st.treatment === 'outline' ? 0.0034 : 0.0022) * U; ctx.stroke(); }
    if (z.label && z.name.trim()) {
      const F = FONTS[NOTE_FONT]!, size = 0.03 * U * (F.scale || 1), cx = q.reduce((t, p) => t + p.x, 0) / q.length, cy = q.reduce((t, p) => t + p.y, 0) / q.length;
      ctx.font = `400 ${size}px ${F.fam}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.strokeStyle = hexA(mapColors().land)(0.9); ctx.lineWidth = size * 0.22; ctx.strokeText(z.name.trim(), cx, cy);
      ctx.fillStyle = personalInk(st.color, st.ink); ctx.fillText(z.name.trim(), cx, cy);
    }
  }
  ctx.restore();
}

/** Flèche à main levée de A vers B : légère courbe (à droite du sens de marche), pointe ouverte, détourage de papier */
export function arrowPath(A: {x: number; y: number}, B: {x: number; y: number}, head: number, k = 0.16) {
  const dx = B.x - A.x, dy = B.y - A.y, L = Math.hypot(dx, dy) || 1;
  const C = {x: (A.x + B.x) / 2 - dy * k, y: (A.y + B.y) / 2 + dx * k};   // point de contrôle de la courbe
  const tx = B.x - C.x, ty = B.y - C.y, tl = Math.hypot(tx, ty) || 1, h = Math.min(head, L * 0.4), a = 0.48;
  const ang = Math.atan2(ty / tl, tx / tl);
  const wing = (s: number) => ({x: B.x - h * Math.cos(ang + s * a), y: B.y - h * Math.sin(ang + s * a)});
  return {C, left: wing(1), right: wing(-1)};
}
/** Annotations : flèches et mots, à l'encre choisie, détourés de la couleur de la terre */
export function drawNotes(ctx: Ctx, r: Rect, view: MapView, U: number) {
  const ns = doc.places.notes; if (!ns?.length) return;
  const halo = mapColors().land;
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const n of ns) {
    if (n.hidden) continue;
    const st = noteLook(n), ink = personalInk(st.color, st.ink), k = st.size;
    const A = project(n.a.lat, n.a.lon, r, view);
    if (n.kind === 'arrow' && n.b) {
      const B = project(n.b.lat, n.b.lon, r, view), w = 0.0032 * U * k * st.width, p = arrowPath(A, B, 0.024 * U * k, st.curve === 'straight' ? 0 : 0.16);
      const dash = st.dash === 'dashed' ? [w * 3.2, w * 2.2] : st.dash === 'dotted' ? [0.1, w * 2.2] : [];
      const body = () => { ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.quadraticCurveTo(p.C.x, p.C.y, B.x, B.y); };
      const wings = () => { ctx.beginPath(); ctx.moveTo(p.left.x, p.left.y); ctx.lineTo(B.x, B.y); ctx.lineTo(p.right.x, p.right.y); if (st.head === 'filled') ctx.closePath(); };
      const draw = (col: string, lw: number, fill: boolean) => {
        ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = lw; ctx.setLineDash(dash); body(); ctx.stroke();
        if (st.head !== 'none') { ctx.setLineDash([]); wings(); ctx.stroke(); if (fill && st.head === 'filled') ctx.fill(); }
      };
      draw(hexA(halo)(0.85), w + 0.004 * U, true); draw(ink, w, true);
      ctx.setLineDash([]);
    } else if (n.kind === 'word' && n.text.trim()) {
      const F = FONTS[NOTE_FONT]!, size = 0.034 * U * k * (F.scale || 1);
      ctx.save(); ctx.translate(A.x, A.y); ctx.rotate(-0.06);   // écrit à la main : à peine penché
      ctx.font = `400 ${size}px ${F.fam}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.strokeStyle = hexA(halo)(0.9); ctx.lineWidth = size * 0.22; ctx.strokeText(n.text.trim(), 0, 0);
      ctx.fillStyle = ink; ctx.fillText(n.text.trim(), 0, 0); ctx.restore();
    }
  }
  ctx.restore();
}
