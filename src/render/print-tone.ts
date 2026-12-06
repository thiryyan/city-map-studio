/* City Map Studio — Tirages (#187, lot 10) : cyanotype, néon, linogravure, taille-douce. Une fonction de pixels unique, appliquée à la
 * carte déjà dessinée (avant les repères, textes et ornements) : même rendu avec les deux moteurs, à l'aperçu (canvas du moteur Fichier,
 * copie de la carte GPU à chaque image) et à l'export (src/render/compose.ts). Toutes les mesures sont relatives à la largeur de la carte
 * (REF_W) : même rendu à toute taille. */
import {REF_W} from '../content/config.js';
import {PRINT_TONES} from '../content/enums.js';

export type PrintTone = (typeof PRINT_TONES)[number];
type RGB = [number, number, number];
/** Couleurs fixes des tirages qui ont leur propre palette (le cyanotype et le néon ne suivent pas le thème) */
export const CYANO_DARK: RGB = [21, 52, 104], CYANO_LIGHT: RGB = [236, 242, 247];
export const NEON_BG: RGB = [12, 10, 31], NEON_HOT: RGB = [255, 79, 184], NEON_COLD: RGB = [63, 227, 255];
/** Néon : rayon de la lueur, part de la lueur ; linogravure : seuil, épaississement, pas des entailles ; taille-douce : pas des tailles */
export const NEON_GLOW = 4, NEON_GLOW_A = 0.9, LINO_CUT = 0.9, LINO_GROW = 1, LINO_GOUGE = 9, LINO_CORE = 3, INTAGLIO_PITCH = 4.5;

const rgb = (h: string): RGB => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)) as RGB;
const clamp01 = (x: number) => x < 0 ? 0 : x > 1 ? 1 : x;
/** Luminance (sRGB, 0 à 1) de chaque pixel */
function lumOf(d: Uint8ClampedArray, n: number) { const L = new Float32Array(n); for (let i = 0; i < n; i++) L[i] = (0.2126 * d[i * 4]! + 0.7152 * d[i * 4 + 1]! + 0.0722 * d[i * 4 + 2]!) / 255; return L; }
/** Flou en boîte séparable (deux passes), rayon r px */
function boxBlur(a: Float32Array, w: number, h: number, r: number) {
  if (r < 1) return a; const t = new Float32Array(a.length), o = new Float32Array(a.length), n = 2 * r + 1;
  for (let y = 0; y < h; y++) { let s = 0; const row = y * w;
    for (let x = -r; x <= r; x++) s += a[row + Math.min(w - 1, Math.max(0, x))]!;
    for (let x = 0; x < w; x++) { t[row + x] = s / n; s += a[row + Math.min(w - 1, x + r + 1)]! - a[row + Math.max(0, x - r)]!; } }
  for (let x = 0; x < w; x++) { let s = 0;
    for (let y = -r; y <= r; y++) s += t[Math.min(h - 1, Math.max(0, y)) * w + x]!;
    for (let y = 0; y < h; y++) { o[y * w + x] = s / n; s += t[Math.min(h - 1, y + r + 1) * w + x]! - t[Math.max(0, y - r) * w + x]!; } }
  return o;
}
/** Minimum (min = true) ou maximum glissant séparable, rayon r px : épaissit ou amincit un masque 0/1 */
function morph(a: Uint8Array, w: number, h: number, r: number, min: boolean): Uint8Array {
  if (r < 1) return a; const t = new Uint8Array(a.length), o = new Uint8Array(a.length), f = min ? Math.min : Math.max;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = a[y * w + x]!; for (let k = -r; k <= r && v === (min ? 1 : 0); k++) { const xx = x + k; if (xx >= 0 && xx < w) v = f(v, a[y * w + xx]!); } t[y * w + x] = v; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = t[y * w + x]!; for (let k = -r; k <= r && v === (min ? 1 : 0); k++) { const yy = y + k; if (yy >= 0 && yy < h) v = f(v, t[yy * w + x]!); } o[y * w + x] = v; }
  return o;
}

/** Applique le tirage aux pixels (en place). ink et paper : couleurs du thème (encre des textes, papier). level : allumage du néon (1 : allumé ;
 *  moins : tubes et lueur baissés, image « éteinte » du clignotement de la vidéo, #187, lot 22) */
