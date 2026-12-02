/* City Map Studio — Tracé manuel (Horizon 5, lot 2, #167) : calculs purs, sans DOM ni état global (testés sous Node, tests/node/route-draw.test.ts).
 *   · simplification de Douglas-Peucker (un seul code : l'import GPX, le lien partagé et le tracé dessiné) ;
 *   · conversion Catmull-Rom centripète → courbes de Bézier cubiques (au rendu, en pixels : aucune poignée n'est stockée) ;
 *   · édition des points (ajout, déplacement, retrait) : insertion au plus près du segment, jamais en bout par erreur. */
export type LatLng = [number, number];
export interface Px { x: number; y: number }
/** Segment de Bézier cubique : points de contrôle puis point d'arrivée */
export interface Cubic { c1: Px; c2: Px; to: Px }

/** Points d'un tracé dessiné au plus (le budget du lien partagé : 400 points, dossier § 9) */
export const DRAWN_MAX = 400;
/** Points d'un itinéraire gardés dans un lien partagé : au-delà, simplifié puis, à défaut, omis */
export const SHARE_MAX_POINTS = 400;

/** Simplification de Douglas-Peucker (tolérance en degrés) : garde les extrémités, ne dépasse jamais `tol` d'écart */
export function simplify(pts: LatLng[], tol: number): LatLng[] {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const stack: [number, number][] = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!; let md = 0, mi = -1;
    const [y1, x1] = pts[a], [y2, x2] = pts[b], dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1e-12;
    for (let i = a + 1; i < b; i++) { const d = Math.abs(dy * pts[i][1] - dx * pts[i][0] + x2 * y1 - y2 * x1) / L; if (d > md) { md = d; mi = i; } }
    if (md > tol && mi > 0) { keep[mi] = 1; stack.push([a, mi], [mi, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}
/** Au plus `max` points : tolérance doublée jusqu'à y tenir ; `null` si la simplification n'y arrive pas (le tracé est alors omis du lien) */
export function simplifyTo(pts: LatLng[], max: number, tol0 = 0.00002): LatLng[] | null {
  if (pts.length <= max) return pts;
  let out = pts, tol = tol0;
  for (let i = 0; i < 24 && out.length > max; i++) { out = simplify(pts, tol); tol *= 2; }   // toujours depuis les points d'origine : pas d'erreur cumulée
  return out.length <= max ? out : null;
}

/** Catmull-Rom centripète (α = 0,5) → Bézier cubiques, en pixels. Passe par chaque point ; sans boucle ni dépassement sur des points
 *  serrés (la forme uniforme en fait). Points confondus ignorés ; deux points : un seul segment droit (poignées au tiers). */
export function catmullRomToBezier(input: Px[], alpha = 0.5): Cubic[] {
  const p: Px[] = []; for (const q of input) { const l = p[p.length - 1]; if (!l || Math.hypot(q.x - l.x, q.y - l.y) > 1e-6) p.push(q); }
  const n = p.length; if (n < 2) return [];
  const out: Cubic[] = [];
  for (let i = 0; i < n - 1; i++) {
    const p0 = p[Math.max(0, i - 1)], p1 = p[i], p2 = p[i + 1], p3 = p[Math.min(n - 1, i + 2)];
    // Extrémités : point fantôme symétrique (la tangente de départ suit le premier segment)
    const a = i === 0 ? {x: 2 * p1.x - p2.x, y: 2 * p1.y - p2.y} : p0, d = i === n - 2 ? {x: 2 * p2.x - p1.x, y: 2 * p2.y - p1.y} : p3;
    const d1 = Math.pow(Math.hypot(p1.x - a.x, p1.y - a.y), alpha), d2 = Math.pow(Math.hypot(p2.x - p1.x, p2.y - p1.y), alpha), d3 = Math.pow(Math.hypot(d.x - p2.x, d.y - p2.y), alpha);
    const d1s = d1 * d1, d2s = d2 * d2, d3s = d3 * d3;
    // Points de contrôle (conversion usuelle de la forme centripète, avec garde contre les distances nulles)
    const c1 = d1 > 1e-9
      ? {x: (d1s * p2.x - d2s * a.x + (2 * d1s + 3 * d1 * d2 + d2s) * p1.x) / (3 * d1 * (d1 + d2)), y: (d1s * p2.y - d2s * a.y + (2 * d1s + 3 * d1 * d2 + d2s) * p1.y) / (3 * d1 * (d1 + d2))}
      : {x: p1.x + (p2.x - p1.x) / 3, y: p1.y + (p2.y - p1.y) / 3};
    const c2 = d3 > 1e-9
      ? {x: (d3s * p1.x - d2s * d.x + (2 * d3s + 3 * d3 * d2 + d2s) * p2.x) / (3 * d3 * (d3 + d2)), y: (d3s * p1.y - d2s * d.y + (2 * d3s + 3 * d3 * d2 + d2s) * p2.y) / (3 * d3 * (d3 + d2))}
      : {x: p2.x - (p2.x - p1.x) / 3, y: p2.y - (p2.y - p1.y) / 3};
    out.push({c1, c2, to: p2});
  }
  return out;
}
/** Distance d'un point à un segment [a, b] (pixels) */
export function distToSegment(p: Px, a: Px, b: Px): number {
  const dx = b.x - a.x, dy = b.y - a.y, L2 = dx * dx + dy * dy;
  const t = L2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / L2)) : 0;
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}
/** Indice du point (pixels) le plus proche de `p` à moins de `r`, sinon −1 */
export function hitVertex(p: Px, pts: Px[], r: number): number {
  let best = -1, bd = r;
  for (let i = 0; i < pts.length; i++) { const d = Math.hypot(p.x - pts[i].x, p.y - pts[i].y); if (d <= bd) { bd = d; best = i; } }
  return best;
}
/** Où insérer un point touché en `p` : après le dernier point par défaut (le tracé se prolonge) ; si `p` est plus près d'un segment
 *  intérieur que de `near` pixels, le point s'y insère (entre ses deux voisins). Renvoie l'indice d'insertion. */
export function insertIndex(p: Px, pts: Px[], near: number): number {
  let best = pts.length, bd = near;
  for (let i = 0; i < pts.length - 1; i++) { const d = distToSegment(p, pts[i], pts[i + 1]); if (d < bd) { bd = d; best = i + 1; } }
  return best;
}

/** Tracé dessiné de départ ou prolongé : points [lat, lon] arrondis à 6 décimales (≈ 0,1 m) */
export const round6 = (a: number): number => Math.round(a * 1e6) / 1e6;
export const toPt = (lat: number, lon: number): LatLng => [round6(lat), round6(lon)];
/** Points après ajout en `at` (jamais au-delà de DRAWN_MAX : `null` si plein) */
export function withPoint(pts: LatLng[], at: number, p: LatLng): LatLng[] | null {
  if (pts.length >= DRAWN_MAX) return null;
  const a = pts.slice(); a.splice(Math.max(0, Math.min(a.length, at)), 0, p); return a;
}
/** Points après déplacement du point `i` */
export const withMoved = (pts: LatLng[], i: number, p: LatLng): LatLng[] => pts.map((q, k) => (k === i ? p : q));
/** Points après retrait du point `i` */
export const withoutPoint = (pts: LatLng[], i: number): LatLng[] => pts.filter((_, k) => k !== i);
