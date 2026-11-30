import type {LayoutDef, OrientDef} from './types.js';
import {qrCorners, CART_FIX, below} from './shared.js';

const zones = {map: {x: 'm', y: 'm', w: 'W - 2*m', h: 'H - 2*m - 0.30*U'}, text: below('map', 0.012)};
/** Lettres : le nom de la ville découpé dans la carte, un cartouche réduit dessous */
export const typo: LayoutDef = {
  id: 'typo', name: 'Lettres',
  traits: {family: 'map', letters: true, only: ['subtitle', 'coords', 'dedication', 'names', 'date', 'legend']},
  portrait: {ex: 'cart', after: CART_FIX, zones} as OrientDef,
  landscape: {zones},
  qr: qrCorners('map'),
};
