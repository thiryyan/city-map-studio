/* City Map Studio — Guides magnétiques (Horizon 5, lot 1, #166). Calcul pur, testé sous Node (tests/node/snap.test.ts).
 * Pendant un glissement (texte, code QR ; onde au lot 2), le bloc s'aimante à des lignes de l'affiche : axes du centre de l'affiche et
 * de la zone du bloc, marges du gabarit, zone de sécurité (5 mm), bords et centres des autres éléments du journal d'emprises, axe
 * vertical du repère. Une seule source pour toutes ces cibles : elle remplace les seuils écrits en dur (axes du centre à 2 %).
 * Toutes les valeurs rendues sont des fractions de l'affiche (0 à 1) ; la tolérance (6 px d'écran) est convertie par l'appelant. */
import type {JournalEntry} from './ui-state.js';

export interface Axes { x: number[]; y: number[] }
/** Boîte en fractions de l'affiche */
export interface FBox { x1: number; y1: number; x2: number; y2: number }
export interface SnapZone {
  /** Dimensions de l'affiche dans le repère du journal (px du canevas) */
  W: number; H: number;
  /** Marge du gabarit (px) */
  margin?: number;
  /** Bande de sécurité (px, 5 mm à la taille d'impression) */
  safe?: number;
  /** Zone où vit le bloc déplacé (fractions de l'affiche) : son centre est une cible */
  area?: {x: number; y: number; w: number; h: number} | null;
  /** Éléments du journal à ignorer : le bloc déplacé lui-même */
  skip?: (e: JournalEntry) => boolean;
}

const uniq = (a: number[]) => [...new Set(a.filter(v => v >= 0 && v <= 1).map(v => Math.round(v * 1e5) / 1e5))].sort((p, q) => p - q);

/** Lignes d'aimantation de l'affiche */
export function snapTargets(journal: readonly JournalEntry[], zone: SnapZone): Axes {
  const {W, H} = zone, x = [0.5], y = [0.5];
  if (zone.area) { x.push(zone.area.x + zone.area.w / 2); y.push(zone.area.y + zone.area.h / 2); }
  for (const d of [zone.margin, zone.safe]) if (d && d > 0) { x.push(d / W, 1 - d / W); y.push(d / H, 1 - d / H); }
  for (const e of journal) {
    if (zone.skip?.(e)) continue;
    const b = e.bbox, x1 = b.x1 / W, x2 = b.x2 / W, y1 = b.y1 / H, y2 = b.y2 / H;
    if (e.kind === 'marker') { x.push((x1 + x2) / 2); continue; }   // repère : son axe vertical seulement
    if (e.kind === 'map' || e.kind === 'illustration') { x.push(x1, x2); y.push(y1, y2); continue; }   // zones : leurs bords (le centre est donné par `area`)
    x.push(x1, (x1 + x2) / 2, x2); y.push(y1, (y1 + y2) / 2, y2);
  }
  return {x: uniq(x), y: uniq(y)};
}

/** Meilleure accroche d'un segment [a, b] (bords et centre) sur des lignes, à la tolérance `tol` : décalage et ligne retenue */
function best(a: number, b: number, lines: number[], tol: number): {d: number; line: number | null} {
  let d = 0, line: number | null = null, gap = tol;
  for (const p of [a, (a + b) / 2, b]) for (const l of lines) { const g = Math.abs(l - p); if (g <= gap) { gap = g; d = l - p; line = l; } }
  return {d, line};
}

/** Aimante une boîte : décalages à appliquer (fractions de l'affiche) et lignes à montrer (null : pas d'aimantation sur cet axe) */
export function snapBox(box: FBox, axes: Axes, tol: {x: number; y: number}): {dx: number; dy: number; gx: number | null; gy: number | null} {
  const h = best(box.x1, box.x2, axes.x, tol.x), v = best(box.y1, box.y2, axes.y, tol.y);
  return {dx: h.d, dy: v.d, gx: h.line, gy: v.line};
}
