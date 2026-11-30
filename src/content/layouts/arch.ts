import type {LayoutDef} from './types.js';
import {qrCorners, CART_FIX, below, col} from './shared.js';

/** Arche : la carte dans une arche */
export const arch: LayoutDef = {
  id: 'arch', name: 'Arche',
  traits: {family: 'map', ring: true, arc: 'arch'},
  portrait: {ex: 'cart', after: CART_FIX,
    zones: {map: {x: 'm + 0.03*U', y: 'm + 0.02*U', w: 'W - 2*m - 0.06*U', h: 'H - 2*m - 0.40*U', shape: 'arch'}, text: below('map', 0.02)}},
  landscape: {zones: {map: {x: 'm', y: 'm', w: 'W*0.6 - m', h: 'H - 2*m', shape: 'arch'}, ...col('map.x + map.w')}},
  qr: qrCorners('map'),
};
