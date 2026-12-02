/* City Map Studio — Barre des quatre étapes et bouton « Étape suivante » (lot 2 H2, #126).
 * Les étapes sont des onglets ARIA (flèches, Début, Fin) ; l'étape affichée est le signal `step` (src/ui/state.ts). */
import {render} from 'preact';
import {step, stepNotes, STEPS, type StepId} from './state.js';
import {isSheet, setFraming, setSheet} from './sheet.js';
import {ui} from '../core/doc/state.js';
import {Badge, conflictsOf} from './conflict-badges.js';
import {SearchButton} from './palette-host.js';

type Go = (id: StepId, focus?: boolean) => void;
let go: Go = () => {};

function StepBar() {
  const notes = stepNotes.value, cur = step.value;
  const choose = (id: StepId) => {
    if (isSheet()) {
      if (ui.framing) setFraming(false);
      if (ui.sheet === 'peek') setSheet('half');
      else if (id === cur) setSheet(ui.sheet === 'full' ? 'half' : 'full');
    }
    go(id);
  };
  const onKey = (e: KeyboardEvent) => {
    const i = STEPS.findIndex(s => s.id === cur);
    const j = ({ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: STEPS.length - 1} as Record<string, number>)[e.key]; if (j == null) return;
    e.preventDefault(); go(STEPS[(j + STEPS.length) % STEPS.length].id, true);
  };
  return <nav class="tabs" id="tabs" role="tablist" aria-label="Étapes de création" onKeyDown={onKey}>
    {STEPS.map(s => {
      const on = s.id === cur, note = notes[s.id];
      return <button key={s.id} role="tab" id={`tb-${s.id}`} data-tab={s.id} class={on ? 'on' : ''} aria-selected={on} aria-controls={`tab-${s.id}`}
        tabIndex={on ? 0 : -1} aria-describedby={note ? `tbdesc-${s.id}` : undefined} title={note || undefined} onClick={() => choose(s.id)}>
        {s.label}{note && <i class="tbd" aria-hidden="true" />}{!on && <Badge list={conflictsOf(s.id)} />}
      </button>;
    })}
    {STEPS.map(s => <span key={s.id} id={`tbdesc-${s.id}`} hidden>{stepNotes.value[s.id] || ''}</span>)}
  </nav>;
}
/** Barre des étapes et loupe de la palette de commandes (#166), sur la même rangée : toujours visibles, panneau replié compris */
function StepRow() {
  return <div class="steprow"><StepBar /><SearchButton /></div>;
}

/** « Étape suivante : le lieu » en bas de chaque étape sauf la dernière */
function NextStep({from}: {from: StepId}) {
  const i = STEPS.findIndex(s => s.id === from), n = STEPS[i + 1];
  if (!n) return null;
  return <button class="btn next" type="button" onClick={() => {
    go(n.id); document.querySelector<HTMLElement>('.tabbody')!.scrollTop = 0; if (isSheet() && ui.sheet === 'peek') setSheet('half');
  }}>Étape suivante : {n.next}<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" /></svg></button>;
}

/** Monte la barre et les boutons « Étape suivante » ; `showStep` change d'étape (src/ui/panel.ts : showTab) */
export function mountSteps(showStep: Go): void {
  go = showStep;
  render(<StepRow />, document.getElementById('stepbar')!);
  document.querySelectorAll<HTMLElement>('[data-next-step]').forEach(el => render(<NextStep from={el.dataset.nextStep as StepId} />, el));
}
