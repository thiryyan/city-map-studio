import type {LayoutDef} from './types.js';
import {qrCorners, col, side} from './shared.js';

/** Souvenir : en-tête « Titre - Date », carte, pied « dédicace | noms » (portrait) ; carte et colonne (paysage) */
export const souvenir: LayoutDef = {
  id: 'souvenir', name: 'Souvenir',
  traits: {family: 'map', noSubtitle: true, fixedOrder: true},
  portrait: {paint: 'souvenir', ex: 'foot', after: {'map.h': 'map.h - ex'},
    zones: {map: {x: 'm', y: 'm + 0.104*U', w: 'W - 2*m', h: 'H - 2*m - 0.214*U'}}},
  landscape: {zones: {map: side, ...col('map.x + map.w')}},
  qr: qrCorners('map'),
};
