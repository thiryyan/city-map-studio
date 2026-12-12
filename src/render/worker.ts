/* City Map Studio — Worker d'export (#119) : compose l'affiche dans un OffscreenCanvas et encode le PNG ou le PDF,
 * hors du fil principal. La page lui envoie le document, les cartes MapLibre déjà rendues (ImageBitmap, transférées), les
 * données du moteur Fichier, l'illustration et les données du ciel ; il renvoie le fichier. Même code de rendu que la page
 * (src/render/compose.ts) : aperçu et export concordent. Aucun DOM, aucun état partagé avec la page. */

import {IS} from '../core/illustration-state.js';
import type {OsmData} from '../core/osm-types.js';
import {composeInto} from './compose.js';
import {boostCanvas} from './print-boost.js';
import type {MapLabel} from './map-labels.js';
import './poster-wave.js';   // onde sonore (#167) : le Worker la contient (chargée à la demande sur la page)
import './poster-qr.js';   // code QR (#141) : le Worker le contient (chargé à la demande sur la page)
import {context2d} from '../core/canvas.js';
import {fontsReady, loadFonts, registerFontFaces} from './fonts.js';
import {pdfFromJpeg, withDpi} from './encode.js';
import {withScene} from '../core/scene.js';
import {PosterDoc} from '../core/doc/schema.js';

/** Travail demandé par la page */
export type WorkerJob = {
  id: number; doc: PosterDoc; W: number; H: number; engine: 'maplibre' | 'file';
  /** Fichier voulu : PNG (résolution inscrite) ou PDF (JPEG dans une page) */
  pdf: boolean; dpi: number; mm: number[]; title: string;
  maps: (ImageBitmap | null)[];
  /** Noms sur la carte lus dans les tuiles GPU (#187, lot 11), un jeu par lieu */
  labels?: (MapLabel[] | null | undefined)[];
  /** Débord du cadre (#187, lot 12), moteur GPU : eau du cadre agrandi, une par lieu */
  overflow?: (ImageBitmap | null)[];
  /** Loupe (#187, lot 18), moteur GPU : carte agrandie du médaillon */
  loupe?: ImageBitmap | null;
  /** Données du moteur Fichier : envoyées une fois par jeu de données (id), ensuite seulement l'id */
  osm: {id: number; data?: OsmData} | null;
  sky?: {data: unknown; mw: unknown};
  illus?: {full: ImageBitmap; prev: ImageBitmap; w: number; h: number; name: string; size: number; ref: string} | null;
  /** Adresse de la racine du site (polices) */
  base: string;
};
/** Essai des Variantes (#119, derrière ?test) : plusieurs documents rendus en vignettes, rendues en une fois */
export type VariantsJob = {
  id: number; docs: PosterDoc[]; W: number; H: number; engine: 'maplibre' | 'file';
  /** Cartes MapLibre de chaque variante (une par lieu), rendues sur la page ; vide en moteur Fichier */
  maps: (ImageBitmap | null)[][]; osm: WorkerJob['osm'];
  /** Préchargement : charge les polices des documents puis répond sans rien composer (étape L'allure ouverte) */
  warm?: boolean; sky?: WorkerJob['sky']; illus?: WorkerJob['illus']; base: string;
};
/** Réponses du Worker */
export type WorkerReply =
  | {id: number; type: 'variants'; bitmaps: ImageBitmap[]; perMs: number[]; ms: number}
  | {id: number; type: 'step'; text: string}
  | {id: number; type: 'done'; blob: Blob; preview: Blob | null; fontWarn: boolean; ms: number}
  | {id: number; type: 'error'; message: string};

type Port = {postMessage(m: WorkerReply, t?: Transferable[]): void; onmessage: ((e: MessageEvent<WorkerJob | VariantsJob>) => void) | null};
const port = globalThis as unknown as Port;
const osmCache = new Map<number, OsmData>();
let fontsDone: Promise<void> | null = null;

