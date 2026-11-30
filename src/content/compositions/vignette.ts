import type {CompositionDef} from '../layouts/types.js';

/** Vignette : carte encadrée, bande de texte dessous, illustration en arche dans un coin de la carte */
export const vignette = {id: 'vignette', zones: {
  bh: '0.24*U',
  map: {x: 'm', y: 'm', w: 'W - 2*m', h: 'H - 2*m - bh'},
  w0: '(land ? 0.22 : 0.3) * W', pad: '0.035*U', w1: 'min(w0, (map.h - 2*pad) / 1.34)',
  illus: {x: 'W - m - pad - w1', y: 'm + pad', w: 'w1', h: 'w1*1.34', shape: 'arch'},
  band: {y: 'map.y + map.h', h: 'H - m - (map.y + map.h)'},
  textArea: {same: 'illus'},
}} as const satisfies CompositionDef;
