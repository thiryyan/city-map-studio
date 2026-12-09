/* City Map Studio — Cartes hors ligne : calcul des tuiles d'une zone (module pur, sans navigateur).
 * Schéma XYZ de 512 px comme MapLibre (la grille ne dépend pas de la taille des tuiles) ; zones en degrés {w, s, e, n}. */
export interface Bbox { w: number; s: number; e: number; n: number }
export interface Tile { z: number; x: number; y: number }

/** Latitude maximale de la projection de Mercator Web */
export const MAX_LAT = 85.0511287798066;
/** Zooms enregistrés dans un paquet : de 10 (zoom minimal de l'application) à 14 (zoom maximal des tuiles OpenFreeMap) */
export const PACK_ZMIN = 10, PACK_ZMAX = 14;
/** Poids estimé d'une tuile (Mo) avant téléchargement : prudent pour un centre-ville dense ; le poids réel est mesuré */
export const EST_TILE_BYTES = 70 * 1024;
/** Avertissement et refus (octets) ; nombre maximal de tuiles */
export const WARN_BYTES = 50 * 1024 * 1024, MAX_BYTES = 200 * 1024 * 1024, MAX_TILES = 6000;

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const lonToX = (lon: number, z: number) => (lon + 180) / 360 * 2 ** z;
export const latToY = (lat: number, z: number) => {
  const s = Math.sin(clamp(lat, -MAX_LAT, MAX_LAT) * Math.PI / 180);
  return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 2 ** z;
};

/** Zone valide : nombres finis, ouest < est, sud < nord, bornes du monde (la traversée de l'antiméridien n'est pas prise en charge) */
export function validBbox(b: unknown): b is Bbox {
  if (!b || typeof b !== 'object') return false;
  const {w, s, e, n} = b as Bbox;
  return [w, s, e, n].every(Number.isFinite) && w < e && s < n && w >= -180 && e <= 180 && s >= -MAX_LAT && n <= MAX_LAT;
}
/** Zone ramenée aux bornes du monde (null si elle n'a plus d'étendue) */
export function clampBbox(b: Bbox): Bbox | null {
  const c = {w: clamp(b.w, -180, 180), e: clamp(b.e, -180, 180), s: clamp(b.s, -MAX_LAT, MAX_LAT), n: clamp(b.n, -MAX_LAT, MAX_LAT)};
  return validBbox(c) ? c : null;
}
/** Plage de tuiles d'une zone à un zoom (bornes comprises) */
export function tileRange(b: Bbox, z: number) {
  const m = 2 ** z - 1;
  return {x0: clamp(Math.floor(lonToX(b.w, z)), 0, m), x1: clamp(Math.floor(lonToX(b.e, z)), 0, m),
    y0: clamp(Math.floor(latToY(b.n, z)), 0, m), y1: clamp(Math.floor(latToY(b.s, z)), 0, m)};
}
/** Nombre de tuiles d'une zone, de zmin à zmax */
export function countTiles(b: Bbox, zmin = PACK_ZMIN, zmax = PACK_ZMAX): number {
  let n = 0;
  for (let z = zmin; z <= zmax; z++) { const r = tileRange(b, z); n += (r.x1 - r.x0 + 1) * (r.y1 - r.y0 + 1); }
  return n;
}
/** Tuiles d'une zone, du zoom le plus faible au plus fort (les grandes vues d'abord : un paquet interrompu reste utilisable) */
export function* tilesOf(b: Bbox, zmin = PACK_ZMIN, zmax = PACK_ZMAX): Generator<Tile> {
  for (let z = zmin; z <= zmax; z++) { const r = tileRange(b, z); for (let y = r.y0; y <= r.y1; y++) for (let x = r.x0; x <= r.x1; x++) yield {z, x, y}; }
}
/** Zone élargie de ratio × sa taille de chaque côté, bornée au monde */
export function expandBbox(b: Bbox, ratio: number): Bbox {
  const dx = (b.e - b.w) * ratio, dy = (b.n - b.s) * ratio;
  return {w: clamp(b.w - dx, -180, 180), e: clamp(b.e + dx, -180, 180), s: clamp(b.s - dy, -MAX_LAT, MAX_LAT), n: clamp(b.n + dy, -MAX_LAT, MAX_LAT)};
}
export const bboxEquals = (a: Bbox, b: Bbox) => a.w === b.w && a.s === b.s && a.e === b.e && a.n === b.n;
/** Les deux zones se recoupent */
export const bboxIntersects = (a: Bbox, b: Bbox) => a.w <= b.e && a.e >= b.w && a.s <= b.n && a.n >= b.s;
/** a contient b */
export const bboxContains = (a: Bbox, b: Bbox) => a.w <= b.w && a.e >= b.e && a.s <= b.s && a.n >= b.n;
/** Dimensions d'une zone en kilomètres (largeur à sa latitude médiane, hauteur) */
export function bboxKm(b: Bbox): {w: number; h: number} {
  const k = 111.32, lat = (b.s + b.n) / 2;
  return {w: (b.e - b.w) * k * Math.cos(lat * Math.PI / 180), h: (b.n - b.s) * k};
}
/** Estimation d'un paquet de tuiles : nombre, octets, niveau (ok / warn / refus) et raison du refus */
export function estimatePack(b: Bbox, zmin = PACK_ZMIN, zmax = PACK_ZMAX): {tiles: number; bytes: number; level: 'ok' | 'warn' | 'refuse'; why: string} {
  const tiles = countTiles(b, zmin, zmax), bytes = tiles * EST_TILE_BYTES;
  if (tiles > MAX_TILES) return {tiles, bytes, level: 'refuse', why: `Zone trop grande : ${tiles.toLocaleString('fr-FR')} tuiles (${MAX_TILES.toLocaleString('fr-FR')} au plus). Rapprochez la carte.`};
  if (bytes > MAX_BYTES) return {tiles, bytes, level: 'refuse', why: 'Zone trop grande : plus de 200 Mo estimés. Rapprochez la carte.'};
  return {tiles, bytes, level: bytes > WARN_BYTES ? 'warn' : 'ok', why: ''};
}
/** Taille lisible : Ko, Mo ou Go */
export const sizeText = (b: number) => b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024))} Ko` : b < 1024 ** 3 ? `${(b / 1024 / 1024).toLocaleString('fr-FR', {maximumFractionDigits: 1})} Mo` : `${(b / 1024 ** 3).toLocaleString('fr-FR', {maximumFractionDigits: 1})} Go`;
