/* City Map Studio — Calculs purs de la lumière et de la vidéo en boucle (H5, #169) : position de la lumière selon l'inclinaison, paramètres
 * des images de la boucle de 4 s (inclinaison 3D ±6°, rayon), coins de l'affiche en perspective. Sans DOM : testés sous Node. */
export type LightPos = {x: number; y: number};
export const REST: LightPos = {x: 0.34, y: 0.26};

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
/** Pose la lumière selon l'inclinaison (gamma : gauche-droite, beta : avant-arrière) relativement à la première mesure (recalibrage) */
export function posFromTilt(gamma: number, beta: number, ref: {g: number; b: number}): LightPos {
  return {x: clamp(0.5 + (gamma - ref.g) / 50), y: clamp(0.5 + (beta - ref.b) / 50)};
}

export const LOOP = {seconds: 4, fps: 30, tiltDeg: 6, bitrate: 3_000_000} as const;
export const LOOP_FRAMES = LOOP.seconds * LOOP.fps;
export const VIDEO_SIZES = {'4x5': {w: 1080, h: 1350, label: '4:5 (publication)'}, story: {w: 1080, h: 1920, label: '9:16 (story)'}} as const;
export type VideoFormat = keyof typeof VIDEO_SIZES;
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Paramètres de l'image à l'instant t (0 ≤ t ≤ 1, fraction de la boucle) : inclinaison (rad), position et intensité du rayon */
export function loopParams(t: number) {
  const a = 2 * Math.PI * t, tilt = LOOP.tiltDeg * Math.PI / 180;
  const beamPos = -0.9 + 1.8 * t;   // −0,9 (hors cadre à gauche) → +0,9 (hors cadre à droite) ; coordonnée le long de la diagonale
  const intensity = smooth(0, 0.12, t) * (1 - smooth(0.88, 1, t));   // nulle aux deux bouts : image 0 = image N
  return {tiltY: tilt * Math.sin(a), tiltX: tilt * 0.5 * Math.cos(a), beamPos, intensity};
}
/** Coins de l'affiche en coordonnées d'écran (−1..1), après rotation autour de Y puis X et perspective ; ar : proportion de l'affiche, fit : part de l'écran occupée */
export function quadCorners(p: {tiltX: number; tiltY: number}, ar: number, frameAr: number, fit = 0.8): number[][] {
  let hw = fit, hh = fit * frameAr / ar;   // demi-largeur et demi-hauteur à l'écran (frameAr = largeur / hauteur du cadre)
  if (hh > fit) { hh = fit; hw = fit * ar / frameAr; }
  const out: number[][] = [], cy = Math.cos(p.tiltY), sy = Math.sin(p.tiltY), cx = Math.cos(p.tiltX), sx = Math.sin(p.tiltX), D = 4;
  for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    let X = x * hw, Y = y * hh, Z = 0;
    [X, Z] = [X * cy + Z * sy, -X * sy + Z * cy];
    [Y, Z] = [Y * cx - Z * sx, Y * sx + Z * cx];
    const k = D / (D + Z); out.push([X * k, Y * k]);
  }
  return out;
}


/** Clignotement du néon dans la vidéo (#187, lot 22) : allumage (0 : éteint, 1 : allumé) à l'instant t de la boucle. Un léger bourdonnement
 *  (fréquence entière : périodique) et trois sautes brèves, à des instants fixes : l'image 0 et l'image N sont identiques. */
export const NEON_BURSTS: readonly (readonly [number, number, number])[] = [[0.18, 0.195, 0.08], [0.205, 0.222, 0.35], [0.232, 0.242, 0.05], [0.61, 0.632, 0.45], [0.8, 0.81, 0.15]];
export function neonFlicker(t: number): number {
  const u = ((t % 1) + 1) % 1, hum = 1 - 0.04 * (0.5 + 0.5 * Math.sin(2 * Math.PI * 9 * u));
  const b = NEON_BURSTS.find(([a, z]) => u >= a && u < z);
  return b ? Math.min(hum, b[2]) : hum;
}
