// conflicts(doc) (#166) : une règle par cas, jamais de conflit pour un réglage simplement disponible (D9).
import {describe, expect, test} from 'vitest';
import {badgeLabel, conflicts} from '../../src/core/conflicts.js';
import {DEFAULT_DOC} from '../../src/core/doc/schema.js';

type Fx = Partial<typeof DEFAULT_DOC.style.effects>; type Ly = Partial<typeof DEFAULT_DOC.style.layers>;
const mk = (fx: Fx = {}, ly: Ly = {}, paper = '#0F1115', kind: string = 'map') => ({kind, style: {
  effects: {...DEFAULT_DOC.style.effects, ...fx}, layers: {...DEFAULT_DOC.style.layers, ...ly}, colors: {...DEFAULT_DOC.style.colors, paper}}}) as Parameters<typeof conflicts>[0];
const ids = (d: Parameters<typeof conflicts>[0]) => conflicts(d).map(c => `${c.id}:${c.level}`);

describe('conflicts(doc)', () => {
  test('document par défaut : aucun conflit', () => expect(conflicts(DEFAULT_DOC)).toEqual([]));
  test('calques masqués sans effet activé : aucun conflit (réglage disponible seulement)', () =>
    expect(ids(mk({}, {parks: false, buildings: false}))).toEqual([]));
  test('parcs hachurés sans parcs', () => {
    const [c] = conflicts(mk({parkHatch: true}, {parks: false}));
    expect(c).toMatchObject({id: 'look.effects.parkHatch', section: 'look.effects', level: 'off', fix: {field: 'style.layers.parks', value: true}});
    expect(ids(mk({parkHatch: true}, {parks: true}))).toEqual([]);
  });
  test('contour sans bâtiments', () => {
    expect(ids(mk({outline: true}, {buildings: false}))).toEqual(['look.effects.outline:off']);
    expect(ids(mk({outline: true}, {buildings: true}))).toEqual([]);
  });
  test('pointillés : avec le contour, ou sans bâtiments (une seule raison, la plus forte)', () => {
    expect(conflicts(mk({dots: true, outline: true}))[0]).toMatchObject({id: 'look.effects.dots', fix: {field: 'style.effects.outline', value: false}});
    expect(conflicts(mk({dots: true}, {buildings: false}))).toEqual([expect.objectContaining({id: 'look.effects.dots', fix: expect.objectContaining({field: 'style.layers.buildings'})})]);
    expect(ids(mk({dots: true, outline: true}, {buildings: false}))).toEqual(['look.effects.outline:off', 'look.effects.dots:off']);
  });
  test('lueur : peu visible sur papier clair, rien sur papier sombre', () => {
    expect(conflicts(mk({glow: true}, {}, '#FFFFFF'))[0]).toMatchObject({id: 'look.effects.glow', level: 'faint', fix: {cmd: 'themes:dark'}});
    expect(ids(mk({glow: true}, {}, '#0F1115'))).toEqual([]);
  });
  test('affiche illustrée : les effets de tracé n’existent pas, aucun conflit', () =>
    expect(ids(mk({outline: true, parkHatch: true}, {buildings: false, parks: false}, '#FFFFFF', 'illustration'))).toEqual([]));
  test('libellé accessible du badge', () => {
    const off = conflicts(mk({outline: true}, {buildings: false})), faint = conflicts(mk({glow: true}, {}, '#FFFFFF'));
    expect(badgeLabel('Effets', off)).toBe('Effets, 1 réglage sans effet');
    expect(badgeLabel('Effets', faint)).toBe('Effets, 1 réglage peu visible');
    expect(badgeLabel('Effets', [...off, ...faint])).toBe('Effets, 2 réglages sans effet ou peu visibles');
    expect(badgeLabel('Effets', [...off, ...off])).toBe('Effets, 2 réglages sans effet');
  });
});
