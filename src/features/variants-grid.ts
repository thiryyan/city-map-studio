/* City Map Studio — Rendu progressif de la grille des Variantes (#127) : calcule les vignettes d'une liste de variantes du document
 * courant, une par une, et rend chacune dès qu'elle est prête.
 *   - cartes partagées d'abord : une seule carte GPU (celle du document) sert aux six vignettes, la première arrive après ~0,4 s ;
 *   - cartes propres ensuite : une carte GPU par vignette (thème, ambiance), la même carte MapLibre hors écran réutilisée par
 *     setStyle (mlReuse : pas de nouveau contexte WebGL ni de tuiles rechargées) ;
 *   - composition dans le Worker d'export (aucune tâche longue sur la page : seule la création du contexte WebGL, une fois par grille) ;
 *   - annulable à tout moment (le document change, l'étape se ferme).
 * Moteur Fichier ou illustration seule : aucune carte GPU, tout se compose dans le Worker. */
import {lendState} from '../core/doc/store.js';
import {ui} from '../core/doc/state.js';
import type {PosterDoc} from '../core/doc/schema.js';
import {withScene} from '../core/scene.js';
import {context2d, createCanvas} from '../core/canvas.js';
import {perf} from '../core/perf.js';
import {geom} from '../render/layout.js';
import {composeInto} from '../render/compose.js';
import {loadFonts} from '../render/fonts.js';
import {mlReuse, renderMaplibreOffscreen} from '../map/engines.js';
import {osmData} from '../map/map-state.js';
import {thumbsInWorker, warmWorker, workerAvailable} from '../view/export-worker.js';
import {applyVariant, type Variant} from './variants.js';

/** Largeur des vignettes (px) : celle des relevés du lot 3 (300 × 424) */
export const THUMB_W = 300;
export interface GridStats { thumbs: number; firstMs: number; totalMs: number; gpuRenders: number; mapsCreated: number; mapsReused: number; cancelled: boolean }
export interface GridRun { cancel(): void; done: Promise<GridStats> }

/** Dimensions d'une vignette pour l'orientation du document */
export function thumbSize(d: PosterDoc, w = THUMB_W): [number, number] {
  const land = d.output.orientation === 'landscape';
  return land ? [Math.round(w * Math.SQRT2), w] : [w, Math.round(w * Math.SQRT2)];
}

/** Style prêté le temps de rendre la carte d'une variante : tout ce que lit le style MapLibre et la géométrie du gabarit */
const lentOf = (d: PosterDoc) => JSON.parse(JSON.stringify({
  'style.theme': d.style.theme, 'style.colors': d.style.colors, 'style.effects': d.style.effects, 'style.layers': d.style.layers, 'style.layout': d.style.layout,
  'style.stroke': d.style.stroke, 'style.waterScale': d.style.waterScale, 'style.focusRadius': d.style.focusRadius,
}));
/** Cartes MapLibre d'un document à la taille de la vignette (une par lieu), rendues avec son style */
async function mapsOf(d: PosterDoc, W: number, H: number): Promise<HTMLCanvasElement[]> {
  const restore = lendState(lentOf(d));
  try{
    const out: HTMLCanvasElement[] = [];
    for(const p of withScene({doc: d, ui: {}}, () => geom(d, W, H)).places)
      out.push((await renderMaplibreOffscreen(Math.max(1, Math.round(p.rect.w)), Math.max(1, Math.round(p.rect.h)), p.view)).canvas);
    return out;
  } finally { restore(); }
}
const toBitmaps = (cvs: HTMLCanvasElement[]) => Promise.all(cvs.map(c => createImageBitmap(c)));
const release = (cvs: HTMLCanvasElement[] | null) => { for(const c of cvs || []) c.width = c.height = 0; };

/** Repli sans Worker (navigateur ancien) : composition sur la page, une vignette à la fois */
async function composeOnPage(d: PosterDoc, W: number, H: number, maps: HTMLCanvasElement[]): Promise<ImageBitmap> {
  await withScene({doc: d, ui: {}}, () => loadFonts());
  const cv = createCanvas(W, H);
  composeInto(context2d(cv), {doc: d, W, H, maps, osm: osmData ?? null, engine: ui.engine});
  return createImageBitmap(cv as ImageBitmapSource);
}

/** Précharge les polices du Worker pour les variantes d'un document (ouverture de l'étape L'allure) */
export const warmVariants = (base: PosterDoc, variants: Variant[]) => warmWorker([base, ...variants.map(v => applyVariant(base, v))]).catch(() => {});

/** Lance le rendu des vignettes ; `onThumb(i, bitmap)` reçoit chacune dès qu'elle est prête (le bitmap appartient à l'appelant) */
export function startGrid(base: PosterDoc, variants: Variant[], onThumb: (i: number, bm: ImageBitmap) => void, width = THUMB_W): GridRun {
  let cancelled = false;
  const run = async (): Promise<GridStats> => {
    const [W, H] = thumbSize(base, width), docs = variants.map(v => applyVariant(base, v));
    const gpu = ui.engine === 'maplibre' && base.kind !== 'illustration', t0 = performance.now(), stats: GridStats = {thumbs: 0, firstMs: 0, totalMs: 0, gpuRenders: 0, mapsCreated: 0, mapsReused: 0, cancelled: false};
    const order = [...variants.keys()].sort((a, b) => Number(variants[a].needsOwnMap) - Number(variants[b].needsOwnMap) || a - b);   // cartes partagées d'abord
    let shared: HTMLCanvasElement[] | null = null;
    if(gpu) mlReuse(true);
    try{
      for(const i of order){
        if(cancelled) break;
        let cvs: HTMLCanvasElement[] = [], maps: ImageBitmap[] = [];
        if(gpu){
          if(variants[i].needsOwnMap){ cvs = await mapsOf(docs[i], W, H); stats.gpuRenders += cvs.length; }
          else{ if(!shared){ shared = await mapsOf(base, W, H); stats.gpuRenders += shared.length; } cvs = shared; }
          if(cancelled){ release(variants[i].needsOwnMap ? cvs : null); break; }
          maps = await toBitmaps(cvs); if(variants[i].needsOwnMap) release(cvs);
        }
        let bm: ImageBitmap;
        if(workerAvailable()) bm = (await thumbsInWorker([docs[i]], W, H, [maps]))[0];
        else{ bm = await composeOnPage(docs[i], W, H, cvs); for(const m of maps) m.close(); }
        if(cancelled){ bm.close(); break; }
        if(!stats.thumbs) stats.firstMs = Math.round(performance.now() - t0);
        stats.thumbs++; onThumb(i, bm);
      }
    } finally {
      release(shared);
      if(gpu){ const r = mlReuse(false); stats.mapsCreated = r.created; stats.mapsReused = r.reused; }
    }
    stats.totalMs = Math.round(performance.now() - t0); stats.cancelled = cancelled;
    if(!cancelled) perf.add('variantes-grille', stats.totalMs, `${stats.thumbs} vignettes ${W} × ${H}, première en ${stats.firstMs} ms, ${stats.gpuRenders} rendu(s) GPU (${stats.mapsCreated} carte(s) créée(s), ${stats.mapsReused} réutilisée(s))`);
    return stats;
  };
  return {cancel: () => { cancelled = true; }, done: run()};
}
