/* City Map Studio — Choix parmi quelques options, en boutons (groupe nommé, état « appuyé »). */
export interface Option<T extends string> { value: T; label: string; title?: string; hidden?: boolean }
export function Segmented<T extends string>({label, options, value, onChange, wrap}:
  {label: string; options: Option<T>[]; value: T; onChange: (v: T) => void; wrap?: boolean}) {
  return <div class={'seg' + (wrap ? ' wrap' : '')} role="group" aria-label={label}>
    {options.filter(o => !o.hidden).map(o =>
      <button type="button" key={o.value} class={o.value === value ? 'on' : ''} aria-pressed={o.value === value} title={o.title}
        onClick={() => onChange(o.value)}>{o.label}</button>)}
  </div>;
}
