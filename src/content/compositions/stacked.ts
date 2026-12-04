import type {CompositionDef} from '../layouts/types.js';

/** Empilé : illustration en haut (moitié, deux tiers, ou ligne de jonction libre `cut` en %), carte en bas, filet couleur papier entre les deux */
export const stacked = {id: 'stacked', zones: {
  gap: '0.012*U', f: "cut >= 0 ? cut / 100 : split == 'two-thirds' ? 2/3 : 0.5",
  illus: {x: 0, y: 0, w: 'W', h: 'H*f'},
  map: {x: 0, y: 'H*f + gap', w: 'W', h: 'H - H*f - gap'},
  textArea: {same: 'illus'},
}} as const satisfies CompositionDef;
