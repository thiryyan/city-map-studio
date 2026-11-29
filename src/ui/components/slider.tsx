/* City Map Studio — Curseur : étiquette, valeur lue, champ « range ».
 * Au toucher, la garde contre le réglage accidentel au défilement (#92, src/ui/slider-guard.ts) s'applique à tout champ
 * « range » du panneau : ce composant n'a rien à ajouter. */
import {useId} from 'preact/hooks';

export function Slider({id: fixed, outId, wrapId, hidden, class: cls, dataK, label, min, max, step = 1, value, onInput, format = String, unit = ''}:
  {id?: string; outId?: string; wrapId?: string; hidden?: boolean; class?: string; dataK?: string; label: string; min: number; max: number; step?: number; value: number; onInput: (v: number) => void; format?: (v: number) => string; unit?: string}) {
  const auto = useId(), id = fixed ?? auto;
  return <div id={wrapId} hidden={hidden} class={'slider' + (cls ? ' ' + cls : '')}>
    <label for={id}>{label}</label>
    <output id={outId} for={id}>{format(value)}{unit}</output>
    <input id={id} data-k={dataK} type="range" min={min} max={max} step={step} value={value}
      onInput={e => onInput(+(e.currentTarget as HTMLInputElement).value)} />
  </div>;
}
