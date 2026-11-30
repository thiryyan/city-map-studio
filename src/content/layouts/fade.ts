import type {LayoutDef} from './types.js';
import {qrCorners, col, text} from './shared.js';

/** Fondu : la carte se fond dans le papier, le cartouche calé en bas */
export const fade: LayoutDef = {
  id: 'fade', name: 'Fondu',
  traits: {family: 'map', fade: true},
  portrait: {zones: {map: {x: 0, y: 0, w: 'W', h: 'H*0.80'}, text: text({y0: 'H - m - 0.345*U', avail: '0.56*U', mode: 'bottom'})}},
  landscape: {zones: {map: {x: 0, y: 0, w: 'W*0.64', h: 'H'}, ...col('map.x + map.w')}},
  qr: qrCorners('map'),
};
