/* City Map Studio — Choix parmi quelques options, en boutons (groupe nommé, état « appuyé »). */
export interface Option<T extends string> { value: T; label: string; title?: string; hidden?: boolean; disabled?: boolean; class?: string }
export function Segmented<T extends string>({id, label, options, value, onChange, wrap, class: cls}:
  {id?: string; class?: string; label: string; options: Option<T>[]; value: T; onChange: (v: T) => void; wrap?: boolean}) {
  return <div id={id} class={'seg' + (wrap ? ' wrap' : '') + (cls ? ' ' + cls : '')} role="group" aria-label={label}>
    {options.filter(o => !o.hidden).map(o =>
      <button type="button" key={o.value} data-v={o.value} class={((o.class ?? '') + (o.value === value ? ' on' : '')).trim()} aria-pressed={o.value === value} title={o.title} disabled={o.disabled}
        onClick={() => onChange(o.value)}>{o.label}</button>)}
  </div>;
}
