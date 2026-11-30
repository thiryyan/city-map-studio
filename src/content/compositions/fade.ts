import type {CompositionDef} from '../layouts/types.js';

/** Fondu : la carte émerge du bas de l'illustration (dégradé) ; les textes occupent le haut */
export const fade = {id: 'fade', zones: {
  illus: {x: 0, y: 0, w: 'W', h: 'H'},
  map: {x: 0, y: 'H*0.58', w: 'W', h: 'H*0.42', fade: true},
  textArea: {x: 0, y: 0, w: 'W', h: 'H*0.58'},
}} as const satisfies CompositionDef;
