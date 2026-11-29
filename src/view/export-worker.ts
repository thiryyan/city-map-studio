/* City Map Studio — Export en Worker : côté page (#119).
 * La page prépare ce que seul le fil principal sait faire (polices de la page, cartes MapLibre rendues par le GPU), le Worker
 * (src/render/worker.ts) compose l'affiche, l'encode en PNG ou en PDF et renvoie le fichier. La page ne fait que transférer
 * des bitmaps : aucune tâche longue pendant la composition. Sans Worker module ni OffscreenCanvas, l'export reste sur le fil principal. */

import {exportSpec} from '../core/geo/geo.js';
import {geom} from '../render/layout.js';
import {IS} from '../core/illustration-state.js';
import type {OsmData} from '../core/osm-types.js';
import type {VariantsJob, WorkerJob, WorkerReply} from '../render/worker.js';
import {prepareCompose} from './preview.js';
import {osmData} from '../map/map-state.js';
import {doc, ui} from '../core/doc/state.js';
import {PosterDoc} from '../core/doc/schema.js';

/** Résultat d'un export : fichier final, image JPEG du PDF (aperçu), avertissements */
export type ExportOut = {blob: Blob; preview: Blob | null; warn: boolean; fontWarn: boolean; ms: number};

declare const __RENDER_WORKER__: string;   // adresse du Worker, posée par le build (scripts/build.mjs)
const IDLE_MS = 30000;   // Worker libéré au repos : polices, données et images ne restent pas en mémoire (iOS)
let worker: Worker | null = null, idleT = 0, nextId = 1, skySent = false, failed = false, held = 0;
const pending = new Map<number, {done: (r: Extract<WorkerReply, {type: 'done' | 'variants'}>) => void; fail: (e: Error) => void; step: (t: string) => void}>();
const osmIds = new WeakMap<OsmData, number>(), osmSent = new Set<number>();
let osmSeq = 0;

/** Le navigateur sait-il faire l'export en Worker ? (Worker module, OffscreenCanvas, bitmaps, page servie en http) */
export function workerAvailable(){
  return !failed && typeof __RENDER_WORKER__ !== 'undefined' && typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined'
    && typeof createImageBitmap === 'function' && 'convertToBlob' in OffscreenCanvas.prototype && /^https?:$/.test(location.protocol);
}
function stop(reason?: Error){
  clearTimeout(idleT); worker?.terminate(); worker = null; skySent = false; osmSent.clear();
  for(const p of pending.values()) p.fail(reason || new Error('Worker arrêté')); pending.clear();
}
function start(){
  if(worker) return worker;
  const w = worker = new Worker(new URL(__RENDER_WORKER__, document.baseURI), {type: 'module'});
  w.onmessage = e => {
    const r = e.data as WorkerReply, p = pending.get(r.id); if(!p) return;
    if(r.type === 'step') p.step(r.text);
    else { pending.delete(r.id); if(r.type === 'done' || r.type === 'variants') p.done(r); else if(r.type === 'error') p.fail(new Error(r.message));
      clearTimeout(idleT); idleT = window.setTimeout(() => { if(!pending.size && !held) stop(); }, IDLE_MS); }
  };
  w.onerror = e => { failed = true; stop(new Error('Worker d\'export indisponible : ' + (e.message || 'erreur de chargement'))); };
  return w;
}
const bitmapOf = (c: CanvasImageSource) => createImageBitmap(c as ImageBitmapSource);

/** Compose et encode l'affiche dans le Worker ; rejette si le Worker échoue (l'appelant se replie sur le fil principal) */
export async function exportInWorker(step: (t: string) => void): Promise<ExportOut> {
  const spec = exportSpec(), {W, H, dpi} = spec, pdf = doc.output.fileType === 'pdf';
  const {imgs, warn, fontWarn: pageFontWarn} = await prepareCompose(W, H, step);
  const w = start(), id = nextId++, transfer: Transferable[] = [];
  const maps = await Promise.all(imgs.map(async c => c ? await bitmapOf(c) : null));
  for(const c of imgs) if(c){ c.width = c.height = 0; }
  for(const m of maps) if(m) transfer.push(m);
  const job: WorkerJob = {id, doc: JSON.parse(JSON.stringify(doc)), W, H, engine: ui.engine, pdf, dpi, mm: spec.mm, title: doc.texts.title || 'Affiche', maps,
    osm: null, base: document.baseURI};
  if(ui.engine === 'file' && osmData){
    let oid = osmIds.get(osmData); if(oid === undefined){ oid = ++osmSeq; osmIds.set(osmData, oid); }
    job.osm = osmSent.has(oid) ? {id: oid} : {id: oid, data: osmData}; osmSent.add(oid);
  }
  if(geom(doc, W, H).sky && !skySent){ job.sky = {data: globalThis.SKY_DATA, mw: globalThis.SKY_MW}; skySent = true; }
  if(doc.kind !== 'map' && IS.img){
    const [full, prev] = await Promise.all([bitmapOf(IS.img.full), bitmapOf(IS.img.prev)]);
    job.illus = {full, prev, w: IS.img.w, h: IS.img.h, name: IS.img.name, size: IS.img.size, ref: IS.img.ref}; transfer.push(full, prev);
  }
  return new Promise<ExportOut>((resolve, reject) => {
    pending.set(id, {step, fail: reject, done: r => r.type !== 'done' ? reject(new Error('réponse inattendue')) : resolve({blob: r.blob, preview: r.preview, warn, fontWarn: pageFontWarn || r.fontWarn, ms: r.ms})});
    try{ w.postMessage(job, transfer); }catch(e){ pending.delete(id); reject(e as Error); }
  });
}

