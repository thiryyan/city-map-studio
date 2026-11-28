/* City Map Studio — Essai des Variantes (#119, derrière ?test seulement) : prépare 6 à 9 variantes du document courant (thèmes), les fait
 * rendre en vignettes par le Worker et mesure le temps et l'occupation du fil principal. Prépare la fonction Variantes de l'Horizon 2
 * (priorité P0) : aucune interface publique ici, seulement la mesure. */
import {THEMES} from '../content/config.js';
import {st} from '../core/doc/state.js';
import {variantsInWorker, workerAvailable} from './export-worker.js';

/** Rend `n` variantes (6 à 9) du document courant, une par thème, en vignettes de `w` px de large ; les pose dans #variantsTrial (créé au besoin) */
export async function variantsTrial(n = 9, w = 300){
  if(!workerAvailable()) throw new Error('Worker d\'export indisponible');
  const keys = Object.keys(THEMES).filter(k => k !== st.theme).slice(0, Math.max(6, Math.min(9, n)));
  const docs = keys.map(k => { const d = JSON.parse(JSON.stringify(st)); d.theme = k; d.colors = {...THEMES[k].c}; return d; });
  const H = Math.round(w * (st.orient === 'landscape' ? 1 / 1.4142 : 1.4142));
  const W = st.orient === 'landscape' ? Math.round(w * 1.4142) : w;
  const r = await variantsInWorker(docs, W, H);
  let box = document.getElementById('variantsTrial');
  if(!box){ box = document.createElement('div'); box.id = 'variantsTrial'; box.hidden = true; document.body.appendChild(box); }
  box.replaceChildren(...r.bitmaps.map((bm, i) => { const c = document.createElement('canvas'); c.width = bm.width; c.height = bm.height; c.title = keys[i];
    c.getContext('2d')!.drawImage(bm, 0, 0); bm.close(); return c; }));
  return {n: docs.length, size: [W, H], themes: keys, workerMs: r.workerMs, perMs: r.perMs, totalMs: r.totalMs, postMs: r.postMs, longTasks: r.longTasks};
}