function declareFonts(base: string){
  return fontsDone ??= fetch(new URL('lib/fonts/fonts.css', base)).then(r => r.ok ? r.text() : '').then(css => { registerFontFaces(css, new URL('lib/fonts/', base).href); }).catch(() => {});
}

/** Ressources communes : polices, ciel, données du moteur Fichier, illustration ; renvoie les données OSM du travail */
async function prepare(job: {id: number; doc: PosterDoc; base: string; osm: WorkerJob['osm']; sky?: WorkerJob['sky']; illus?: WorkerJob['illus']}, step: (t: string) => void){
  step('Chargement des polices…'); await declareFonts(job.base);
  const scene = {doc: job.doc, ui: {}};
  await withScene(scene, () => loadFonts()); const fontWarn = !withScene(scene, () => fontsReady());
  if(job.sky){ (globalThis as {SKY_DATA?: unknown}).SKY_DATA = job.sky.data; (globalThis as {SKY_MW?: unknown}).SKY_MW = job.sky.mw; }
  if(job.osm){ if(job.osm.data) osmCache.set(job.osm.id, job.osm.data); }
  if(job.illus){ const i = job.illus; IS.img = {full: i.full as unknown as HTMLCanvasElement, prev: i.prev as unknown as HTMLCanvasElement, w: i.w, h: i.h, name: i.name, size: i.size, ref: i.ref, url: null}; }
  return {fontWarn, osm: job.osm ? osmCache.get(job.osm.id) ?? null : null};
}

async function runVariants(job: VariantsJob){
  const t0 = performance.now(), bitmaps: ImageBitmap[] = [], perMs: number[] = [];
  const {osm} = await prepare({...job, doc: job.docs[0]}, () => {});
  for(const doc of job.docs.slice(1)) await withScene({doc, ui: {}}, () => loadFonts());   // polices de chaque variante
  if(job.warm){ port.postMessage({id: job.id, type: 'variants', bitmaps: [], perMs: [], ms: Math.round(performance.now() - t0)}); return; }
  for(const [i, doc] of job.docs.entries()){
    const t = performance.now(), cv = new OffscreenCanvas(job.W, job.H);
    composeInto(context2d(cv), {doc, W: job.W, H: job.H, maps: job.maps[i] || [], osm, engine: job.engine});
    bitmaps.push(cv.transferToImageBitmap()); perMs.push(Math.round(performance.now() - t));
  }
  for(const m of job.maps.flat()) m?.close();
  port.postMessage({id: job.id, type: 'variants', bitmaps, perMs, ms: Math.round(performance.now() - t0)}, bitmaps);
}

async function run(job: WorkerJob){
  const t0 = performance.now(), step = (text: string) => port.postMessage({id: job.id, type: 'step', text});
  const {fontWarn, osm} = await prepare(job, step);
  step('Composition de l\'affiche…');
  const cv = new OffscreenCanvas(job.W, job.H);
  composeInto(context2d(cv), {doc: job.doc, W: job.W, H: job.H, maps: job.maps, labels: job.labels, overflow: job.overflow, loupe: job.loupe, osm, engine: job.engine, boost: (c, w, h) => boostCanvas(c, w, h, job.doc.output.boost)});
  for(const m of [...job.maps, ...(job.overflow || []), job.loupe]) m?.close();
  step(job.pdf ? 'Création du PDF…' : `Encodage PNG ${job.dpi} DPI…`);
  const blob0 = await cv.convertToBlob(job.pdf ? {type: 'image/jpeg', quality: 0.95} : {type: 'image/png'});
  const blob = job.pdf ? pdfFromJpeg(new Uint8Array(await blob0.arrayBuffer()), job.W, job.H, job.mm, job.title || 'Affiche') : await withDpi(blob0, job.dpi);
  port.postMessage({id: job.id, type: 'done', blob, preview: job.pdf ? blob0 : null, fontWarn, ms: Math.round(performance.now() - t0)});
}

port.onmessage = e => {
  const job = e.data;
  ('docs' in job ? runVariants(job) : run(job)).catch(err => port.postMessage({id: job.id, type: 'error', message: String((err as Error)?.message || err)}));
};
