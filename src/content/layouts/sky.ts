import type {LayoutDef} from './types.js';
import {qrCorners, below, colVars} from './shared.js';

/** Ciel : le ciel du jour J dans un disque, la carte en bandeau, le cartouche dessous (ou à droite) */
export const sky: LayoutDef = {
  id: 'sky', name: 'Ciel',
  traits: {family: 'sky', frame: 'hairline'},
  portrait: {zones: {d: '0.62*U', sky: {x: '(W - d) / 2', y: 'm + 0.04*U', w: 'd', h: 'd', shape: 'circle'},
    map: {x: 'm', y: 'sky.y + d + 0.045*U', w: 'W - 2*m', h: '0.20*U'}, text: below('map', 0.01)}},
  landscape: {zones: {d: 'H - 2*m', sky: {x: 'm', y: 'm', w: 'd', h: 'd', shape: 'circle'}, ...colVars('sky.x + d'),
    map: {x: 'cx0', y: 'm', w: 'cw', h: '0.40*U'},
    text: {cx: 'cx0 + cw/2', maxW: 'cw', y0: 'map.y + map.h + 0.01*U', avail: 'H - m - (map.y + map.h + 0.01*U)', mode: 'top', x: 'cx0', w: 'cw'}}},
  qr: qrCorners('map'),
};
