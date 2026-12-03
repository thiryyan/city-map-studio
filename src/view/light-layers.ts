/* City Map Studio — Calques de la lumière (H5, #169, blocs B et D) : l'affiche, sa variante nuit et les masques d'effet, rendus à la
 * taille voulue par le chemin de composition unique (composeInto : mêmes emprises au pixel près, E3), puis assemblés en textures.
 * Tout est calculé sur l'appareil : le moteur GPU ne recharge que les tuiles déjà autorisées. */
import {composeInto} from '../render/compose.js';
import {nightColors, nightDoc} from '../render/night.js';
import type {MaskKind} from '../render/mask.js';
import {rng} from '../render/paper.js';
import {geom} from '../render/layout.js';
import {renderMaplibreOffscreen} from '../map/engines.js';
import {osmData} from '../map/map-state.js';
import {doc, ui} from '../core/doc/state.js';
import {prepareCompose} from './preview.js';

/** Effets de la lumière, dans l'ordre fixé par la maquette (#168) : lumières de la ville, jour et nuit, dorure, eau */
export type LightEffect = 'lights' | 'night' | 'foil' | 'water';
export const EFFECTS: {id: LightEffect; label: string}[] = [
  {id: 'lights', label: 'Lumières de la ville'}, {id: 'night', label: 'Jour et nuit'}, {id: 'foil', label: 'Dorure'}, {id: 'water', label: 'Eau'}];
/** Calques d'une affiche éclairée : tous des canevas de même taille (le papier : une tuile) */
export type LightLayers = {
  W: number; H: number; poster: HTMLCanvasElement; night: HTMLCanvasElement | null;
  foil: HTMLCanvasElement | null; water: HTMLCanvasElement | null; lights: HTMLCanvasElement | null; paper: HTMLCanvasElement;
  /** Effets disponibles pour cette affiche (l'eau et les lumières supposent une carte) */
  available: Set<LightEffect>;
};
/** Fonds d'affichage de la lumière et de la vidéo : mur clair, mur sombre, papier kraft */
export const BACKGROUNDS: {id: 'clair' | 'sombre' | 'kraft'; label: string; color: string}[] = [
  {id: 'clair', label: 'Mur clair', color: '#ECE8E1'}, {id: 'sombre', label: 'Mur sombre', color: '#2B2F36'}, {id: 'kraft', label: 'Papier kraft', color: '#B89A6E'}];
const canvas = (W: number, H: number) => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };

