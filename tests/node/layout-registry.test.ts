// Registre des gabarits et des compositions (#140) : chaque définition est valide, évaluable à toutes les tailles, et rien d'autre
// dans le code ne dépend du nom d'un gabarit.
import {readFileSync, readdirSync} from 'node:fs';
import {join} from 'node:path';
import {describe, expect, test} from 'vitest';
import {COMPOSITION_DEFS, COMPOSITION_IDS} from '../../src/content/compositions/index.js';
import {LAYOUTS} from '../../src/content/config.js';
import {LAYOUT_DEFS, layoutName, layoutOf, needsPlace2, needsSky, traitsOf} from '../../src/content/layouts/index.js';
import type {OrientDef, ZoneVal} from '../../src/content/layouts/types.js';
import {COMPOSITIONS} from '../../src/content/enums.js';
import {compile} from '../../src/render/layout-expr.js';
import {solve} from '../../src/render/layout-solve.js';
import {normDoc} from '../../src/core/doc/schema.js';
import {D} from './support.js';

const SIZES: [number, number][] = [[620, 877], [877, 620], [620, 930], [930, 620], [2480, 3508], [3508, 2480], [100, 150], [150, 100]];
const expressions = (zones: Readonly<Record<string, ZoneVal>>, after: Readonly<Record<string, string>> = {}): string[] => {
  const out: string[] = [...Object.values(after)];
  for (const v of Object.values(zones)) {
    if (typeof v === 'string') out.push(v);
    else if (Array.isArray(v)) for (const e of v) typeof e === 'string' ? out.push(e) : out.push(...Object.entries(e).filter(([k, x]) => typeof x === 'string' && !(['shape', 'mode'].includes(k) && x[0] !== '=')).map(([, x]) => x as string));
    else if (typeof v === 'object' && !('same' in v)) out.push(...Object.entries(v).filter(([k, x]) => typeof x === 'string' && !(['shape', 'mode'].includes(k) && x[0] !== '=')).map(([, x]) => (x as string)[0] === '=' ? (x as string).slice(1) : x as string));
  }
  return out;
};
const nums = (v: unknown, path = ''): [string, number][] => typeof v === 'number' ? [[path, v]] : Array.isArray(v) ? v.flatMap((x, i) => nums(x, `${path}.${i}`)) : v && typeof v === 'object' ? Object.entries(v).flatMap(([k, x]) => nums(x, `${path}.${k}`)) : [];

