/* City Map Studio — Parcours Express (#127) : « Créer en cinq gestes » — (1) une histoire (#151, ignorable), (2) lieu, (3) date et titre, (4) une Variante, (5) export.
 * Aucun réglage nouveau : Express n'enchaîne que des commandes existantes (recherche et position du lieu, champs de texte, adoption d'une
 * Variante, format et export). Chaque écran a « Plus tard » : la fenêtre se ferme et l'on retrouve le parcours complet, rien n'est perdu
 * (chaque geste est déjà appliqué à l'affiche). Fenêtre plein écran ; son contenu n'existe dans la page que pendant le parcours. */
import {render} from 'preact';
import {useEffect, useMemo, useState} from 'preact/hooks';
import {signal} from '@preact/signals';
import {doc} from '../core/doc/state.js';
import {parts} from '../core/doc/store.js';
import {frDate, isoFromFr} from '../core/text.js';
import {envWarning} from '../core/ui-signals.js';
import {geocoder} from '../services/geocoder.js';
import {exportPoster} from '../features/export.js';
import {adoptVariant} from '../features/adopt-variant.js';
import {setBoost, setFileType, setFormat} from '../features/presets.js';
import {PRINT_BOOSTS, PRINT_BOOST_LABELS} from '../content/enums.js';
import {closeDialog, openDialog, showTab} from '../core/port.js';
import {dlgCancel} from './dialogs.js';
import {applyField} from './field.js';
import {Segmented} from './components/segmented.js';
import {StoryCards} from './story-cards.js';
import {GPS} from './icons.js';
import {geoBusy, locateMe, pickWithCity, search, searchOnline, searchView, type Found} from './panel-search.js';
import {cancelGrid, loadGrid, VariantGrid} from './step-variants.js';
import {holdWorker} from '../view/export-worker.js';
import {warmVariants} from '../features/variants-grid.js';
import {generateVariants} from '../features/variants.js';
import {addPlace, removePlace} from '../features/series-session.js';
import {toast} from '../core/dom.js';

/** 0 : l'histoire (parcours complet seulement) ; 1 à 4 : lieu, date et titre, Variante, export (en mode « add » : 1 lieu, 2 titre et date) */
type ExStep = 0 | 1 | 2 | 3 | 4;
const isOpen = signal(false), exStep = signal<ExStep>(1), picked = signal('');
/** « full » : les cinq gestes ; « add » : ajouter un lieu à la Série ouverte (lieu, puis titre et date) */
const mode = signal<'full' | 'add'>('full');
let added: string | null = null;
const TITLES_ADD: Record<number, string> = {1: 'Où est ce nouveau lieu ?', 2: 'Titre et date de cette affiche'};
const TITLES: Record<ExStep, string> = {0: 'Quelle histoire ?', 1: 'Où cela s’est-il passé ?', 2: 'Quel titre, quelle date ?', 3: 'Laquelle vous plaît ?', 4: 'Prête à imprimer'};

/** Ouvre le parcours (premier lancement, étape L'histoire) */
export function openExpress(m: 'full' | 'add' = 'full'): void {
  if (m === 'add') { added = addPlace(); if (!added) return; } else added = null;
  mode.value = m; exStep.value = m === 'add' ? 1 : 0; picked.value = ''; isOpen.value = true; openDialog('express');
}
/** « Plus tard » : ferme le parcours ; l'affiche garde ce qui a été fait, le parcours complet reprend */
export function closeExpress(): void {
  cancelGrid(); isOpen.value = false; closeDialog('express');
  if (mode.value === 'add' && added) { removePlace(added); added = null; toast('Ajout annulé'); }   // « Annuler » : l'affiche ajoutée est retirée
}
/** Fin de l'ajout d'un lieu : l'affiche reste dans la Série */
function finishAdd(): void { added = null; isOpen.value = false; closeDialog('express'); toast('Lieu ajouté à la Série'); }

function Place() {
  const v = searchView.value, [text, setText] = useState(''), warn = envWarning.value;
  const submit = useMemo(() => geocoder.debounceSubmit((x: string) => { void search(x); }, 300), []);
  const choose = (it: Found) => { pickWithCity(it); picked.value = it.name || it.display.split(',')[0]; exStep.value = 2; };
  return <>
    {warn && <div class="warn"><b>{warn[0]}</b>{' ' + warn[1]}</div>}
    <form class="row" autocomplete="off" onSubmit={e => { e.preventDefault(); if (text.trim()) submit(text); }}>
      <input class="grow" type="search" id="ex-q" placeholder="Ex. : Château de Blois" enterkeyhint="search" aria-label="Adresse ou ville" value={text} onInput={e => setText((e.currentTarget as HTMLInputElement).value)} />
      <button class="btn" type="submit" disabled={v.busy}>Chercher</button>
    </form>
    {'geolocation' in navigator && <button class="btn wide mt8" id="ex-geo" type="button" disabled={geoBusy.value} onClick={locateMe}>{GPS}Ma position actuelle</button>}
    <ul class="results" id="ex-results" aria-label="Résultats de la recherche" aria-busy={v.busy ? 'true' : undefined}>
      {v.msg && <li class="msg">{v.msg}</li>}
      {v.items.map((it, i) => <li class="res" key={it.key + i}>
        <div class="t" id={`ex-res-${i}`}>{it.display}</div>
        {it.maps && <div class={'hint' + (it.maps.length ? ' ok' : '')}>{it.maps.length ? `Carte gardée : ${it.maps.join(', ')}` : 'Pas de carte gardée pour ce lieu'}</div>}
        <button type="button" class="btn sm pri" aria-describedby={`ex-res-${i}`} onClick={() => choose(it)}>Choisir ce lieu</button></li>)}
      {v.offlineQ && !v.busy && <li class="msg"><button type="button" class="btn sm" id="ex-search-online" onClick={() => { void searchOnline(v.offlineQ); }}>Chercher « {v.offlineQ} » en ligne</button></li>}
    </ul>
    <p class="sr-only" role="status" aria-live="polite">{v.status}</p>
  </>;
}

