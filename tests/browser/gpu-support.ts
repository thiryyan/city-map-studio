// Moteur GPU en rendu (#150) : MapLibre réel (lib/maplibre-gl.js) sur des tuiles vectorielles figées servies localement
// (tests/fixtures/tiles/, produites par scripts/make-gpu-tiles.mjs). Aucun réseau : le TileJSON d'OpenFreeMap est simulé et les tuiles
// passent par un protocole local. Le rendu est celui de l'export (renderMaplibreOffscreen), puis la composition de l'affiche.
import {OFM_URL, REF_W} from '../../src/content/config.js';
import {lendDoc} from '../../src/core/doc/store.js';
import {renderMaplibreOffscreen} from '../../src/map/engines.js';
import {maplibre} from '../../src/map/maplibre-loader.js';
import {setMlLib} from '../../src/map/map-state.js';
import type {PosterDoc} from '../../src/core/doc/schema.js';
import {compose} from './support.js';

const tiles = import.meta.glob('../fixtures/tiles/14/*/*.pbf', {query: '?url', import: 'default', eager: true}) as Record<string, string>;
const byKey = new Map(Object.entries(tiles).map(([p, url]) => { const m = p.match(/14\/(\d+)\/(\d+)\.pbf$/)!; return [`14/${m[1]}/${m[2]}`, url]; }));
let ready: Promise<void> | null = null;

/** Charge MapLibre, simule le TileJSON d'OpenFreeMap et enregistre le protocole des tuiles figées (une seule fois) */
export function setupGpu() {
  ready ??= (async () => {
    const realFetch = window.fetch.bind(window);
    window.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      if (url === OFM_URL) return Promise.resolve(new Response(JSON.stringify({tilejson: '3.0.0', name: 'tuiles figées', tiles: ['cmsfix://{z}/{x}/{y}'], minzoom: 0, maxzoom: 14, bounds: [-180, -85, 180, 85]}), {status: 200, headers: {'content-type': 'application/json'}}));
      return realFetch(input, init);
    }) as typeof fetch;
    if (!(globalThis as any).maplibregl) await new Promise<void>((ok, ko) => { const s = document.createElement('script'); s.src = '/lib/maplibre-gl.js'; s.onload = () => ok(); s.onerror = () => ko(new Error('maplibre-gl.js')); document.head.append(s); });
    setMlLib('loading');
    if (!(await maplibre.load())) throw new Error('MapLibre indisponible');
    (maplibre.lib as any).addProtocol('cmsfix', async (p: {url: string}) => {
      const [z, x, y] = p.url.replace('cmsfix://', '').split('/'), url = byKey.get(`${z}/${x}/${y}`);
      return {data: url ? await (await realFetch(url)).arrayBuffer() : new ArrayBuffer(0)};   // hors de la ville : tuile vide
    });
  })();
  return ready;
}

/** Affiche complète composée avec la carte GPU : même chemin que l'export (carte hors écran, puis composeInto) */
export async function composeGpu(doc: PosterDoc, w: number, h: number) {
  await setupGpu();
  const restore = lendDoc(doc);
  try {
    const {canvas} = await renderMaplibreOffscreen(w, h);
    return await compose(doc, w, h, [canvas], 'maplibre');
  } finally { restore(); }
}
export {REF_W};

// ---------- Comparaison avec tolérance (moteur GPU seulement) ----------
// Les 61 références du moteur Fichier restent comparées SANS tolérance. Les références GPU sont produites et rejouées dans la même image
// de la CI (même Chromium, même rendu WebGL logiciel SwiftShader) : l'écart attendu est nul, la tolérance n'est qu'une marge contre le
// bruit de lissage des bords. Un pixel est « différent » si l'un de ses canaux s'écarte de plus de CHANNEL ; l'image est acceptée si ces
// pixels ne dépassent pas RATIO de sa surface. Les valeurs sont gardées assez étroites pour que chaque effet, comparé au rendu sans effet,
// les dépasse nettement (test « sensibilité » de gpu.test.ts). Documentées au § 3 de docs/strategie-tests-ivv.md.
export const TOL = {CHANNEL: 8, RATIO: 0.0002};
export interface Diff { differing: number; ratio: number; maxDelta: number }
export function diff(a: ImageData, b: ImageData): Diff {
  if (a.width !== b.width || a.height !== b.height) return {differing: a.width * a.height, ratio: 1, maxDelta: 255};
  let differing = 0, maxDelta = 0;
  for (let i = 0; i < a.data.length; i += 4) {
    const d = Math.max(Math.abs(a.data[i] - b.data[i]), Math.abs(a.data[i + 1] - b.data[i + 1]), Math.abs(a.data[i + 2] - b.data[i + 2]), Math.abs(a.data[i + 3] - b.data[i + 3]));
    if (d > maxDelta) maxDelta = d; if (d > TOL.CHANNEL) differing++;
  }
  return {differing, ratio: differing / (a.width * a.height), maxDelta};
}
