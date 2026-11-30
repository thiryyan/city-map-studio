/* City Map Studio — Exporter la Série (#127) : les fichiers sont produits affiche par affiche, par le même chemin que l'export d'une
 * affiche (exportInWorker : composition et encodage dans le Worker, 10 × 15 ou A4, PNG ou PDF), avec la progression « 3 / 6 ».
 * Chaque affiche prend la place du document en cours le temps de son export (sans que la Série la suive), puis l'affiche ouverte revient.
 * Fichiers téléchargés un à un, ou réunis dans une archive ZIP (Chrome Android demande une autorisation pour des téléchargements multiples).
 * Annulation : entre deux affiches (une affiche en cours d'encodage se termine, son fichier est écarté). */
import {signal} from '@preact/signals-core';
import {toast} from '../core/dom.js';
import {replaceState} from '../core/doc/store.js';
import {orderedItems, posterOf, seriesFileName, type Series} from '../core/doc/series.js';
import {zipStore} from '../core/zip.js';
import {doc, ui} from '../core/doc/state.js';
import {slug} from '../core/text.js';
import {needConsent} from '../services/consent.js';
import {osmData} from '../map/map-state.js';
import {exportInWorker, workerAvailable} from '../view/export-worker.js';
import {emit} from '../core/events.js';
import {hist} from '../core/doc/history.js';
import {active, seriesNow, withoutSync} from './series-session.js';

/** Progression de l'export : affiches faites, total, état annoncé ; null : aucun export en cours */
export const progress = signal<{done: number; total: number; text: string} | null>(null);
let cancelled = false;
export const cancelExport = () => { cancelled = true; };

function download(blob: Blob, name: string): void {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
const pause = (ms: number) => new Promise<void>(r => setTimeout(r, ms));

/** Exporte toutes les affiches de la Série ouverte ; renvoie le nombre de fichiers produits */
export async function exportSeries(mode: 'files' | 'zip'): Promise<number> {
  const s0 = seriesNow.peek(), a = active.peek(); if (!s0 || !a || progress.peek()) return 0;
  if (!workerAvailable()) { toast('L’export d’une Série demande un navigateur récent (Worker d’export).', true); return 0; }
  if (ui.engine === 'maplibre' && doc.kind !== 'illustration' && !needConsent(() => { void exportSeries(mode); })) return 0;
  if (ui.engine !== 'maplibre' && doc.kind !== 'illustration' && !osmData) { toast('Importez d’abord un fichier de données.', true); return 0; }
  const series: Series = s0, items = orderedItems(series), files: {name: string; data: Blob}[] = [], back = a.itemId;
  const keep = {past: [...hist.past], future: [...hist.future], cur: hist.cur};   // l'export ne laisse aucune étape dans l'historique
  cancelled = false; progress.value = {done: 0, total: items.length, text: `Export 0 / ${items.length}`};
  try {
    await withoutSync(async () => {
      for (const [i, item] of items.entries()) {
        if (cancelled) break;
        progress.value = {done: i, total: items.length, text: `Export ${i + 1} / ${items.length} : ${item.texts.title}`};
        replaceState(posterOf(series, item.id));
        const out = await exportInWorker(t => { progress.value = {done: i, total: items.length, text: `Export ${i + 1} / ${items.length} : ${t}`}; });
        if (cancelled) break;
        const ext = doc.output.fileType === 'pdf' ? 'pdf' : 'png', name = seriesFileName(series, i, item, ext);
        if (mode === 'files') { download(out.blob, name); await pause(600); } else files.push({name, data: out.blob});
        progress.value = {done: i + 1, total: items.length, text: `Export ${i + 1} / ${items.length}`};
      }
      if (!cancelled && mode === 'zip') { progress.value = {done: items.length, total: items.length, text: 'Création de l’archive…'}; download(await zipStore(files), `serie-${slug(series.name)}.zip`); }
    });
  } catch (e) { toast('Export de la Série impossible : ' + ((e as Error).message || e), true); }
  finally {
    // L'affiche ouverte reprend sa place
    await withoutSync(async () => { replaceState(posterOf(seriesNow.peek() ?? series, back)); });
    emit('history:applied', {viewChanged: true}); hist.past = keep.past; hist.future = keep.future; hist.cur = keep.cur; hist.quietUntil = Date.now() + 2500; emit('history:changed');
  }
  const done = progress.value?.done ?? 0, was = cancelled; progress.value = null;
  if (was) toast(`Export annulé après ${done} affiche${done > 1 ? 's' : ''}`);
  else toast(`Série exportée : ${items.length} fichier${items.length > 1 ? 's' : ''}${mode === 'zip' ? ' dans une archive' : ''}`);
  return was ? done : items.length;
}
