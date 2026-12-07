/* City Map Studio — Lumière, palier 1 : CSS (H5, #169, bloc B). Repli du palier WebGL (WebGL absent, contexte perdu).
 * L'affiche, puis la variante nuit en fondu d'opacité, puis pour chaque effet un reflet (`radial-gradient` blanc chaud, `mix-blend-mode`
 * soft-light ou overlay) limité à son masque par `mask-image` (eau, lumières de la ville). Le reflet suit la lumière.
 * Tout passe par le CSSOM (la CSP interdit les styles en ligne). */
import type {LightEffect, LightLayers} from './light-layers.js';
import type {LightState} from './light-gl.js';

/** Masque en niveaux de gris → masque alpha (blanc opaque là où l'effet porte) : mask-mode n'est pas lu partout */
function alphaMask(src: HTMLCanvasElement): string {
  const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; const x = c.getContext('2d', {willReadFrequently: true})!;
  x.drawImage(src, 0, 0); const d = x.getImageData(0, 0, c.width, c.height);
  for (let i = 0; i < d.data.length; i += 4) { d.data[i + 3] = d.data[i]; d.data[i] = d.data[i + 1] = d.data[i + 2] = 255; }
  x.putImageData(d, 0, 0); return c.toDataURL('image/png');
}
export class LightCss {
  readonly root = document.createElement('div'); private layers = new Map<LightEffect, HTMLElement>(); private night: HTMLElement | null = null; private dark = false;
  constructor(L: LightLayers) {
    const r = this.root; r.className = 'light-css';
    const img = (cv: HTMLCanvasElement, cls: string) => { const e = document.createElement('div'); e.className = cls; e.style.backgroundImage = `url(${cv.toDataURL('image/png')})`; return e; };
    r.append(img(L.poster, 'lc-poster'));
    if (L.night) { this.night = img(L.night, 'lc-poster lc-night'); r.append(this.night); }
    const add = (e: LightEffect, m: HTMLCanvasElement | null) => {
      if (!m) return; const d = document.createElement('div'); d.className = `lc-fx lc-${e}`; const u = `url(${alphaMask(m)})`;
      d.style.setProperty('-webkit-mask-image', u); d.style.setProperty('mask-image', u); this.layers.set(e, d); r.append(d); };
    add('water', L.water); add('lights', L.lights); this.dark = L.dark;
  }
  draw(s: LightState, time: number) {
    const r = this.root; r.style.setProperty('--lx', `${(s.x * 100).toFixed(1)}%`); r.style.setProperty('--ly', `${(s.y * 100).toFixed(1)}%`);
    if (this.night) this.night.style.opacity = String(s.fx.night ? s.night : 0);
    r.style.setProperty('filter', s.lift > 0 ? `brightness(${(1 + 0.45 * s.lift).toFixed(2)})` : 'none');
    for (const [e, d] of this.layers) {
      d.hidden = !s.fx[e];
      if (e === 'lights') d.style.opacity = String(0.35 + 0.65 * (this.dark ? 1 : s.fx.night ? s.night : 0.4) * (0.75 + 0.25 * Math.sin(time * 2.6)));
      if (e === 'water') d.style.setProperty('--wt', `${((time * 4) % 100).toFixed(1)}%`);
    }
  }
  dispose() { this.root.remove(); }
}
