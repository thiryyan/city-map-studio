/* City Map Studio — Renfort pour l'impression maison : les affiches claires (cartes en gris pâles, illustrations pastel, images voilées)
 * sortent délavées d'une imprimante photo sur papier glacé. Dernière retouche de l'image composée, avant le code QR : étire les niveaux
 * vers les vrais noir et blanc de l'image (jamais au-delà de ce qu'elle contient), assombrit les tons clairs par une courbe gamma qui
 * laisse le blanc du papier intact, puis relève un peu la saturation. Même fonction pour le PNG et le PDF, dans la page comme dans le
 * Worker d'export. Sans DOM. Le texte des niveaux : src/content/enums.ts (PRINT_BOOSTS).
 *
 * Deux garde-fous, mesurés sur l'image elle-même (histogramme de luminance) :
 *  - papier teinté (crème, kraft…) : si un grand aplat clair presque uni fait le haut de l'histogramme, c'est le papier ; il reste à sa
 *    teinte (le blanc de sortie est le sien, il n'est pas « blanchi ») et seuls les tons plus foncés gagnent en contraste ;
 *  - affiche sombre : le renfort n'a pas de sens (rien de pâle à relever) ; son effet s'éteint avec la luminosité médiane. */
import type {PRINT_BOOSTS} from '../content/enums.js';
import type {Ctx} from './poster-types.js';

export type PrintBoost = (typeof PRINT_BOOSTS)[number];
/** Réglages d'un niveau : gamma (> 1 : tons clairs et moyens plus foncés), saturation, part de l'étirement des niveaux (0 : aucun, 1 : complet) */
type Params = {gamma: number; sat: number; stretch: number};
export const BOOST_PARAMS: Record<Exclude<PrintBoost, 'none'>, Params> = {
  light: {gamma: 1.25, sat: 1.08, stretch: 0.5},
  medium: {gamma: 1.55, sat: 1.15, stretch: 0.8},
  strong: {gamma: 1.75, sat: 1.2, stretch: 1},
};
/** Mesures d'une image : nombre de pixels par niveau de luminance (0 à 255) et somme de leurs canaux (couleur moyenne du papier teinté) */
export type Stats = {count: Uint32Array; r: Float64Array; g: Float64Array; b: Float64Array};
export const newStats = (): Stats => ({count: new Uint32Array(256), r: new Float64Array(256), g: new Float64Array(256), b: new Float64Array(256)});
/** Courbe calculée pour une image : point noir, point blanc d'entrée par canal, papier teinté conservé (`paper` : couleur de sortie par canal, 0 à 1),
 *  gamma et saturation effectifs */
export type Curve = {black: number; white: [number, number, number]; paper: [number, number, number] | null; gamma: number; sat: number};
/** Part de pixels ignorée à chaque extrémité pour trouver le noir et le blanc de l'image (quelques points isolés ne comptent pas) */
const CLIP = 0.005;
/** Le point noir ne dépasse jamais ce niveau, et l'intervalle noir–blanc ne descend jamais sous cette largeur : pas d'étirement excessif */
const MAX_BLACK = 0.2, MIN_SPAN = 0.5;
/** Papier teinté : au moins cette part des pixels dans les `PAPER_BAND` sous le haut de l'histogramme, qui reste sous ce niveau (au-delà : déjà blanc) */
const PAPER_SHARE = 0.15, PAPER_BAND = 0.03, PAPER_MAX = 0.985;
/** Affiche sombre : l'effet est nul sous cette luminosité médiane, entier au-dessus de la seconde (progressif entre les deux) */
const DARK_FROM = 0.3, DARK_TO = 0.6;
/** Lignes lues à la fois : la mémoire reste bornée à toute taille d'affiche (iOS) ; un pixel sur `STRIDE` est mesuré */
const BAND = 64, STRIDE = 3;

const luma = (r: number, g: number, b: number) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const clamp01 = (x: number) => x < 0 ? 0 : x > 1 ? 1 : x;

/** Ajoute aux mesures un pixel sur `stride` de data (RVBA) */
export function addStats(st: Stats, data: Uint8ClampedArray, stride = STRIDE): void {
  for (let i = 0; i < data.length; i += 4 * stride) {
    const r = data[i]!, g = data[i + 1]!, b = data[i + 2]!, k = Math.round(luma(r, g, b));
    st.count[k]!++; st.r[k]! += r; st.g[k]! += g; st.b[k]! += b;
  }
}

