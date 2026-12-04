import type {CompositionDef} from '../layouts/types.js';

/** Fondu : la carte émerge du bas de l'illustration (dégradé) ; les textes occupent le haut ; hauteur de la zone d'illustration libre `cut` en % */
export const fade = {id: 'fade', zones: {
  f: 'cut >= 0 ? cut / 100 : 0.58', g: 'cut >= 0 ? 1 - cut / 100 : 0.42',
  illus: {x: 0, y: 0, w: 'W', h: 'H'},
  map: {x: 0, y: 'H*f', w: 'W', h: 'H*g', fade: true},
  textArea: {x: 0, y: 0, w: 'W', h: 'H*f'},
}} as const satisfies CompositionDef;
