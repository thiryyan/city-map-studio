/* City Map Studio — Curseur : étiquette, valeur lue, champ « range ».
 * Au toucher, la garde contre le réglage accidentel au défilement (#92, src/ui/slider-guard.ts) s'applique à tout champ
 * « range » du panneau : ce composant n'a rien à ajouter. */
import {useId} from 'preact/hooks';

export function Slider({label, min, max, step = 1, value, onInput, format = String, unit = ''}:
  {label: string; min: number; max: number; step?: number; value: number; onInput: (v: number) => void; format?: (v: number) => string; unit?: string}) {
  const id = useId();
  return <div class="slider">
    <label for={id}>{label}</label>
    <output for={id}>{format(value)}{unit}</output>
    <input id={id} type="range" min={min} max={max} step={step} value={value}
      onInput={e => onInput(+(e.currentTarget as HTMLInputElement).value)} />
  </div>;
}
