import type {LayoutDef} from './types.js';
import {qrCorners, colVars} from './shared.js';

/** Voyage : carte pleine largeur, carnet de texte (« box ») sous la carte ou à droite */
export const travel: LayoutDef = {
  id: 'travel', name: 'Voyage',
  traits: {family: 'map', fixedOrder: true},
  portrait: {zones: {map: {x: 0, y: 0, w: 'W', h: 'H - 0.42*U'}, box: {x: 'm', y: 'map.h', w: 'W - 2*m', h: 'H - map.h - m'}}},
  landscape: {zones: {map: {x: 0, y: 0, w: 'W*0.6', h: 'H'}, ...colVars('map.x + map.w'), box: {x: 'cx0', y: 'm', w: 'cw', h: 'H - 2*m'}}},
  qr: qrCorners('map'),
};
