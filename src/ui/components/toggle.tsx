/* City Map Studio — Interrupteur : une case et son étiquette. */
export function Toggle({label, checked, onChange}: {label: string; checked: boolean; onChange: (v: boolean) => void}) {
  return <label class="tog">{label}
    <input type="checkbox" checked={checked} onChange={e => onChange((e.currentTarget as HTMLInputElement).checked)} />
  </label>;
}