function Texts() {
  const T = parts.texts.value, iso = isoFromFr(T.date);
  return <>
    {picked.value && <p class="hint">Lieu choisi : <b>{picked.value}</b></p>}
    <label class="f"><span>Titre</span><input type="text" id="ex-title" class="grow" value={T.title} onInput={e => applyField('texts.title', (e.currentTarget as HTMLInputElement).value)} /></label>
    <label class="f"><span>Date</span><input type="date" id="ex-date" class="grow" value={iso}
      onChange={e => { const t = frDate((e.currentTarget as HTMLInputElement).value); if (t) { applyField('texts.date', t); applyField('style.typography.show.date', true); } }} /></label>
    <p class="hint">Les autres textes (sous-titre, dédicace, noms) restent modifiables dans « L’histoire ».</p>
  </>;
}

function Looks() {
  useEffect(() => { holdWorker(true); warmVariants(doc, generateVariants(doc, 0)); loadGrid(); return () => holdWorker(false); }, []);
  return <>
    <p class="hint">Touchez l’affiche qui vous plaît : elle devient la vôtre (« Annuler » dans l’application pour revenir).</p>
    <VariantGrid big onAdopt={v => { adoptVariant(v); exStep.value = 4; }} />
  </>;
}

function Output() {
  const o = parts.output.value;
  return <>
    <p class="hint">Choisissez le format ; le fichier est une image PNG haute définition.</p>
    <Segmented id="ex-format" label="Format d'impression" value={o.format === 'a4' ? 'a4' : '10x15'} onChange={v => { setFormat(v); setFileType('png'); }}
      options={[{value: '10x15', label: '10 × 15 cm'}, {value: 'a4', label: 'A4'}]} />
    <p class="hint">Impression maison sur papier glacé : le renfort évite une affiche pâle (l'aperçu ne change pas).</p>
    <Segmented id="ex-boost" label="Renfort pour l'impression" value={o.boost} onChange={setBoost}
      options={PRINT_BOOSTS.map(k => ({value: k, label: PRINT_BOOST_LABELS[k]!}))} />
  </>;
}

function Express() {
  if (!isOpen.value) return null;
  const n = exStep.value, add = mode.value === 'add', total = add ? 2 : 5, shown = add ? n : n + 1;
  return <div class="express-box">
    <p class="ex-count" id="express-count">{add ? 'Lieu' : 'Geste'} {shown} sur {total}</p>
    <div class="ex-dots" aria-hidden="true">{Array.from({length: total}, (_, i) => <i key={i} class={i + 1 <= shown ? 'on' : ''} />)}</div>
    <h2 id="express-title">{add ? TITLES_ADD[n] : TITLES[n]}</h2>
    <div class="ex-body">{n === 0 ? <StoryCards id="ex-stories" onPick={() => { exStep.value = 1; }} /> : n === 1 ? <Place /> : n === 2 ? <Texts /> : n === 3 ? <Looks /> : <Output />}</div>
    <div class="ex-foot">
      <button type="button" class="btn" id="ex-later" onClick={closeExpress}>{add ? 'Annuler' : 'Plus tard'}</button>
      {n === 1 && <button type="button" class="btn pri" id="ex-next" onClick={() => { exStep.value = 2; }}>{add ? 'Garder ce lieu' : 'Garder le lieu actuel'}</button>}
      {n === 2 && (add ? <button type="button" class="btn pri" id="ex-add" onClick={finishAdd}>Ajouter à la Série</button>
      : <button type="button" class="btn pri" id="ex-next" onClick={() => { exStep.value = 3; }}>Continuer</button>)}
      {(n === 0 || n === 3) && <button type="button" class="btn" id="ex-skip" onClick={() => { exStep.value = n ? 4 : 1; }}>Passer</button>}
      {n === 4 && <button type="button" class="btn pri" id="ex-export" onClick={() => { closeExpress(); showTab('object'); void exportPoster(); }}>Exporter l’affiche</button>}
    </div>
  </div>;
}

/** Monte le parcours dans la fenêtre plein écran de index.html */
export function mountExpress(): void {
  dlgCancel.express = closeExpress;
  render(<Express />, document.getElementById('express-root')!);
}
export const expressState = {isOpen, exStep, mode, openExpress, closeExpress};

/** Bouton « Créer en cinq gestes » (premier lancement, L'histoire) */
export function ExpressButton({id, class: cls = 'btn wide', label = 'Créer en cinq gestes'}: {id: string; class?: string; label?: string}) {
  return <button type="button" class={cls} id={id} onClick={() => openExpress()}>{label}</button>;
}