export function printTone(img: ImageData, tone: PrintTone, colors: {text: string; paper: string}, level = 1): void {
  if (tone === 'none') return;
  const {width: w, height: h, data: d} = img, n = w * h, s = w / REF_W, L = lumOf(d, n);
  const put = (i: number, c: RGB) => { d[i * 4] = c[0]; d[i * 4 + 1] = c[1]; d[i * 4 + 2] = c[2]; };
  if (tone === 'cyanotype') {   // tirage au ferricyanure, comme un photogramme : fond bleu de Prusse, traits réservés en clair
    for (let i = 0; i < n; i++) { const t = clamp01((0.97 - L[i]!) / 0.75); put(i, [0, 1, 2].map(k => CYANO_DARK[k]! + (CYANO_LIGHT[k]! - CYANO_DARK[k]!) * t) as RGB); }
    return;
  }
  if (tone === 'neon') {   // fond de nuit ; traits en tubes lumineux : les plus foncés (grands axes) chauds, les plus pâles froids ; lueur autour
    const a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = Math.pow(clamp01((0.97 - L[i]!) / 0.9), 0.8);
    const g = boxBlur(boxBlur(a, w, h, Math.round(NEON_GLOW * s)), w, h, Math.round(NEON_GLOW * s)), lit = clamp01(level);
    for (let i = 0; i < n; i++) { const t = clamp01((a[i]! - 0.35) / 0.5), v = a[i]! * lit, glow = g[i]! * NEON_GLOW_A * lit * lit;
      const col = [0, 1, 2].map(k => NEON_COLD[k]! + (NEON_HOT[k]! - NEON_COLD[k]!) * t);
      put(i, [0, 1, 2].map(k => NEON_BG[k]! + col[k]! * Math.min(1, v + glow * (1 - v))) as RGB); }
    return;
  }
  const ink = rgb(colors.text), paper = rgb(colors.paper);
  if (tone === 'lino') {   // linogravure : deux tons, traits épaissis ; entailles ondulées au papier dans les grands aplats
    let m: Uint8Array = new Uint8Array(n); for (let i = 0; i < n; i++) m[i] = L[i]! < LINO_CUT ? 1 : 0;
    m = morph(m, w, h, Math.round(LINO_GROW * s), false);
    const core = morph(m, w, h, Math.max(1, Math.round(LINO_CORE * s)), true), p = LINO_GOUGE * s, lw = Math.max(1, 0.9 * s);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x;
      const cut = core[i] && ((y + 2.2 * s * Math.sin(x / (17 * s)) + p * 10) % p) < lw;
      put(i, m[i] && !cut ? ink : paper); }
    return;
  }
  // taille-douce : tailles horizontales droites, d'autant plus épaisses que le ton est foncé ; les traits foncés restent pleins. Chaque ligne
  // de pixels reçoit sa part exacte de la taille (bords adoucis) : même proportion d'encre à toute taille, sans moiré
  const p = Math.max(2.5, INTAGLIO_PITCH * s);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, dk = 1 - L[i]!;
    const cover = dk > 0.07 ? Math.min(1, 0.2 + dk * 2.4) : 0;
    let a = 0;
    if (cover >= 1) a = 1;
    else if (cover > 0) for (let k = Math.floor(y / p) - 1; k <= Math.floor((y + 1) / p) + 1; k++) {   // tailles qui touchent la ligne [y, y + 1]
      const c = (k + 0.5) * p, half = cover * p / 2; a += Math.max(0, Math.min(y + 1, c + half) - Math.max(y, c - half)); }
    a = Math.min(1, a);
    put(i, [0, 1, 2].map(k => Math.round(paper[k]! + (ink[k]! - paper[k]!) * a)) as RGB); }
}

/** Tirage d'une zone de ctx (x, y, w, h en px entiers) */
export function toneRect(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, x: number, y: number, w: number, h: number, tone: PrintTone, colors: {text: string; paper: string}, level = 1) {
  if (tone === 'none' || w < 1 || h < 1) return;
  const img = ctx.getImageData(x, y, w, h); printTone(img, tone, colors, level); ctx.putImageData(img, x, y);
}

/** Une couleur passée par le tirage (encre des noms, eau du débord) : elle suit le fond retaillé */
export function toneHex(h: string, tone: PrintTone, colors: {text: string; paper: string}): string {
  if (tone === 'none') return h;
  const d = new Uint8ClampedArray([...rgb(h), 255]);
  printTone({width: 1, height: 1, data: d} as ImageData, tone, colors); return '#' + [d[0]!, d[1]!, d[2]!].map(v => v.toString(16).padStart(2, '0')).join('');
}
