/* City Map Studio — Interrupteur : une case et son étiquette. */
export function Toggle({id, dataK, label, checked, onChange}: {id?: string; dataK?: string; label: string; checked: boolean; onChange: (v: boolean) => void}) {
  return <label class="tog">{label}
    <input id={id} data-k={dataK} type="checkbox" checked={checked} onChange={e => onChange((e.currentTarget as HTMLInputElement).checked)} />
  </label>;
}
