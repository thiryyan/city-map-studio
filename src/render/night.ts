/* City Map Studio — Variante nuit d'un thème (H5, #169, bloc A : masque « jour et nuit »).
 * Thème dérivé à fond sombre et rues claires, à partir du thème choisi ; un thème déjà sombre reste tel quel (les lumières s'allument). */
import {lum, mix, shade, tint} from '../core/color.js';
import type {PosterDoc} from '../core/doc/schema.js';

type Colors = PosterDoc['style']['colors'];
const NAVY = '#0B192C';

/** Couleurs de la nuit dérivées de celles du jour : fond sombre teinté de l'ancien papier, rues claires, repère et filets conservés s'ils se voient */
export function nightColors(c: Colors): Colors {
  if (lum(c.paper) < 0.3) return {...c};
  const base = mix(shade(c.paper, 0.9), NAVY, 0.7);
  const dark = (hex: string, t: number) => mix(base, shade(hex, 0.55), t);
  return {
    paper: base, land: base, water: mix(NAVY, shade(c.water, 0.4), 0.5), park: dark(c.park, 0.35), building: dark(c.building, 0.5),
    roadMajor: '#E2E8F0', roadMinor: '#94A3B8', path: '#475569', rail: '#64748B', text: '#E2E8F0',
    frame: lum(c.frame) > 0.25 ? c.frame : '#D4AF37', marker: lum(c.marker) > 0.2 ? c.marker : tint(c.marker, 0.5),
  };
}
/** Copie du document en variante nuit (les couleurs seules changent : mêmes gabarits, mêmes emprises) */
export function nightDoc(doc: PosterDoc): PosterDoc {
  const d = JSON.parse(JSON.stringify(doc)) as PosterDoc;
  d.style.colors = nightColors(d.style.colors);
  return d;
}
