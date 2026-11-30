import type {CompositionDef} from '../layouts/types.js';

/** Médaillon : illustration pleine page, carte dans une forme (rond, cœur, arche) en haut, au milieu ou en bas */
export const medallion = {id: 'medallion', zones: {
  d: '(land ? H : W) * 0.45',
  h: "shape == 'heart' ? d*0.92 : shape == 'arch' ? d*1.2 : d",
  y: "pos == 'top' ? H*0.24 : pos == 'middle' ? (H - h) / 2 : H - h - H*0.12",
  illus: {x: 0, y: 0, w: 'W', h: 'H'},
  map: {x: '(W - d) / 2', y: 'y', w: 'd', h: 'h', shape: '=shape'},
  textArea: {same: 'illus'},
}} as const satisfies CompositionDef;
