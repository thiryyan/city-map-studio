import type {CompositionDef} from '../layouts/types.js';

/** Vignette : carte encadrée, bande de texte dessous, illustration dans une forme (arche, rond, cœur, carré, rectangle) posée dans la carte : taille (`sz`) et position (`px`, `py`) réglables */
export const vignette = {id: 'vignette', zones: {
  bh: '0.24*U',
  map: {x: 'm', y: 'm', w: 'W - 2*m', h: 'H - 2*m - bh'},
  w0: '(land ? 0.22 : 0.3) * W * sz', pad: '0.035*U', k: "vshape == 'arch' || vshape == 'rect' ? 1.34 : vshape == 'heart' ? 0.92 : 1",
  w1: 'min(w0, (map.h - 2*pad) / k)',
  ix: 'px < 0 ? W - m - pad - w1 : m + pad + (W - 2*m - 2*pad - w1) * px / 100',
  iy: 'py < 0 ? m + pad : m + pad + (map.h - 2*pad - w1*k) * py / 100',
  illus: {x: 'ix', y: 'iy', w: 'w1', h: 'w1*k', shape: '=vshape'},
  band: {y: 'map.y + map.h', h: 'H - m - (map.y + map.h)'},
  textArea: {same: 'illus'},
}} as const satisfies CompositionDef;