/** Courbe de l'image : points noir et blanc (percentiles de la luminance ramenés vers 0 et 1 selon la part d'étirement du niveau), papier
 *  teinté conservé, effet éteint pour une affiche sombre. Image sans pixel : courbe neutre. */
export function curveOf(st: Stats, p: Params): Curve {
  let n = 0; for (const c of st.count) n += c;
  if (!n) return {black: 0, white: [1, 1, 1], paper: null, gamma: 1, sat: 1};
  const at = (share: number) => { let acc = 0; for (let i = 0; i < 256; i++) { acc += st.count[i]!; if (acc >= share * n) return i / 255; } return 1; };
  const k = clamp01((at(0.5) - DARK_FROM) / (DARK_TO - DARK_FROM)), lo = at(CLIP), hi = at(1 - CLIP), gamma = 1 + (p.gamma - 1) * k, sat = 1 + (p.sat - 1) * k;
  if (k === 0) return {black: 0, white: [1, 1, 1], paper: null, gamma, sat};   // affiche sombre : rien à relever
  const black = Math.min(lo, MAX_BLACK) * p.stretch * k;
  // papier teinté : couleur moyenne des pixels du haut de l'histogramme
  let top = 0, r = 0, g = 0, b = 0;
  for (let i = Math.max(0, Math.round((hi - PAPER_BAND) * 255)); i <= Math.round(hi * 255); i++) { top += st.count[i]!; r += st.r[i]!; g += st.g[i]!; b += st.b[i]!; }
  if (hi < PAPER_MAX && top / n >= PAPER_SHARE) {
    const c = [r, g, b].map(v => Math.max(black + 0.05, v / top / 255)) as [number, number, number];
    return {black, white: c, paper: c, gamma, sat};
  }
  const white = 1 - (1 - hi) * p.stretch * k;
  return white - black < MIN_SPAN ? {black: 0, white: [1, 1, 1], paper: null, gamma, sat} : {black, white: [white, white, white], paper: null, gamma, sat};
}

/** Tables de correspondance (une par canal) : niveaux étirés puis gamma. Le noir reste noir. Le blanc reste blanc ; avec un papier teinté, ce sont
 *  ses canaux qui font office de blanc (le papier reste exactement lui-même, les tons plus clairs que lui ne sont pas touchés). */
export function boostLuts(c: Curve): Uint8ClampedArray[] {
  return [0, 1, 2].map(ch => {
    const lut = new Uint8ClampedArray(256), w = c.white[ch]!, span = w - c.black;
    for (let i = 0; i < 256; i++) {
      const x = i / 255;
      lut[i] = Math.round((c.paper && x >= w ? x : Math.pow(clamp01((x - c.black) / span), c.gamma) * (c.paper ? w : 1)) * 255);
    }
    return lut;
  });
}

/** Applique les tables puis la saturation (autour de la luminance : la teinte ne dérive pas) aux pixels RVBA, en place ; l'opacité n'est pas touchée */
export function boostPixels(data: Uint8ClampedArray, luts: Uint8ClampedArray[], sat: number): void {
  const [lr, lg, lb] = luts as [Uint8ClampedArray, Uint8ClampedArray, Uint8ClampedArray];
  for (let i = 0; i < data.length; i += 4) {
    const r = lr[data[i]!]!, g = lg[data[i + 1]!]!, b = lb[data[i + 2]!]!, l = luma(r, g, b);
    data[i] = l + (r - l) * sat; data[i + 1] = l + (g - l) * sat; data[i + 2] = l + (b - l) * sat;
  }
}

/** Renfort d'un canevas entier (w × h), par bandes : une première lecture mesure l'image, une seconde applique la retouche. Sans effet pour « none ». */
export function boostCanvas(ctx: Ctx, w: number, h: number, level: PrintBoost): void {
  if (level === 'none') return;
  const p = BOOST_PARAMS[level], st = newStats();
  for (let y = 0; y < h; y += BAND) addStats(st, ctx.getImageData(0, y, w, Math.min(BAND, h - y)).data);
  const curve = curveOf(st, p), luts = boostLuts(curve);
  for (let y = 0; y < h; y += BAND) { const img = ctx.getImageData(0, y, w, Math.min(BAND, h - y)); boostPixels(img.data, luts, curve.sat); ctx.putImageData(img, 0, y); }
}
