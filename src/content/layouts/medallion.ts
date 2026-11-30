import type {LayoutDef} from './types.js';
import {qrCorners, below, col} from './shared.js';

/** Médaillon : la carte dans un disque */
export const medallion: LayoutDef = {
  id: 'medallion', name: 'Médaillon',
  traits: {family: 'map', ring: true, arc: 'circle'},
  portrait: {zones: {d: 'W - 2*m - 0.12*U', map: {x: '(W - d) / 2', y: 'm + 0.075*U', w: 'd', h: 'd', shape: 'circle'}, text: below('map', 0.02)}},
  landscape: {zones: {d: 'H - 2*m - 0.06*U', map: {x: 'm + 0.03*U', y: '(H - d) / 2', w: 'd', h: 'd', shape: 'circle'}, ...col('map.x + map.w')}},
  qr: qrCorners('map'),
};