describe('registre des gabarits', () => {
  test('identifiants et noms uniques ; le premier est le repli du schéma, « Cadre » le gabarit d\'une nouvelle affiche', () => {
    expect(new Set(LAYOUT_DEFS.map(l => l.id)).size).toBe(LAYOUT_DEFS.length); expect(new Set(LAYOUT_DEFS.map(l => l.name)).size).toBe(LAYOUT_DEFS.length);
    for (const l of LAYOUT_DEFS) expect(l.id).toMatch(/^[a-z]+(-[a-z]+)*$/);
    expect(LAYOUT_DEFS[0].id).toBe('souvenir'); expect(normDoc({}).style.layout).toBe(LAYOUT_DEFS[0].id);   // repli : un document sans gabarit se lit comme avant
    expect(D().style.layout).toBe('classic'); expect(layoutName('classic')).toBe('Cadre');   // nouvelle affiche (#152)
  });
  test('LAYOUTS, le choix du schéma et les accesseurs sont déduits du registre', () => {
    expect(LAYOUTS).toEqual(LAYOUT_DEFS.map(l => [l.id, l.name]));
    for (const l of LAYOUT_DEFS) { expect(D({style: {layout: l.id}}).style.layout).toBe(l.id); expect(layoutName(l.id)).toBe(l.name); expect(layoutOf(l.id)).toBe(l); }
    expect(D({style: {layout: 'inconnu'}}).style.layout).toBe('souvenir'); expect(layoutName('inconnu')).toBe('inconnu'); expect(layoutOf('inconnu')).toBe(LAYOUT_DEFS[0]);
    expect(LAYOUT_DEFS.filter(l => needsPlace2(l.id)).map(l => l.id)).toEqual(['diptych']); expect(LAYOUT_DEFS.filter(l => needsSky(l.id)).map(l => l.id)).toEqual(['sky']);
    expect(LAYOUT_DEFS.filter(l => traitsOf(l.id).family === 'map').length).toBe(LAYOUT_DEFS.length - 2);
  });
  describe.each(LAYOUT_DEFS.map(l => [l.id, l] as const))('%s', (_id, def) => {
    for (const o of ['portrait', 'landscape'] as const) {
      const block: OrientDef = def[o];
      test(`${o} : expressions valides, résultats finis à toutes les tailles`, () => {
        for (const e of expressions(block.zones, block.after)) expect(() => compile(e), e).not.toThrow();
        for (const [W, H] of SIZES.filter(([w, h]) => (w > h) === (o === 'landscape'))) {
          const U = Math.min(W, H), m = U * 0.065, out = solve(block, {W, H, U, m, land: W > H}, {foot: () => 0.05 * U, cart: () => 0.05 * U});
          expect(out.map || out.rects, 'une carte (map) ou deux (rects)').toBeTruthy();
          for (const [path, v] of nums(out)) expect(Number.isFinite(v), `${def.id} ${o} ${W}×${H} : ${path} = ${v}`).toBe(true);
          if (out.text) { expect(['top', 'center', 'bottom']).toContain(out.text.mode); for (const k of ['cx', 'maxW', 'y0', 'avail']) expect(typeof out.text[k], k).toBe('number'); }
          for (const z of [out.map, out.sky, out.box, ...(out.rects || [])].filter(Boolean)) { expect(z.w, `${def.id} ${W}×${H} largeur`).toBeGreaterThan(0); expect(z.h, `${def.id} ${W}×${H} hauteur`).toBeGreaterThan(0); }
        }
      });
    }
    test('traits : valeurs permises', () => {
      expect(['map', 'two-places', 'sky']).toContain(def.traits.family);
      if (def.traits.frame) expect(['double', 'hairline', 'faint']).toContain(def.traits.frame);
      if (def.traits.order) expect([...def.traits.order].sort()).toEqual(['coords', 'date', 'dedication', 'names', 'subtitle', 'title']);
      if (def.portrait.paint === 'duo') expect(def.traits.family).toBe('two-places');
    });
  });
});
describe('registre des compositions', () => {
  test('le schéma et les identifiants viennent du registre', () => {
    expect(COMPOSITIONS).toEqual(COMPOSITION_IDS); expect(COMPOSITION_DEFS.map(c => c.id)).toEqual([...COMPOSITION_IDS]);
    expect(COMPOSITION_IDS[0]).toBe('medallion'); expect(D({kind: 'map-illustration', illustration: {mix: {compo: 'fade'}}}).illustration.mix.compo).toBe('fade');
  });
  test.each(COMPOSITION_DEFS.map(c => [c.id, c] as const))('%s : expressions valides, résultats finis à toutes les tailles et tous les réglages', (_id, def) => {
    for (const e of expressions(def.zones)) expect(() => compile(e), e).not.toThrow();
    for (const [W, H] of SIZES) for (const shape of ['circle', 'heart', 'arch', 'square', 'rect']) for (const pos of ['top', 'middle', 'bottom']) for (const split of ['half', 'two-thirds']) for (const [sz, px, py, cut] of [[1, -1, -1, -1], [0.2, 0, 0, 15], [1.5, 100, 100, 85], [1, 50, 50, 50]]) {
      const U = Math.min(W, H), out = solve(def, {W, H, U, m: U * 0.065, land: W > H, params: {shape, vshape: shape, pos, split, sz, px, py, cut, swap: 0}});
      expect(out.illus && out.map && out.textArea).toBeTruthy();
      for (const [path, v] of nums(out)) expect(Number.isFinite(v), `${def.id} ${W}×${H} ${shape} ${pos} ${split} ${sz}/${px}/${py}/${cut} : ${path}`).toBe(true);
    }
  });
});

// Aucun test sur le nom d'un gabarit en dehors de src/content/layouts/ : le code lit les traits (src/content/layouts/types.ts)
describe('aucun code ne dépend du nom d\'un gabarit', () => {
  const walk = (d: string): string[] => readdirSync(d, {withFileTypes: true}).flatMap(e => e.isDirectory() ? walk(join(d, e.name)) : /\.(ts|tsx)$/.test(e.name) ? [join(d, e.name)] : []);
  const ROOT = new URL('../../src/', import.meta.url).pathname, ids = LAYOUT_DEFS.map(l => l.id).join('|');
  const files = walk(ROOT).filter(f => !f.startsWith(join(ROOT, 'content/layouts')));
  const patterns = [
    new RegExp(`\\b(layout|lay|L)\\b\\s*(===|!==|==|!=)\\s*'(${ids})'`),             // style.layout === 'typo'
    new RegExp(`'(${ids})'\\s*(===|!==|==|!=)\\s*[\\w.!]*\\b(layout|lay)\\b`),        // 'typo' === layout
    new RegExp(`\\[[^\\]]*'(${ids})'[^\\]]*\\]\\.includes\\(\\s*[\\w.]*\\b(layout|lay|L)\\b`),   // ['souvenir', …].includes(lay)
    new RegExp(`case\\s+'(${ids})'\\s*:`),                                              // switch (lay) { case 'typo': }
  ];
  test('sources : ni comparaison, ni liste, ni switch sur un identifiant de gabarit', () => {
    const found = files.flatMap(f => readFileSync(f, 'utf8').split('\n').flatMap((line, i) => patterns.some(p => p.test(line)) ? [`${f.slice(ROOT.length)}:${i + 1}`] : []));
    expect(found).toEqual([]);
  });
  test('le contrôle voit bien ce qu\'il cherche', () => {
    for (const line of ["if(lay==='typo')", "s.style.layout !== 'diptych'", "['souvenir','polaroid'].includes(lay)", "'sky' === doc.style.layout", "case 'sky':"]) expect(patterns.some(p => p.test(line)), line).toBe(true);
    for (const line of ["compo==='medallion'", "ftpl==='classic'", "shape==='heart'"]) expect(patterns.some(p => p.test(line)), line).toBe(false);
  });
});
