// Aquarelle (#187, lot 7) : effet coupé par défaut, note « sans effet » quand ni l'eau ni les parcs ne sont en aplat, correctif visant la
// vraie cause ; masque d'eau plein malgré le lavis semi-transparent.
import {describe, expect, test} from 'vitest';
import {conflicts} from '../../src/core/conflicts.js';
import {DEFAULT_DOC} from '../../src/core/doc/schema.js';
import {maskStyle} from '../../src/render/mask-style.js';

const style = (fx: Record<string, boolean>, ly: Record<string, boolean> = {}) => ({...DEFAULT_DOC.style, effects: {...DEFAULT_DOC.style.effects, watercolor: true, ...fx}, layers: {...DEFAULT_DOC.style.layers, ...ly}});
const note = (s: ReturnType<typeof style>) => conflicts({kind: 'map', style: s} as never).find(c => c.id === 'look.effects.watercolor');

describe('aquarelle', () => {
  test('coupée par défaut', () => expect(DEFAULT_DOC.style.effects.watercolor).toBe(false));
  test('aucune note tant que l\'eau ou les parcs sont en aplat', () => {
    expect(note(style({}))).toBeUndefined(); expect(note(style({waterOutline: true}))).toBeUndefined(); expect(note(style({parkHatch: true}))).toBeUndefined();
  });
  test('note quand ni l\'un ni l\'autre ne l\'est ; le correctif vise la cause', () => {
    expect(note(style({waterOutline: true}, {parks: false}))!.fix).toMatchObject({field: 'style.effects.waterOutline', value: false});
    expect(note(style({hatch: true, parkOutline: true}))!.fix).toMatchObject({field: 'style.effects.hatch', value: false});
    expect(note(style({riso: true}, {parks: false}))!.fix).toMatchObject({field: 'style.effects.riso', value: false, label: 'Retirer le riso'});
  });
  test('masque d\'eau : opacité du lavis retirée, couches du lavis écartées', () => {
    const m = maskStyle({layers: [{id: 'water', type: 'fill', paint: {'fill-color': '#123456', 'fill-opacity': 0.5}}, {id: 'water-wash', type: 'fill', paint: {}}, {id: 'water-grain', type: 'fill', paint: {}}]}, 'water');
    expect(m.layers.map(l => l.id)).toEqual(['bg', 'water']); expect(m.layers[1]!.paint).toEqual({'fill-color': '#ffffff', 'fill-antialias': true});
  });
});
