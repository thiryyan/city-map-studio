import type {LayoutDef} from './types.js';
import {qrCorners, below, text} from './shared.js';

/** Deux lieux : deux cartes (l'une dessus, l'autre dessous, ou côte à côte), titre au-dessus et une légende sous chacune */
export const diptych: LayoutDef = {
  id: 'diptych', name: 'Deux lieux',
  traits: {family: 'two-places', fixedOrder: true, only: ['subtitle', 'dedication', 'names', 'date']},
  portrait: {paint: 'duo', zones: {
    hM: '(H - 2*m - 0.10*U - 0.15*U - 0.20*U) / 2',
    rects: [{x: 'm', y: 'm + 0.10*U', w: 'W - 2*m', h: 'hM'}, {x: 'm', y: 'rects.0.y + hM + 0.075*U', w: 'W - 2*m', h: 'hM'}],
    title: {y: 'm + 0.07*U'}, labels: ['rects.0.y + hM + 0.045*U', 'rects.1.y + hM + 0.045*U'], text: below('rects.1', 0.07)}},
  landscape: {paint: 'duo', zones: {
    gap: '0.05*U', w: '(W - 2*m - gap) / 2', h: 'H - 2*m - 0.10*U - 0.22*U',
    rects: [{x: 'm', y: 'm + 0.10*U', w: 'w', h: 'h'}, {x: 'm + w + gap', y: 'rects.0.y', w: 'w', h: 'h'}],
    title: {y: 'm + 0.07*U'}, labels: ['rects.0.y + h + 0.045*U', 'rects.0.y + h + 0.045*U'],
    text: text({maxW: 'W - 2*m', y0: 'rects.0.y + h + 0.07*U', avail: 'H - m - (rects.0.y + h + 0.07*U)', mode: 'top'})}},
  qr: qrCorners('map'),
};
