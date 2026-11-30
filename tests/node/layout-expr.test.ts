// Expressions et interpréteur de gabarits (#140) : sémantique, ordre d'évaluation (mêmes arrondis qu'un calcul écrit à la main), erreurs.
import {describe, expect, test} from 'vitest';
import {compile, evaluate} from '../../src/render/layout-expr.js';
import {solve} from '../../src/render/layout-solve.js';

const ev = (e: string, s: Record<string, unknown> = {}) => evaluate(e, {W: 620, H: 877, U: 620, m: 40.3, ...s});
describe('expressions', () => {
  test('nombres, priorités et parenthèses', () => {
    expect(ev('1 + 2 * 3')).toBe(7); expect(ev('(1 + 2) * 3')).toBe(9); expect(ev('10 - 4 - 3')).toBe(3); expect(ev('8 / 4 / 2')).toBe(1);
    expect(ev('-3 + 5')).toBe(2); expect(ev('- -2')).toBe(2); expect(ev('.5 + 0.25')).toBe(0.75);
  });
  test('multiplication implicite : 0.36U, 2m, 2(…)', () => {
    expect(ev('W - 2m - 0.36U')).toBe(620 - 2 * 40.3 - 0.36 * 620);
    expect(ev('2(1 + 2)')).toBe(6); expect(ev('0.5U / 2')).toBe(155);
  });
  test('évaluation dans l\'ordre écrit : les arrondis sont ceux du calcul à la main', () => {
    const W = 620, U = 620, m = 40.3;
    expect(ev('W - 2*m - 0.36*U')).toBe(W - 2 * m - 0.36 * U);
    expect(ev('m + 0.1*U + 0.07*U')).toBe(m + 0.1 * U + 0.07 * U);
    expect(ev('H - m - (m + 0.07*U)')).toBe(877 - m - (m + 0.07 * U));
    expect(ev('(H - 2*m - 0.1*U - 0.15*U - 0.2*U) / 2')).toBe((877 - 2 * m - 0.1 * U - 0.15 * U - 0.2 * U) / 2);
  });
  test('min, max', () => { expect(ev('max(m, 0.07*U)')).toBe(Math.max(40.3, 0.07 * 620)); expect(ev('min(3, 1, 2)')).toBe(1); });
  test('comparaisons, logique, conditions, mots', () => {
    expect(ev('land ? 1 : 2', {land: 1})).toBe(1); expect(ev('land ? 1 : 2', {land: 0})).toBe(2);
    expect(ev("pos == 'top' ? 10 : pos == 'middle' ? 20 : 30", {pos: 'middle'})).toBe(20);
    expect(ev("pos == 'top' ? 10 : pos == 'middle' ? 20 : 30", {pos: undefined})).toBe(30);
    expect(ev('1 < 2 && 2 <= 2 || 0')).toBe(1); expect(ev('!0 + !1')).toBe(1); expect(ev('3 != 3')).toBe(0);
    expect(ev("'a' == 'a'")).toBe(1);
  });
  test('chemins : zones et listes', () => {
    expect(ev('map.y + map.h', {map: {y: 1, h: 2}})).toBe(3); expect(ev('rects.0.y + rects.1.y', {rects: [{y: 4}, {y: 5}]})).toBe(9);
    expect(Number.isNaN(ev('inconnue + 1'))).toBe(true);
  });
  test('erreurs de syntaxe : message qui cite l\'expression', () => {
    for (const bad of ['1 +', '(1', '1 2 )', '1 $ 2', 'cos(1)', '? 1 : 2', 'min(1,'])
      expect(() => compile(bad), bad).toThrow(/Expression « .* »/);
  });
  test('une expression compilée se réutilise sous d\'autres portées', () => {
    const f = compile('W / 2'); expect(f({W: 10})).toBe(5); expect(f({W: 30})).toBe(15);
  });
});
describe('interpréteur', () => {
  const env = {W: 620, H: 877, U: 620, m: 40.3, land: false};
  test('variables, zones, références et ordre', () => {
    const o = solve({zones: {d: 'W - 2*m - 0.12*U', map: {x: '(W - d) / 2', y: 'm + 0.075*U', w: 'd', h: 'd', shape: 'circle'},
      text: {y0: 'map.y + map.h + 0.02*U', avail: 'H - text.y0', mode: 'top'}}}, env);
    const d = 620 - 2 * 40.3 - 0.12 * 620;
    expect(o.map).toEqual({x: (620 - d) / 2, y: 40.3 + 0.075 * 620, w: d, h: d, shape: 'circle'});
    expect(o.text.avail).toBe(877 - o.text.y0); expect('d' in o).toBe(false);
  });
  test('listes : un élément voit les précédents ; liste de valeurs', () => {
    const o = solve({zones: {rects: [{y: 'm', h: 10}, {y: 'rects.0.y + rects.0.h + 5'}], labels: ['rects.0.y + 1', 'rects.1.y + 1']}}, env);
    expect(o.rects[1].y).toBe(40.3 + 10 + 5); expect(o.labels).toEqual([41.3, 40.3 + 10 + 5 + 1]);
  });
  test('{same} : le même objet sous un autre nom ; mots précédés de « = » : expression', () => {
    const o = solve({zones: {illus: {x: 0, w: 'W', shape: 'arch'}, textArea: {same: 'illus'}, map: {shape: '=shape', fade: true}}}, {...env, params: {shape: 'heart'}});
    expect(o.textArea).toBe(o.illus); expect(o.map).toEqual({shape: 'heart', fade: true});
  });
  test('ex : lu une fois, à la demande ; after corrige les zones', () => {
    let calls = 0;
    const block = {ex: 'cart' as const, zones: {map: {h: 100}, text: {y0: 10, avail: 20}}, after: {'map.h': 'map.h - ex', 'text.y0': 'text.y0 - ex', 'text.avail': 'text.avail + ex'}};
    const o = solve(block, env, {cart: z => { calls++; expect(z.map.h).toBe(100); return 7; }});
    expect(o.map.h).toBe(93); expect(o.text).toEqual({y0: 3, avail: 27}); expect(calls).toBe(1);
    solve({zones: {map: {h: 1}}}, env, {cart: () => { throw new Error('ne doit pas être appelé'); }});   // sans `ex` : jamais mesuré
  });
  test('la composition lit land et les réglages', () => {
    const z = {map: {x: "land ? 1 : 2", y: "pos == 'top' ? 5 : 6"}};
    expect(solve({zones: z}, {...env, land: true, params: {pos: 'top'}}).map).toEqual({x: 1, y: 5});
    expect(solve({zones: z}, env).map).toEqual({x: 2, y: 6});
  });
});
