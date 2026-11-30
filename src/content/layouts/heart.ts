import type {LayoutDef} from './types.js';
import {qrCorners, below, col} from './shared.js';

/** Cœur : la carte dans un cœur */
export const heart: LayoutDef = {
  id: 'heart', name: 'Cœur',
  traits: {family: 'map', ring: true},
  portrait: {zones: {d: 'W - 2*m - 0.10*U', map: {x: '(W - d) / 2', y: 'm + 0.05*U', w: 'd', h: 'd*0.92', shape: 'heart'}, text: below('map', 0.025)}},
  landscape: {zones: {d: 'H - 2*m - 0.06*U', map: {x: 'm + 0.03*U', y: '(H - d*0.92) / 2', w: 'd', h: 'd*0.92', shape: 'heart'}, ...col('map.x + map.w')}},
  qr: qrCorners('map'),
};
