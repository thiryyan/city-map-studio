import type {CompositionDef} from '../layouts/types.js';

/** Médaillon : illustration pleine page, carte dans une forme (rond, cœur, arche, carré, rectangle) ; position (haut, milieu, bas, ou libre `px`, `py`) et taille (`sz`) réglables */
export const medallion = {id: 'medallion', zones: {
  d: '(land ? H : W) * 0.45 * sz',
  h: "shape == 'heart' ? d*0.92 : shape == 'arch' ? d*1.2 : shape == 'rect' ? d*1.3 : d",
  y0: "pos == 'top' ? H*0.24 : pos == 'middle' ? (H - h) / 2 : H - h - H*0.12",
  y: 'py < 0 ? y0 : max(m, m + (H - h - 2*m) * py / 100)',
  x: 'px < 0 ? (W - d) / 2 : max(m, m + (W - d - 2*m) * px / 100)',
  illus: {x: 0, y: 0, w: 'W', h: 'H'},
  map: {x: 'x', y: 'y', w: 'd', h: 'h', shape: '=shape'},
  textArea: {same: 'illus'},
}} as const satisfies CompositionDef;
