import type {LayoutDef} from './types.js';
import {qrCorners, colVars, text} from './shared.js';

/** Carte postale (10 × 15 en paysage) : la carte d'un côté, de l'autre le timbre, le cachet de la poste, le texte et les lignes d'adresse.
 *  Les zones `aux.*` sont du décor : le dessin (src/render/poster-postcard.ts) les lit, rien d'autre. */
export const postcard: LayoutDef = {
  id: 'postcard', name: 'Carte postale',
  traits: {family: 'map', frame: 'hairline'},
  portrait: {paint: 'postcard', zones: {
    map: {x: 'm', y: 'm', w: 'W - 2*m', h: 'H*0.46 - m'},
    'aux.divider': {x: 'm', y: 'map.y + map.h + 0.03*U', w: 'W - 2*m', h: 0},
    'aux.stamp': {x: 'W - m - 0.15*U', y: 'aux.divider.y + 0.04*U', w: '0.15*U', h: '0.19*U'},
    'aux.postmark': {x: 'aux.stamp.x - 0.12*U', y: 'aux.stamp.y + 0.06*U', w: '0.14*U', h: '0.14*U'},
    text: text({y0: 'aux.stamp.y + aux.stamp.h + 0.02*U', avail: 'H - m - text.y0', mode: 'center'}),
  }},
  landscape: {paint: 'postcard', zones: {
    map: {x: 'm', y: 'm', w: 'W*0.58 - m', h: 'H - 2*m'}, ...colVars('map.x + map.w'),
    'aux.divider': {x: 'cx0 - 0.025*U', y: 'm + 0.02*U', w: 0, h: 'H - 2*m - 0.04*U'},
    'aux.stamp': {x: 'W - m - 0.15*U', y: 'm', w: '0.15*U', h: '0.19*U'},
    'aux.postmark': {x: 'aux.stamp.x - 0.12*U', y: 'm + 0.06*U', w: '0.14*U', h: '0.14*U'},
    'aux.rules': {x: 'cx0', y: 'H - m - 0.14*U', w: 'cw', h: '0.14*U'},
    text: {cx: 'cx0 + cw/2', maxW: 'cw', y0: 'm + 0.25*U', avail: 'aux.rules.y - 0.02*U - text.y0', mode: 'center', x: 'cx0', w: 'cw'},
  }},
  qr: qrCorners('map'),
};
