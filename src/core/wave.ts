/* City Map Studio — Onde sonore (Horizon 5, lot 2, #167 ; décision D13) : calculs purs, sans DOM, sans audio ni état global (tests/node/wave.test.ts).
 * Du signal décodé (mono, 8 kHz) au tableau de niveaux du document :
 *   1. enveloppe de l'extrait entier pour la frise de choix (`envelope`, 300 points) ;
 *   2. réduction en N blocs, valeur RMS de chacun (`reduceRms`) ;
 *   3. échelle perceptive : décibels, plancher −48 dB, normalisation sur le maximum de l'extrait, 64 niveaux de 0 à 63 (`toLevels`) ;
 *   4. codage : une lettre base64url par barre, le niveau étant l'indice de la lettre (`encodeBars`) ; 80 barres = 80 caractères.
 * Seul ce tableau quantifié entre dans le document : le fichier et les échantillons sont oubliés par l'appelant. */
import {WAVE_N} from '../content/enums.js';

/** Nombres de barres permis (src/content/enums.ts) */
export {WAVE_N};
export type WaveN = typeof WAVE_N[number];
/** Fréquence de décodage (Hz) : 3 min = 5,8 Mo en flottants 32 bits mono, contre 69 Mo en 48 kHz stéréo */
export const WAVE_RATE = 8000;
/** Extrait : durée minimale et maximale (s) */
export const WAVE_MIN_S = 1, WAVE_MAX_S = 30;
/** Fichier source : taille (Mo) et durée (min) au plus */
export const AUDIO_MAX_MB = 40, AUDIO_MAX_MIN = 10;
/** Points de la frise de choix de l'extrait */
export const ENVELOPE_POINTS = 300;
/** Niveaux de l'échelle, plancher en décibels */
export const LEVELS = 64, FLOOR_DB = -48;
/** Alphabet des niveaux : base64url (A-Z, a-z, 0-9, « - », « _ ») ; le niveau est l'indice de la lettre */
export const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
/** Forme permise d'un champ `bars` : lettres de l'alphabet seulement (la longueur doit en plus valoir `n`) */
export const BARS_RE = /^[A-Za-z0-9_-]*$/;
/** Épaisseur minimale d'une barre à l'impression (mm) */
export const MIN_BAR_MM = 0.3;

/** Bornes (indices d'échantillons) de l'extrait [start, end) d'après des secondes, rangées dans le signal et dans 1 à 30 s */
export function clipRange(total: number, startS: number, endS: number, rate = WAVE_RATE): [number, number] {
  const dur = total / rate; if (!(dur > 0)) return [0, 0];
  const len = Math.min(WAVE_MAX_S, Math.max(Math.min(WAVE_MIN_S, dur), (Number.isFinite(endS) ? endS : dur) - (Number.isFinite(startS) ? startS : 0)));
  const s = Math.min(Math.max(0, Number.isFinite(startS) ? startS : 0), Math.max(0, dur - len));
  return [Math.round(s * rate), Math.min(total, Math.round((s + len) * rate))];
}
/** Enveloppe d'un signal : `n` valeurs de 0 à 1 (crête absolue de chaque bloc, normalisée sur la plus grande) ; silence : zéros */
export function envelope(x: Float32Array, n = ENVELOPE_POINTS): Float32Array {
  const out = new Float32Array(n); if (!x.length) return out;
  let max = 0;
  for (let i = 0; i < n; i++) {
    const a = Math.floor(i * x.length / n), b = Math.max(a + 1, Math.floor((i + 1) * x.length / n)); let p = 0;
    for (let k = a; k < b && k < x.length; k++) { const v = Math.abs(x[k]); if (v > p) p = v; }
    out[i] = p; if (p > max) max = p;
  }
  if (max > 0) for (let i = 0; i < n; i++) out[i] /= max;
  return out;
}
/** Valeur RMS de chacun des `n` blocs de x[start, end) (blocs de même longueur à un échantillon près) */
export function reduceRms(x: Float32Array, n: number, start = 0, end = x.length): Float64Array {
  const out = new Float64Array(n), s = Math.max(0, start), e = Math.min(x.length, end), len = e - s; if (!(len > 0) || !(n > 0)) return out;
  for (let i = 0; i < n; i++) {
    const a = s + Math.floor(i * len / n), b = Math.max(a + 1, s + Math.floor((i + 1) * len / n)); let sum = 0, c = 0;
    for (let k = a; k < b && k < e; k++) { sum += x[k] * x[k]; c++; }
    out[i] = c ? Math.sqrt(sum / c) : 0;
  }
  return out;
}
/** Valeurs RMS → niveaux 0 à 63 : décibels relatifs au maximum de l'extrait, plancher −48 dB, quantification linéaire en dB ; silence entier : tous à 0 */
export function toLevels(rms: ArrayLike<number>): number[] {
  let max = 0; for (let i = 0; i < rms.length; i++) if (rms[i] > max) max = rms[i];
  const out: number[] = [];
  for (let i = 0; i < rms.length; i++) {
    if (!(max > 0) || !(rms[i] > 0)) { out.push(0); continue; }
    const db = Math.max(FLOOR_DB, 20 * Math.log10(rms[i] / max));
    out.push(Math.max(0, Math.min(LEVELS - 1, Math.round((db - FLOOR_DB) / -FLOOR_DB * (LEVELS - 1)))));
  }
  return out;
}
/** Niveaux → texte : une lettre par barre */
export const encodeBars = (levels: readonly number[]): string => levels.map(l => ALPHABET[Math.max(0, Math.min(LEVELS - 1, Math.round(l)))]).join('');
/** Texte → niveaux ; tout caractère hors de l'alphabet rend `null` */
export function decodeBars(s: string): number[] | null {
  if (!BARS_RE.test(s)) return null;
  return [...s].map(c => ALPHABET.indexOf(c));
}
/** Du signal au texte du document : réduction, échelle, codage de l'extrait [start, end) en `n` barres */
export const barsOf = (x: Float32Array, n: number, start = 0, end = x.length): string => encodeBars(stretch(toLevels(reduceRms(x, n, start, end))));
/** Un morceau actuel est très compressé : presque toutes les barres tombent à quelques décibels du maximum, donc dans les derniers niveaux, et l'onde
 *  paraît plate. Quand l'essentiel des barres est groupé dans le haut de l'échelle, l'étendue réelle (du 10e centile au maximum) est étirée sur
 *  presque toute la hauteur ; les niveaux plus bas sont comprimés dans le bas. Un signal déjà contrasté, constant ou presque, n'est pas modifié. */
