import type {LayoutDef} from './types.js';
import {qrCorners, below, col} from './shared.js';

/** Polaroid : photo carrée, dédicace en tête du cartouche */
export const polaroid: LayoutDef = {
  id: 'polaroid', name: 'Polaroid',
  traits: {family: 'map', frame: 'faint', rows: 'photo', order: ['dedication', 'names', 'title', 'date', 'coords', 'subtitle'], noSubtitle: true},
  portrait: {zones: {p: 'max(m, 0.07*U)', map: {x: 'p', y: 'p', w: 'W - 2*p', h: 'W - 2*p'}, text: below('map', 0.02)}},
  landscape: {zones: {p: 'max(m, 0.07*U)', d: 'H - 2*p', map: {x: 'p', y: 'p', w: 'd', h: 'd'}, ...col('map.x + map.w')}},
  qr: qrCorners('map'),
};
