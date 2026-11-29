/* City Map Studio — Essai des Variantes (#119, #120) : mesure, avant de construire la fonction Variantes (priorité P0), le coût de
 * 6 à 9 vignettes tirées du document courant. Deux cas, car MapLibre ne tourne pas dans un Worker :
 *   - « theme » : une variante par thème ; chaque thème change les couleurs de la carte, donc une carte GPU est rendue par variante ;
 *   - « font »  : une variante par police ; la carte ne change pas, elle est rendue une fois et partagée par toutes les vignettes.
 * Les vignettes sont composées dans le Worker d'export. Lancé depuis « Mesures de performance » (Lieu › Avancé) ou __cms en ?test. */
import {FONTS, THEMES} from '../content/config.js';
import {lendState} from '../core/doc/store.js';
import {renderMaplibreOffscreen} from '../map/engines.js';
import {geom} from '../render/layout.js';
import {variantsInWorker, workerAvailable} from './export-worker.js';
import {perf} from '../core/perf.js';
import {doc, ui} from '../core/doc/state.js';
import {PosterDoc} from '../core/doc/schema.js';

type Mode = 'theme' | 'font';
const copy = (): PosterDoc => JSON.parse(JSON.stringify(doc));

/** Documents des variantes et clé qui les distingue */
function variantsOf(mode: Mode, n: number): {keys: string[]; docs: PosterDoc[]} {
  const count = Math.max(6, Math.min(9, n));
  if(mode === 'theme'){
    const keys = Object.keys(THEMES).filter(k => k !== doc.style.theme).slice(0, count);
    return {keys, docs: keys.map(k => { const d = copy(); d.style.theme = k; d.style.colors = {...THEMES[k].c}; return d; })};
  }
  const keys = Object.keys(FONTS).filter(k => k !== doc.style.typography.font).slice(0, count);
  return {keys, docs: keys.map(k => { const d = copy(); d.style.typography.font = k; d.style.typography.fontTitle = k; return d; })};
}

/** Cartes MapLibre d'un document à la taille de la vignette (une par lieu), rendues avec ses couleurs */
async function mapsOf(doc: PosterDoc, W: number, H: number): Promise<HTMLCanvasElement[]> {
  const restore = lendState({'style.theme': doc.style.theme, 'style.colors': doc.style.colors});
  try{
    const out: HTMLCanvasElement[] = [];
    for(const p of geom(doc, W, H).places) out.push((await renderMaplibreOffscreen(Math.max(1, Math.round(p.rect.w)), Math.max(1, Math.round(p.rect.h)), p.view)).canvas);
    return out;
  } finally { restore(); }
}

/** Rend `n` variantes (6 à 9) du document courant en vignettes de `w` px de large ; les pose dans #variants-trial (caché) */
export async function variantsTrial(n = 9, w = 300, mode: Mode = 'theme'){
  if(!workerAvailable()) throw new Error('Worker d\'export indisponible');
  const {keys, docs} = variantsOf(mode, n);
  const land = doc.output.orientation === 'landscape', W = land ? Math.round(w * 1.4142) : w, H = land ? w : Math.round(w * 1.4142);
  const long: number[] = [], po = typeof PerformanceObserver !== 'undefined' ? new PerformanceObserver(l => { for(const e of l.getEntries()) long.push(Math.round(e.duration)); }) : null;
  try{ po?.observe({type: 'longtask'}); }catch(e){}
  const t0 = performance.now();
  // Cartes GPU, sur la page : une par variante (thèmes) ou une seule, partagée (polices) ; aucune en moteur Fichier ou en mode Illustration
  let maps: (ImageBitmap | null)[][] = [], gpuRenders = 0;
  if(ui.engine === 'maplibre' && doc.kind !== 'illustration'){
    const shared = mode === 'font' ? await mapsOf(docs[0], W, H) : null;
    for(const d of docs){
      const cvs = shared || await mapsOf(d, W, H);
      maps.push(await Promise.all(cvs.map(c => createImageBitmap(c))));
      if(!shared){ gpuRenders += cvs.length; for(const c of cvs) c.width = c.height = 0; }
    }
    if(shared){ gpuRenders = shared.length; for(const c of shared) c.width = c.height = 0; }
  }
  const gpuMs = Math.round(performance.now() - t0);
  const r = await variantsInWorker(docs, W, H, maps);
  const totalMs = Math.round(performance.now() - t0);
  po?.disconnect();
  let box = document.getElementById('variants-trial');
  if(!box){ box = document.createElement('div'); box.id = 'variants-trial'; box.hidden = true; document.body.appendChild(box); }
  box.replaceChildren(...r.bitmaps.map((bm, i) => { const c = document.createElement('canvas'); c.width = bm.width; c.height = bm.height; c.title = keys[i];
    c.getContext('2d')!.drawImage(bm, 0, 0); bm.close(); return c; }));
  const res = {mode, engine: ui.engine, n: docs.length, size: [W, H], keys, gpuRenders, gpuMs, workerMs: r.workerMs, perMs: r.perMs, totalMs,
    postMs: r.postMs, longTasks: long, maxLongTask: long.length ? Math.max(...long) : 0};
  perf.add(mode === 'theme' ? 'variantes-theme' : 'variantes-police', totalMs,
    `${res.n} vignettes ${W} × ${H}, ${ui.engine === 'maplibre' ? `${gpuRenders} rendu(s) GPU en ${gpuMs} ms` : 'moteur Fichier'}, Worker ${r.workerMs} ms, ` +
    `${long.length} tâche(s) longue(s)${long.length ? ` (max ${res.maxLongTask} ms)` : ''}`);
  return res;
}
