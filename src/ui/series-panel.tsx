/* City Map Studio — Séries (#127), étape L'objet : section « Séries » et barre de la Série ouverte.
 * « Créer une Série à partir de cette affiche » ; liste des affiches en vignettes (même rendu que les Variantes, composé dans le Worker,
 * affichage progressif) ; « Ajouter un lieu » (recherche, puis titre et date : parcours Express réduit à deux gestes) ; réordonner ; supprimer ;
 * toucher une affiche l'ouvre dans les quatre étapes ; « Exporter la Série » affiche par affiche, avec progression et annulation ;
 * fichier de configuration (export / import). La barre, en tête du panneau, rappelle la Série ouverte et porte le bandeau « Ce réglage
 * change les N affiches de la Série ». */
import {render} from 'preact';
import {useEffect, useRef, useState} from 'preact/hooks';
import {signal} from '@preact/signals';
import {orderedItems, posterOf, SERIES_MAX_ITEMS, type Series} from '../core/doc/series.js';
import {startThumbs, thumbSize, type GridRun} from '../features/variants-grid.js';
import {active, createFromCurrent, exportConfig, importConfig, leaveSeries, movePlace, notice, openItem, openSeries, removePlace, removeSeries, renameCurrent, saveSeriesNow, seriesList, seriesNow} from '../features/series-session.js';
import {cancelExport, exportSeries, progress} from '../features/series-export.js';
import {getSeries} from '../storage/series.js';
import {holdWorker} from '../view/export-worker.js';
import {showTab} from '../core/port.js';
import {Fold} from './components/section.js';
import {openExpress} from './express.js';
import {step} from './state.js';

/** Vignettes des affiches, rangées par contenu (une affiche inchangée n'est pas recomposée) : au plus 24 gardées */
const thumbs = signal<Record<string, ImageBitmap>>({});
const cache = new Map<string, ImageBitmap>();
const keyOf = (d: unknown) => JSON.stringify(d);
let run: GridRun | null = null;

/** Compose les vignettes manquantes de la Série ouverte, une par une */
function loadThumbs(s: Series): void {
  run?.cancel(); run = null;
  const items = orderedItems(s), docs = items.map(i => posterOf(s, i.id)), keys = docs.map(keyOf);
  const need = docs.map((d, i) => ({d, k: keys[i]})).filter(x => !cache.has(x.k));
  const publish = () => { thumbs.value = Object.fromEntries(keys.filter(k => cache.has(k)).map(k => [k, cache.get(k)!])); };
  publish();
  if (!need.length) return;
  const mine = startThumbs(need.map(x => x.d), need.map(() => true), null, (i, bm) => { cache.set(need[i].k, bm); publish(); }, 300, 'serie-vignettes');
  run = mine;
  mine.done.then(() => { while (cache.size > 24) { const [old] = cache.keys(); cache.get(old)?.close(); cache.delete(old); } publish(); }).catch(() => {});
}

function Thumb({bm, d}: {bm?: ImageBitmap; d: Series['shared'] & {}}) {
  const ref = useRef<HTMLCanvasElement>(null), [w, h] = thumbSize({output: d.output} as never, 100);
  useEffect(() => { const c = ref.current; if (!c || !bm) return; try { c.width = bm.width; c.height = bm.height; c.getContext('2d')!.drawImage(bm, 0, 0); } catch { /* bitmap libéré */ } }, [bm]);
  return <canvas ref={ref} width={w} height={h} aria-hidden="true" />;
}

function Items({s}: {s: Series}) {
  const items = orderedItems(s), cur = active.value?.itemId, t = thumbs.value;
  return <ul class="series-items" id="series-items" aria-label="Affiches de la Série">
    {items.map((it, i) => {
      const key = keyOf(posterOf(s, it.id)), bm = t[key], open = it.id === cur, name = it.texts.title || 'Sans titre';
      return <li key={it.id} class={'sitem' + (open ? ' on' : '')} data-item={it.id}>
        <button type="button" class={'vthumb' + (bm ? ' ready' : '')} aria-pressed={open} aria-label={`Affiche ${i + 1} : ${name}${open ? ' (ouverte)' : ''}`} onClick={() => openItem(it.id)}>
          <Thumb bm={bm} d={s.shared} /></button>
        <span class="sname">{i + 1}. {name}</span>
        <span class="sbtns">
          <button type="button" class="btn sm" aria-label={`Monter l'affiche ${i + 1}`} disabled={i === 0} onClick={() => movePlace(it.id, -1)}>↑</button>
          <button type="button" class="btn sm" aria-label={`Descendre l'affiche ${i + 1}`} disabled={i === items.length - 1} onClick={() => movePlace(it.id, 1)}>↓</button>
          <button type="button" class="btn sm" aria-label={`Supprimer l'affiche ${i + 1} : ${name}`} disabled={items.length <= 1} onClick={() => removePlace(it.id)}>✕</button>
        </span>
      </li>;
    })}
  </ul>;
}

