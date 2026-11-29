/* City Map Studio — Grille de choix à cartes (gabarits, styles de repère…) : une carte = une vignette, un nom, une note.
 * `data-v` porte la valeur (lue par les parcours de test) ; le nom est un texte direct de la carte. */
import type {ComponentChildren} from 'preact';
export interface Choice<T extends string> { value: T; label: string; note?: string; thumb?: ComponentChildren }
export function ChoiceGrid<T extends string>({label, choices, value, onChange, id, class: cls = 'cards'}:
  {label: string; choices: Choice<T>[]; value: T | null; onChange: (v: T) => void; id?: string; class?: string}) {
  return <div class={cls} id={id} role="group" aria-label={label}>
    {choices.map(c =>
      <button type="button" key={c.value} data-v={c.value} class={'card' + (c.value === value ? ' on' : '')} aria-pressed={c.value === value}
        onClick={() => onChange(c.value)}>{c.thumb}{c.label}{c.note && <small>{c.note}</small>}</button>)}
  </div>;
}
