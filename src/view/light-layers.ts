/* City Map Studio — Calques de la lumière (H5, #169, blocs B et D) : l'affiche, sa variante nuit et les masques d'effet, rendus à la
 * taille voulue par le chemin de composition unique (composeInto : mêmes emprises au pixel près, E3), puis assemblés en textures.
 * Tout est calculé sur l'appareil : le moteur GPU ne recharge que les tuiles déjà autorisées. */
import {composeInto} from '../render/compose.js';
import {nightColors, nightDoc} from '../render/night.js';
import type {MaskKind} from '../render/mask.js';
import {geom} from '../render/layout.js';
import {renderMaplibreOffscreen} from '../map/engines.js';
import {osmData} from '../map/map-state.js';
import {doc, ui} from '../core/doc/state.js';
import {prepareCompose} from './preview.js';

/** Effets de la lumière, dans l'ordre fixé par la maquette (#168) : lumières de la ville, jour et nuit, dorure, eau */
export type LightEffect = 'lights' | 'night' | 'foil' | 'water';
/** Effets proposés à l'écran : l'eau et les lumières de la ville (la dorure et le curseur jour–nuit ont été retirés du Présentoir) */
export const EFFECTS: {id: LightEffect; label: string}[] = [{id: 'water', label: 'Eau'}, {id: 'lights', label: 'Lumières de la ville'}];
/** Calques d'une affiche éclairée : tous des canevas de même taille (le papier : une tuile) */
export type LightLayers = {
  W: number; H: number; poster: HTMLCanvasElement; night: HTMLCanvasElement | null;
  /** L'affiche est-elle sombre ? Les lumières de la ville ne s'allument d'office que sur fond sombre */
  dark: boolean;
  foil: HTMLCanvasElement | null; water: HTMLCanvasElement | null; lights: HTMLCanvasElement | null; paper: HTMLCanvasElement;
  /** Effets disponibles pour cette affiche (l'eau et les lumières supposent une carte) */
  available: Set<LightEffect>;
};
/** Fond de la scène de lumière (fenêtre et Présentoir) : un mur noir, rien d'autre */
export const STAGE_WALL = '#050506';
/** Fonds d'affichage de la vidéo en boucle : mur clair, mur sombre, papier kraft */
export const BACKGROUNDS: {id: 'clair' | 'sombre' | 'kraft'; label: string; color: string}[] = [
  {id: 'clair', label: 'Mur clair', color: '#ECE8E1'}, {id: 'sombre', label: 'Mur sombre', color: '#2B2F36'}, {id: 'kraft', label: 'Papier kraft', color: '#B89A6E'}];
const canvas = (W: number, H: number) => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };

/** Effets possibles : l'eau et les lumières supposent une carte (pas d'affiche illustrée seule) */
export function availableEffects(): Set<LightEffect> {
  const has = doc.kind !== 'illustration';
  const a = new Set<LightEffect>(['night']);   // la variante nuit sert à assombrir une affiche claire
  if (has) { a.add('water'); a.add('lights'); }
  return a;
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
/** Luminance moyenne perçue (0..1) d'un canevas, mesurée sur une vignette de 48 px */
export function meanLuma(cv: HTMLCanvasElement): number {
  const n = 48, c = canvas(n, Math.max(1, Math.round(n * cv.height / cv.width))), x = c.getContext('2d', {willReadFrequently: true})!;
  x.drawImage(cv, 0, 0, c.width, c.height); const d = x.getImageData(0, 0, c.width, c.height).data; let s = 0;
  for (let i = 0; i < d.length; i += 4) s += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
  return s / (d.length / 4) / 255;
}
/** Calques demandés pour l'affiche en cours, à W × H px (au plus la taille de l'écran : la lumière est un rendu d'écran, pas un export) */
export async function buildLightLayers(W: number, H: number, want: Iterable<LightEffect>, step?: (m: string) => void): Promise<LightLayers> {
  const wanted = new Set(want), avail = availableEffects(), use = (e: LightEffect) => wanted.has(e) && avail.has(e);
  await prepareCompose(W, H, step, false);   // polices, ciel, code QR, onde : sans les cartes, rendues ici
  const poster = await layer(W, H, {}, step), dark = meanLuma(poster) < 0.4;
  const L: LightLayers = {W, H, poster, dark, night: null, foil: null, water: null, lights: null, paper: canvas(1, 1), available: avail};
  if (avail.has('night') && !dark) L.night = await layer(W, H, {night: true}, step);   // affiche claire : sa version de nuit, pour l'assombrir à la demande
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
