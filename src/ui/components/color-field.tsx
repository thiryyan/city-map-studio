/* City Map Studio — Couleur : sélecteur natif, avec son étiquette visible (`label` enveloppant) ou, avec `bare`, nommé seulement
 * pour les lecteurs d'écran (puces de couleurs voisines). `data-c` désigne la teinte réglée. */
export function ColorField({label, value, onChange, id, dataC, bare}: {label: string; value: string; onChange: (v: string) => void; id?: string; dataC?: string; bare?: boolean}) {
  const input = <input type="color" id={id} data-c={dataC} aria-label={bare ? label : undefined} value={value} onInput={e => onChange((e.currentTarget as HTMLInputElement).value)} />;
  return bare ? input : <label>{input}<span>{label}</span></label>;
}
