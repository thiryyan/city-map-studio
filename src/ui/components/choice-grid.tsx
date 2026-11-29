/* City Map Studio — Grille de choix à cartes (thèmes, gabarits, ambiances) : une carte = une vignette, un nom, une note. */
import type {ComponentChildren} from 'preact';
export interface Choice<T extends string> { value: T; label: string; note?: string; thumb?: ComponentChildren }
export function ChoiceGrid<T extends string>({label, choices, value, onChange, class: cls = 'cards'}:
  {label: string; choices: Choice<T>[]; value: T | null; onChange: (v: T) => void; class?: string}) {
  return <div class={cls} role="group" aria-label={label}>
    {choices.map(c =>
      <button type="button" key={c.value} class={'card' + (c.value === value ? ' on' : '')} aria-pressed={c.value === value}
        onClick={() => onChange(c.value)}>{c.thumb}<span>{c.label}</span>{c.note && <small>{c.note}</small>}</button>)}
  </div>;
}
