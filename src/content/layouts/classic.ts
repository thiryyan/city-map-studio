import type {LayoutDef} from './types.js';
import {qrCorners, CART_FIX, below, col, side} from './shared.js';

/** Cadre : carte entre deux filets, cartouche dessous */
export const classic: LayoutDef = {
  id: 'classic', name: 'Cadre',
  traits: {family: 'map', frame: 'double'},
  portrait: {ex: 'cart', after: CART_FIX, zones: {map: {x: 'm', y: 'm', w: 'W - 2*m', h: 'H - 2*m - 0.36*U'}, text: below('map', 0.014)}},
  landscape: {zones: {map: side, ...col('map.x + map.w')}},
  qr: qrCorners('map'),
};