/** Essai des Variantes : rend les documents en vignettes dans le Worker, avec leurs cartes MapLibre déjà rendues sur la page (moteur
 *  Vectoriel GPU) ou les données du moteur Fichier ; mesure le temps et l'occupation du fil principal (tâches longues, > 50 ms). */
export async function variantsInWorker(docs: PosterDoc[], W: number, H: number, maps: (ImageBitmap | null)[][] = []){
  const w = start(), id = nextId++, t0 = performance.now(), long: number[] = [];
  const po = typeof PerformanceObserver !== 'undefined' ? new PerformanceObserver(l => { for(const e of l.getEntries()) long.push(Math.round(e.duration)); }) : null;
  try{ po?.observe({type: 'longtask'}); }catch(e){}
  const job: VariantsJob = {id, docs, W, H, engine: ui.engine, maps, osm: null, base: document.baseURI};
  if(osmData){ let oid = osmIds.get(osmData); if(oid === undefined){ oid = ++osmSeq; osmIds.set(osmData, oid); } job.osm = osmSent.has(oid) ? {id: oid} : {id: oid, data: osmData}; osmSent.add(oid); }
  const tPost = performance.now();
  const r = await new Promise<Extract<WorkerReply, {type: 'variants'}>>((resolve, reject) => {
    pending.set(id, {step: () => {}, fail: reject, done: m => m.type === 'variants' ? resolve(m) : reject(new Error('réponse inattendue'))});
    w.postMessage(job, maps.flat().filter((m): m is ImageBitmap => !!m));
  });
  const back = performance.now(), total = Math.round(back - t0); await new Promise(res => setTimeout(res, 100)); po?.disconnect();
  return {bitmaps: r.bitmaps, perMs: r.perMs, workerMs: r.ms, totalMs: total, postMs: Math.round(back - tPost - r.ms), longTasks: long};
}

/** Garde le Worker (donc ses polices) pendant toute la durée de l'étape L'allure au lieu de 30 s (#127) ; `false` rend la main au minuteur */
export function holdWorker(on: boolean){
  held = Math.max(0, held + (on ? 1 : -1));
  if(!held){ clearTimeout(idleT); idleT = window.setTimeout(() => { if(!pending.size && !held) stop(); }, IDLE_MS); }
  else clearTimeout(idleT);
}
/** Données du moteur Fichier du travail : envoyées une fois par jeu de données, ensuite seulement l'identifiant */
function osmJob(): VariantsJob['osm'] {
  if(!osmData) return null;
  let oid = osmIds.get(osmData); if(oid === undefined){ oid = ++osmSeq; osmIds.set(osmData, oid); }
  const job = osmSent.has(oid) ? {id: oid} : {id: oid, data: osmData}; osmSent.add(oid); return job;
}
/** Précharge les polices des documents dans le Worker (étape L'allure ouverte) : la première vignette n'attend pas leur chargement */
export async function warmWorker(docs: PosterDoc[]): Promise<void> {
  if(!workerAvailable() || !docs.length) return;
  const w = start(), id = nextId++;
  await new Promise<void>((resolve, reject) => {
    pending.set(id, {step: () => {}, fail: reject, done: () => resolve()});
    w.postMessage({id, docs, W: 1, H: 1, engine: ui.engine, maps: [], osm: null, base: document.baseURI, warm: true} satisfies VariantsJob);
  });
}
/** Compose des vignettes dans le Worker (sans mesure) ; les cartes MapLibre déjà rendues sont transférées, une liste par document */
export async function thumbsInWorker(docs: PosterDoc[], W: number, H: number, maps: (ImageBitmap | null)[][]): Promise<ImageBitmap[]> {
  const w = start(), id = nextId++, job: VariantsJob = {id, docs, W, H, engine: ui.engine, maps, osm: ui.engine === 'file' ? osmJob() : null, base: document.baseURI};
  if(docs.some(d => geom(d, W, H).sky) && !skySent){ job.sky = {data: globalThis.SKY_DATA, mw: globalThis.SKY_MW}; skySent = true; }
  if(docs.some(d => d.kind !== 'map') && IS.img){
    const [full, prev] = await Promise.all([bitmapOf(IS.img.full), bitmapOf(IS.img.prev)]);
    job.illus = {full, prev, w: IS.img.w, h: IS.img.h, name: IS.img.name, size: IS.img.size, ref: IS.img.ref};
    const r = await post(w, id, job, [...maps.flat().filter((m): m is ImageBitmap => !!m), full, prev]); return r.bitmaps;
  }
  return (await post(w, id, job, maps.flat().filter((m): m is ImageBitmap => !!m))).bitmaps;
}
function post(w: Worker, id: number, job: VariantsJob, transfer: Transferable[]){
  return new Promise<Extract<WorkerReply, {type: 'variants'}>>((resolve, reject) => {
    pending.set(id, {step: () => {}, fail: reject, done: m => m.type === 'variants' ? resolve(m) : reject(new Error('réponse inattendue'))});
    try{ w.postMessage(job, transfer); }catch(e){ pending.delete(id); reject(e as Error); }
  });
}
