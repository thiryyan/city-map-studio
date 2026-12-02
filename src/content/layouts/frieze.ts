import type {LayoutDef} from './types.js';
import {qrCorners, colVars, text} from './shared.js';

/** Frise (Road Trip, #152) : la carte principale, parcourue par les lieux numérotés, et dessous (paysage : à droite) la frise chronologique des étapes
 *  (numéro, date, nom du lieu). La frise remplace la légende numérotée ; le dessin (src/render/poster-frieze.ts) lit la zone `aux.frieze`. */
export const frieze: LayoutDef = {
  id: 'frieze', name: 'Frise',
  traits: {family: 'map', frame: 'hairline', frieze: true, only: ['title', 'subtitle', 'coords', 'dedication', 'names', 'date']},
  portrait: {paint: 'frieze', ex: 'cart', after: {'map.h': 'map.h - ex', 'aux.frieze.y': 'aux.frieze.y - ex', 'text.y0': 'text.y0 - ex', 'text.avail': 'text.avail + ex'}, zones: {
    map: {x: 'm', y: 'm', w: 'W - 2*m', h: 'H*0.56 - m'},
    'aux.frieze': {x: 'm', y: 'map.y + map.h + 0.03*U', w: 'W - 2*m', h: '0.2*U'},
    text: text({y0: 'aux.frieze.y + aux.frieze.h + 0.012*U', avail: 'H - text.y0 - 0.6*m - 0.01*U', mode: 'top'}),
  }},
  landscape: {paint: 'frieze', zones: {
    map: {x: 'm', y: 'm', w: 'W*0.55 - m', h: 'H - 2*m'}, ...colVars('map.x + map.w'),
    'aux.frieze': {x: 'cx0', y: 'm', w: 'cw', h: 'H*0.6 - m'},
    text: {cx: 'cx0 + cw/2', maxW: 'cw', y0: 'aux.frieze.y + aux.frieze.h + 0.02*U', avail: 'H - m - text.y0', mode: 'center', x: 'cx0', w: 'cw'},
  }},
  qr: qrCorners('map'),
};
