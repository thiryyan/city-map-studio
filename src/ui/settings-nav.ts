/* City Map Studio — Mener à un réglage du panneau (Horizon 5, lot 1, #166).
 * Partagé par les badges d'incompatibilité (src/ui/conflict-badges.tsx) et la palette de commandes (src/ui/command-palette.tsx) :
 * l'étape s'affiche, les sections repliées qui contiennent le réglage s'ouvrent, le panneau défile jusqu'à lui, le focus s'y pose
 * et un contour bref le signale (même effet que l'inspecteur sur l'affiche). */
import type {Setting} from '../content/settings.js';
import type {StepId} from '../content/settings-sections.js';
import {ui} from '../core/doc/state.js';
import {panelScroll} from '../view/preview.js';
import {openMoreAround} from './more-sections.js';
import {showTab} from './panel.js';
import {isSheet, setFraming, setSheet} from './sheet.js';

/** Élément du panneau qui porte le réglage (`sel`, sinon `[data-k="champ"]`), ou null (section absente dans ce contexte) */
export function elementOf(s: Pick<Setting, 'step' | 'sel' | 'field'>): HTMLElement | null {
  const sel = s.sel ?? (s.field ? `[data-k="${s.field}"]` : undefined); if (!sel) return null;
  const root = s.step ? document.getElementById('tab-' + s.step) : document;
  return root?.querySelector<HTMLElement>(sel) ?? null;
}

/** Contour bref autour du réglage (étiquette de la case, bloc du curseur, ou l'élément lui-même) */
export function flashField(el: HTMLElement): void {
  const box = el.closest<HTMLElement>('label.tog, .slider, .f, .row') ?? el;
  box.classList.remove('field-flash'); void box.offsetWidth; box.classList.add('field-flash');
  setTimeout(() => box.classList.remove('field-flash'), 1200);
}

/** Affiche l'étape et le réglage, lui donne le focus ; rend false s'il n'est pas dans le panneau (barre d'actions, commande).
 *  Ne lit pas le registre complet (chargé avec la palette) : l'entrée suffit, ou {step, field} pour un badge. */
export function goToSetting(set: {step?: StepId; sel?: string; field?: string}): boolean {
  if (!set.step) return false;
  if (ui.framing) setFraming(false);   // quitter la Modification libère le panneau
  showTab(set.step);
  const el = elementOf(set); if (!el) return false;
  openMoreAround(el);
  if (isSheet() && ui.sheet === 'peek') setSheet('half');
  setTimeout(() => {
    panelScroll.to(el, 'center', true);
    const f = el.matches('input,select,textarea,button,summary,[tabindex]') ? el : el.querySelector<HTMLElement>('input,select,textarea,button') ?? el;
    f.focus({preventScroll: true}); flashField(el);
  }, 60);
  return true;
}
