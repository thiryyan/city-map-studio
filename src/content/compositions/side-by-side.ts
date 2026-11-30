import type {CompositionDef} from '../layouts/types.js';

/** Côte à côte (affiche en paysage) : illustration à gauche, carte à droite */
export const sideBySide = {id: 'side-by-side', zones: {
  gap: '0.012*U', w: '(W - gap) / 2',
  illus: {x: 0, y: 0, w: 'w', h: 'H'},
  map: {x: 'w + gap', y: 0, w: 'w', h: 'H'},
  textArea: {same: 'illus'},
}} as const satisfies CompositionDef;