export function stretch(levels: number[]): number[] {
  const hi = Math.max(0, ...levels), s = [...levels].sort((a, b) => a - b), lo = s[Math.floor(s.length * 0.1)] ?? 0;
  if (hi - lo < 2 || hi - lo >= 36) return levels;   // plat (sinus, silence) ou déjà contrasté
  const FLOORL = 10;   // niveau donné au 10e centile
  return levels.map(l => l >= lo ? Math.round(FLOORL + (l - lo) / (hi - lo) * (LEVELS - 1 - FLOORL)) : Math.round(l / Math.max(1, lo) * FLOORL));
}
/** Un `bars` est utilisable s'il a pour longueur `n` et ne contient que des lettres de l'alphabet */
export const barsValid = (bars: string, n: number): boolean => bars.length === n && BARS_RE.test(bars);
/** Niveau → hauteur relative de 0 à 1 (niveau 0 : une barre minimale reste visible, voir `drawWave`) */
export const levelFrac = (l: number): number => l / (LEVELS - 1);

/** Barres d'un tableau de niveaux ramenées à `m` barres : maximum de chaque groupe quand on réduit, répétition quand on agrandit */
export function resampleLevels(levels: readonly number[], m: number): number[] {
  const n = levels.length; if (!n || m <= 0) return Array.from({length: Math.max(0, m)}, () => 0);
  const out: number[] = [];
  for (let i = 0; i < m; i++) {
    const a = Math.floor(i * n / m), b = Math.max(a + 1, Math.floor((i + 1) * n / m)); let p = 0;
    for (let k = a; k < b && k < n; k++) if (levels[k] > p) p = levels[k];
    out.push(p);
  }
  return out;
}
/** Barres jamais plus fines que 0,3 mm à l'impression : plus grand nombre permis ≤ n dont l'épaisseur tient. `thickMm(n)` : épaisseur d'une barre quand
 *  on en trace n. Renvoie {n, reduced}; si même le plus petit nombre est trop fin, le plus petit est gardé (et signalé). */
export function effectiveN(n: number, thickMm: (n: number) => number, min = MIN_BAR_MM): {n: number; reduced: boolean} {
  const allowed = WAVE_N.filter(k => k <= n).reverse();
  for (const k of allowed) if (thickMm(k) >= min) return {n: k, reduced: k !== n};
  const smallest = WAVE_N[0]; return {n: Math.min(n, smallest), reduced: n > smallest};
}
