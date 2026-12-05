/* City Map Studio — Style MapLibre de masque d'effet (H5, #169, bloc A). Pur : transforme un style construit par buildStyle().
 *   - « water » : seules les couches d'eau (surfaces et cours d'eau), en blanc ; fond noir ;
 *   - « lights » : bâtiments et rues (jamais les parcs, l'eau ni le rail), en blanc ; fond noir.
 * Les motifs, contours, lueurs et crayonnés des effets de tracé n'entrent pas dans un masque. */
export type MapMask = 'water' | 'lights';
type Layer = {id: string; type: string; paint?: Record<string, unknown>; [k: string]: unknown};
type Style = {layers: Layer[]; [k: string]: unknown};

const KEEP: Record<MapMask, RegExp> = {
  water: /^(water|waterway)$/,   // la plaque décalée du riso (« …-plate ») n'entre pas dans le masque
  lights: /^(building|road-[\w-]+)$/,
};
const WHITE_PROP: Record<string, string> = {fill: 'fill-color', line: 'line-color'};

export function maskStyle(style: Style, kind: MapMask): Style {
  const layers: Layer[] = [{id: 'bg', type: 'background', paint: {'background-color': '#000000'}}];
  for (const l of style.layers) {
    if (l.type === 'background' || !KEEP[kind].test(l.id)) continue;
    const prop = WHITE_PROP[l.type]; if (!prop) continue;
    const paint: Record<string, unknown> = {...l.paint, [prop]: '#ffffff'};
    delete paint['fill-pattern']; delete paint['line-blur']; delete paint['fill-opacity'];   // lavis de l'aquarelle : masque plein
    if (l.type === 'fill') paint['fill-antialias'] = true;
    layers.push({...l, paint});
  }
  return {...style, layers};
}