/** Série ouverte : nom, affiches, ajout, export, fichier, sortie */
function Open({s}: {s: Series}) {
  const pr = progress.value, pdf = s.shared.output.fileType === 'pdf', fmt = s.shared.output.format === '10x15' ? '10 × 15 cm' : s.shared.output.format.toUpperCase();
  return <>
    <label class="f"><span>Nom de la Série</span>
      <input type="text" id="series-name" class="grow" maxLength={80} value={s.name} onChange={e => renameCurrent((e.currentTarget as HTMLInputElement).value)} /></label>
    <p class="hint">Touchez une affiche pour la régler dans les quatre étapes : un réglage de <b>style</b> s'applique à toute la Série, un réglage de <b>lieu ou de texte</b> à cette affiche seule.</p>
    <Items s={s} />
    <button type="button" class="btn wide" id="series-add" disabled={s.items.length >= SERIES_MAX_ITEMS} onClick={() => openExpress('add')}>Ajouter un lieu</button>
    <h3>Exporter la Série</h3>
    <p class="hint">Un fichier par affiche, en {fmt} ({pdf ? 'PDF' : 'PNG'}) : le format et le type de fichier se règlent dans « Rendu ».</p>
    {pr ? <div class="series-progress"><p id="series-progress" role="status" aria-live="polite">{pr.text}</p>
      <progress max={pr.total} value={pr.done} aria-label="Avancement de l'export" />
      <button type="button" class="btn" id="series-cancel" onClick={cancelExport}>Annuler</button></div>
      : <div class="row"><button type="button" class="btn pri grow" id="series-export" onClick={() => { void exportSeries('files'); }}>Exporter la Série</button>
        <button type="button" class="btn grow" id="series-export-zip" onClick={() => { void exportSeries('zip'); }}>En une archive .zip</button></div>}
    <button type="button" class="btn pri wide mt8" id="series-save" onClick={() => { void saveSeriesNow(); }}>Enregistrer la Série</button>
    <p class="hint">La Série s'enregistre aussi à chaque modification, dans ce navigateur.</p>
    <div class="row mt8"><button type="button" class="btn grow" id="series-config" onClick={() => exportConfig(s)}>Télécharger le fichier</button>
      <button type="button" class="btn grow" id="series-leave" onClick={() => { void leaveSeries(); }}>Quitter la Série</button></div>
  </>;
}

/** Séries enregistrées : ouvrir, supprimer ; créer ; importer */
function Library() {
  const list = seriesList.value, [name, setName] = useState('Les villes de notre vie'), [ask, setAsk] = useState('');
  return <>
    <p class="hint">« Les villes de notre vie » : 3 à 6 affiches au style commun ; seuls les lieux, les textes et les dates changent.</p>
    <form class="row" id="series-form" onSubmit={e => { e.preventDefault(); void createFromCurrent(name); }}>
      <input type="text" id="series-new-name" class="grow" maxLength={80} aria-label="Nom de la nouvelle Série" value={name} onInput={e => setName((e.currentTarget as HTMLInputElement).value)} />
      <button type="submit" class="btn pri" id="series-create">Créer une Série à partir de cette affiche</button></form>
    <ul class="saves" id="series-list" aria-label="Séries enregistrées">
      {list.map(r => <li key={r.id}><span class="sname">{r.name} <small>{r.series.items.length} affiche{r.series.items.length > 1 ? 's' : ''}</small></span>
        <span class="sbtns"><button type="button" class="btn sm" onClick={() => { const s = getSeries(r.id); if (s) void openSeries(s); }}>Ouvrir</button>
          {ask === r.id ? <button type="button" class="btn sm on" onClick={() => { setAsk(''); void removeSeries(r.id); }}>Confirmer</button>
            : <button type="button" class="btn sm" aria-label={`Supprimer la Série ${r.name}`} onClick={() => setAsk(r.id)}>Supprimer</button>}</span></li>)}
    </ul>
    <label class="btn wide mt8">Importer une Série<input type="file" id="series-import" accept=".json,application/json" hidden
      onChange={e => { const t = e.currentTarget as HTMLInputElement; if (t.files?.[0]) void importConfig(t.files[0]); t.value = ''; }} /></label>
  </>;
}

/** Section « Séries » de l'étape L'objet */
export function SeriesSection() {
  const s = seriesNow.value, shown = step.value === 'object' && !!s, count = seriesList.value.length;
  useEffect(() => {
    if (!shown || !s) return;
    holdWorker(true); const t = setTimeout(() => loadThumbs(s), cache.size ? 500 : 0);
    return () => { clearTimeout(t); holdWorker(false); };
  }, [shown, s]);
  useEffect(() => () => { run?.cancel(); }, []);
  return <Fold id="fold-series" headId="series-title" title="Séries" current={s ? `« ${s.name} » · ${s.items.length} affiche${s.items.length > 1 ? 's' : ''}` : count ? `${count} enregistrée${count > 1 ? 's' : ''}` : 'Aucune'}>
    {s ? <Open s={s} /> : <Library />}
  </Fold>;
}

/** Barre de la Série ouverte, en tête du panneau : rappel, bandeau de changement de style, sortie */
function SeriesBar() {
  const a = active.value, s = seriesNow.value, n = notice.value;
  if (!a || !s) return null;
  const items = orderedItems(s), at = items.findIndex(i => i.id === a.itemId), cur = items[at];
  return <div class="series-bar" id="series-bar" role="region" aria-label="Série ouverte">
    <span class="series-bar-t">Série « {s.name} » · affiche {at + 1} / {items.length}{cur ? ` · ${cur.texts.title}` : ''}</span>
    <button type="button" class="btn sm" id="series-bar-list" onClick={() => { showTab('object'); document.getElementById('fold-series')?.setAttribute('open', ''); document.getElementById('fold-series')?.scrollIntoView({block: 'start'}); }}>Affiches</button>
    <button type="button" class="btn sm" id="series-bar-leave" onClick={() => { void leaveSeries(); }}>Quitter</button>
    <p class="series-notice" id="series-notice" role="status" aria-live="polite" hidden={!n}>{n}</p>
  </div>;
}

export function mountSeriesBar(): void { render(<SeriesBar />, document.getElementById('series-bar-root')!); }
