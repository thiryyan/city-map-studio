// Oracle de la mise en page (#140) : environ 1 000 cas, rejoués sur geom() ; la sortie de chacun est figée par une empreinte
// (tests/node/__snapshots__/layout-oracle.json). Les gabarits ajoutés ensuite ne figurent pas dans l'oracle : ils ont leur propre test.
import {createHash} from 'node:crypto';
import {useLive} from '../../src/core/scene.js';
import {geom} from '../../src/render/layout.js';
import {D, type Patch} from './support.js';

/** Les gabarits de l'oracle : ceux qui existaient avant le lot 1 de l'Horizon 3 */
export const ORACLE_LAYOUTS = ['souvenir', 'classic', 'fade', 'medallion', 'heart', 'arch', 'travel', 'polaroid', 'diptych', 'sky', 'typo'];
export const ORACLE_COMPOSITIONS = ['medallion', 'vignette', 'stacked', 'side-by-side', 'fade'];

/** Dimensions en pixels (portrait ; le paysage les échange) : aperçu, aperçu de 10 × 15, export A4 */
const DIMS: [number, number][] = [[620, 877], [620, 930], [2480, 3508]];
const MARGINS = [3, 5, 6.5, 12];
/** Dédicace et noms : absents ; courts ; coupure imposée sur deux lignes ; longue (coupure automatique) */
const TEXTS: [string, Patch][] = [
  ['vide', {texts: {dedication: '', names: ''}}],
  ['court', {texts: {dedication: 'Pour toujours', names: 'Léa & Tom'}}],
  ['deux', {texts: {dedication: 'Pour toujours', names: 'Léa & Tom'}, style: {typography: {dedWrap: 'two-lines'}}}],
  ['long', {texts: {dedication: 'Là où tout a commencé, un soir de printemps, sous les tilleuls de la place du marché', names: 'Alice & Mathias'}}],
];
const PLACE2 = {center: {lat: 47.59, lon: 1.34}, zoom: 14.5, marker: {lat: 47.59, lon: 1.34}};

export interface OracleCase { id: string; patch: Patch; W: number; H: number }
const merge = (a: Patch, b: Patch): Patch => { const o: Patch = structuredClone(a); for (const [k, v] of Object.entries(b)) o[k] = v && typeof v === 'object' && !Array.isArray(v) && o[k] && typeof o[k] === 'object' ? merge(o[k] as Patch, v as Patch) : v; return o; };

export function oracleCases(): OracleCase[] {
  const out: OracleCase[] = [];
  for (const layout of ORACLE_LAYOUTS) for (const land of [false, true]) DIMS.forEach(([w, h], di) => MARGINS.forEach(mg => TEXTS.forEach(([tn, tp]) => {
    const active = layout === 'diptych' && di === 0 && mg === 6.5 ? [0, 1] : [0];
    for (const a of active)
      out.push({id: `${layout}/${land ? 'paysage' : 'portrait'}/${w}x${h}/m${mg}/${tn}${layout === 'diptych' ? '/a' + a : ''}`, W: land ? h : w, H: land ? w : h,
        patch: merge({style: {layout, margin: mg}, output: {orientation: land ? 'landscape' : 'portrait'}, places: layout === 'diptych' ? {place2: PLACE2, active: a} : {}}, tp)});
  })));
  out.push({id: 'illustration/portrait', patch: {kind: 'illustration'}, W: 620, H: 877}, {id: 'illustration/paysage', patch: {kind: 'illustration', output: {orientation: 'landscape'}}, W: 877, H: 620});
  for (const compo of ORACLE_COMPOSITIONS) for (const land of [false, true]) for (const [w, h] of DIMS.slice(0, 2)) {
    const shapes = compo === 'medallion' ? ['circle', 'heart', 'arch'] : ['circle'], poss = compo === 'medallion' ? ['top', 'middle', 'bottom'] : ['bottom'];
    const splits = compo === 'stacked' ? ['half', 'two-thirds'] : ['half'], margins = compo === 'vignette' ? MARGINS : [6.5];
    for (const shape of shapes) for (const pos of poss) for (const split of splits) for (const mg of margins)
      out.push({id: `mix/${compo}/${land ? 'paysage' : 'portrait'}/${w}x${h}/${shape}/${pos}/${split}/m${mg}`, W: land ? h : w, H: land ? w : h,
        patch: {kind: 'map-illustration', style: {margin: mg}, output: {orientation: land ? 'landscape' : 'portrait'}, illustration: {mix: {compo, shape, pos, split}}}});
  }
  return out;
}

/** Représentation canonique : clés triées, pour que l'ordre d'écriture n'entre pas dans l'empreinte */
const canon = (v: unknown): unknown => Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, canon((v as Record<string, unknown>)[k])])) : v;
/** Sortie de geom() sans aucun arrondi, en texte canonique */
export function geomText(c: OracleCase): string {
  const s = D(c.patch); useLive(s, {} as never);
  return JSON.stringify(canon(JSON.parse(JSON.stringify(geom(s, c.W, c.H)))));
}
export const fingerprint = (t: string): string => createHash('sha1').update(t).digest('hex').slice(0, 12);
