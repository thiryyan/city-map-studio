/* City Map Studio — Couleur : étiquette et sélecteur natif. */
import {useId} from 'preact/hooks';
export function ColorField({label, value, onChange}: {label: string; value: string; onChange: (v: string) => void}) {
  const id = useId();
  return <div class="swrow"><label for={id}>{label}</label>
    <input id={id} type="color" value={value} onInput={e => onChange((e.currentTarget as HTMLInputElement).value)} /></div>;
}
