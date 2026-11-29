/* City Map Studio — Type d'affiche (Carte / Illustration / Carte + illustration) : choix de l'histoire, en tête de l'étape 1 (#130, option C).
 * Un rappel du type courant, avec « Changer », est affiché en tête de l'étape 3 (L'allure) et ramène à l'étape 1. */
import {render} from 'preact';
import {doc} from '../core/doc/state.js';
import {parts, revision} from '../core/doc/store.js';
import {setMode} from './illustration.js';
import {showTab} from './panel.js';

const KINDS: [string, string, preact.JSX.Element][] = [
  ['map', 'Carte', (<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M2 5l5-2 6 2 5-2v12l-5 2-6-2-5 2zM7 3v12M13 5v12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>)],
  ['illustration', 'Illustration', (<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><rect x="2.5" y="3" width="15" height="14" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="13" cy="7" r="1.8" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M3 15l5-5 4 4 2-2 3 3" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>)],
  ['map-illustration', 'Carte + illus.', (<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><rect x="2.5" y="2.5" width="15" height="15" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M4 9l3-3 3 3 2-2 4 2.5" fill="none" stroke="currentColor" stroke-width="1.3"/><circle cx="10" cy="13" r="2.6" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>)],
];
const NAMES: Record<string, string> = {map: 'Carte', illustration: 'Illustration', 'map-illustration': 'Carte + illustration'};

/** Les trois boutons (id `mode-seg` conservé pour les parcours) */
export function KindPicker() {
  parts.style.value; revision.value;
  return <div class="modes" id="mode-seg" role="group" aria-label="Type d'affiche">
    {KINDS.map(([v, label, icon]) => <button type="button" key={v} data-v={v} class={doc.kind === v ? 'on' : ''} aria-pressed={doc.kind === v} onClick={() => setMode(v)}>{icon}{label}</button>)}
  </div>;
}

/** Rappel du type courant, en tête de l'étape 3 */
export function KindNote() {
  parts.style.value; revision.value;
  return <p class="kindnote"><span>Type d'affiche : <b>{NAMES[doc.kind]}</b></span> <button type="button" class="lnk" id="btn-kind-change" onClick={() => { showTab('story'); requestAnimationFrame(() => document.getElementById('mode-seg')?.querySelector<HTMLElement>('.on')?.focus()); }}>Changer</button></p>;
}

export function mountKindNote(): void { render(<KindNote />, document.getElementById('kind-note-root')!); }
