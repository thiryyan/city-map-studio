/* City Map Studio — Interrupteur : une case et son étiquette. */
export function Toggle({id, dataK, label, checked, onChange, class: cls, hidden}: {id?: string; dataK?: string; label: string; checked: boolean; onChange: (v: boolean, el: HTMLInputElement) => void; class?: string; hidden?: boolean}) {
  return <label class={'tog' + (cls ? ' ' + cls : '')} hidden={hidden}>{label}
    <input id={id} data-k={dataK} type="checkbox" checked={checked} onChange={e => onChange((e.currentTarget as HTMLInputElement).checked, e.currentTarget as HTMLInputElement)} />
  </label>;
}