/** Effets possibles : l'eau et les lumières supposent une carte (pas d'affiche illustrée seule) */
export function availableEffects(): Set<LightEffect> {
  const has = doc.kind !== 'illustration';
  const a = new Set<LightEffect>(['night', 'foil']);   // dorure : reflet sur l'encre, même sans le réglage « Dorure » de l'affiche
  if (has) { a.add('water'); a.add('lights'); }
  return a;
}
/** Hauteur du papier (R : relief des fibres, 0,5 au repos) et phase de scintillement (G), tuile de 256 px, graine fixe */
export function paperHeight(): HTMLCanvasElement {
  const N = 256, c = canvas(N, N), x = c.getContext('2d')!, img = x.createImageData(N, N), r = rng(169);
  const grid = (n: number) => Float32Array.from({length: n * n}, () => r());
  const octaves = [[8, 0.5], [32, 0.3], [128, 0.2]].map(([n, w]) => [n, w, grid(n)] as const);
  const at = (g: Float32Array, n: number, u: number, v: number) => {   // valeur périodique, interpolée
    const fx = u * n, fy = v * n, x0 = Math.floor(fx) % n, y0 = Math.floor(fy) % n, x1 = (x0 + 1) % n, y1 = (y0 + 1) % n, tx = fx - Math.floor(fx), ty = fy - Math.floor(fy);
    const a = g[y0 * n + x0], b = g[y0 * n + x1], d = g[y1 * n + x0], e = g[y1 * n + x1];
    return (a * (1 - tx) + b * tx) * (1 - ty) + (d * (1 - tx) + e * tx) * ty;
  };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    let h = 0; for (const [n, w, g] of octaves) h += w * at(g, n, i / N, j / N);
    const k = (j * N + i) * 4; img.data[k] = Math.round(h * 255); img.data[k + 1] = Math.round(r() * 255); img.data[k + 2] = 0; img.data[k + 3] = 255;
  }
  x.putImageData(img, 0, 0); return c;
}
/** Rendu d'un calque : l'affiche (ou sa variante nuit, ou un masque) à W × H px */
async function layer(W: number, H: number, o: {mask?: MaskKind; night?: boolean}, step?: (m: string) => void): Promise<HTMLCanvasElement> {
  const g = geom(doc, W, H), d = o.night ? nightDoc(doc) : doc, cv = canvas(W, H), maps: HTMLCanvasElement[] = [];
  if (ui.engine === 'maplibre' && o.mask !== 'foil') {   // cartes GPU : rendues avec le style de masque (eau, lumières) ou avec les couleurs de la nuit
    step?.(o.mask ? 'Calque de lumière…' : 'Variante nuit…');
    const opts = o.mask === 'water' || o.mask === 'lights' ? {mask: o.mask} : o.night ? {colors: nightColors(doc.style.colors)} : undefined;
    for (const [i, p] of g.places.entries()) maps[i] = (await renderMaplibreOffscreen(Math.round(p.rect.w), Math.round(p.rect.h), p.view, opts)).canvas;
  }
  composeInto(cv.getContext('2d')!, {doc: d, W, H, maps, osm: osmData, ui, engine: ui.engine, mask: o.mask});
  for (const m of maps) m.width = m.height = 0;
  return cv;
}
/** Calques demandés pour l'affiche en cours, à W × H px (au plus la taille de l'écran : la lumière est un rendu d'écran, pas un export) */
export async function buildLightLayers(W: number, H: number, want: Iterable<LightEffect>, step?: (m: string) => void): Promise<LightLayers> {
  const wanted = new Set(want), avail = availableEffects(), use = (e: LightEffect) => wanted.has(e) && avail.has(e);
  await prepareCompose(W, H, step, false);   // polices, ciel, code QR, onde : sans les cartes, rendues ici
  const L: LightLayers = {W, H, poster: await layer(W, H, {}, step), night: null, foil: null, water: null, lights: null, paper: paperHeight(), available: avail};
  if (use('night') || use('lights')) L.night = await layer(W, H, {night: true}, step);
  if (use('foil')) L.foil = await layer(W, H, {mask: 'foil'});
  if (use('water')) L.water = await layer(W, H, {mask: 'water'}, step);
  if (use('lights')) L.lights = await layer(W, H, {mask: 'lights'}, step);
  return L;
}
/** Les trois masques réunis dans un seul canevas : R dorure, G eau, B lumières (une texture au lieu de trois) */
export function packMasks(L: LightLayers): HTMLCanvasElement {
  const out = canvas(L.W, L.H), x = out.getContext('2d')!, tmp = canvas(L.W, L.H), t = tmp.getContext('2d')!;
  x.fillStyle = '#000'; x.fillRect(0, 0, L.W, L.H); x.globalCompositeOperation = 'lighter';
  for (const [m, rgb] of [[L.foil, '#f00'], [L.water, '#0f0'], [L.lights, '#00f']] as const) {
    if (!m) continue;
    t.globalCompositeOperation = 'source-over'; t.clearRect(0, 0, L.W, L.H); t.drawImage(m, 0, 0);
    t.globalCompositeOperation = 'multiply'; t.fillStyle = rgb; t.fillRect(0, 0, L.W, L.H);
    x.drawImage(tmp, 0, 0);
  }
  tmp.width = tmp.height = 0; return out;
}
export const freeLayers = (L: LightLayers) => { for (const c of [L.poster, L.night, L.foil, L.water, L.lights, L.paper]) if (c) c.width = c.height = 0; };
