import type {CompositionDef} from '../layouts/types.js';

/** Côte à côte (affiche en paysage) : illustration à gauche, carte à droite ; ligne de jonction libre `cut` en % de la largeur */
export const sideBySide = {id: 'side-by-side', zones: {
  gap: '0.012*U', f: 'cut >= 0 ? cut / 100 : 0.5', w: '(W - gap) * f',
  illus: {x: 0, y: 0, w: 'w', h: 'H'},
  map: {x: 'w + gap', y: 0, w: '(W - gap) * (1 - f)', h: 'H'},
  textArea: {same: 'illus'},
}} as const satisfies CompositionDef;
