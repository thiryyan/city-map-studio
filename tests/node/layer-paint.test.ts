// Réglages par calque (#187, lot 3) : traitements écrits dans les effets, intensité mêlée à la terre, conflits des nouveaux contours.
import {describe, expect, test} from 'vitest';
import {conflicts} from '../../src/core/conflicts.js';
import {DEFAULT_DOC} from '../../src/core/doc/schema.js';
import {parseDoc} from '../../src/core/doc/poster-doc.js';
import {layerColors, toned, TREATMENTS, treatmentOf, treatmentPatch} from '../../src/render/layer-paint.js';

const fx0 = DEFAULT_DOC.style.effects as unknown as Record<string, boolean>;
describe('réglages par calque', () => {
  test('document par défaut : aplats, intensité pleine, couleurs inchangées', () => {
    for (const l of ['water', 'parks', 'buildings'] as const) expect(treatmentOf(fx0, l)).toBe('solid');
    expect(layerColors(DEFAULT_DOC.style.colors, DEFAULT_DOC.style.layerTone)).toEqual(DEFAULT_DOC.style.colors);
  });
  test('chaque traitement se relit après écriture, et retire les autres traitements du calque', () => {
    for (const [l, ts] of Object.entries(TREATMENTS) as [keyof typeof TREATMENTS, readonly string[]][]) for (const t of ts) {
      const fx = {...fx0, hatch: true, parkHatch: true, dots: true, outline: true, waterOutline: true, parkOutline: true, ...treatmentPatch(l, t as never)};
      expect(treatmentOf(fx, l), `${l} ${t}`).toBe(t);
    }
  });
  test('effets existants lus comme traitements : le contour l\'emporte (règle de « Bâtiments en contour »)', () => {
    expect(treatmentOf({...fx0, outline: true, dots: true}, 'buildings')).toBe('outline');
    expect(treatmentOf({...fx0, dots: true}, 'buildings')).toBe('dots');
    expect(treatmentOf({...fx0, hatch: true}, 'water')).toBe('hatch');
    expect(treatmentOf({...fx0, parkHatch: true}, 'parks')).toBe('hatch');
  });
  test('intensité : mélange avec la terre, bornes respectées', () => {
    expect(toned('#000000', '#ffffff', 1)).toBe('#000000');
    expect(toned('#000000', '#ffffff', 0.5)).toBe('#808080');
    const d = parseDoc({schemaVersion: 2, style: {layerTone: {water: 0.01, parks: 0.5}}} as never);
    expect(d.style.layerTone.water).toBe(1); expect(d.style.layerTone.parks).toBe(0.5);
  });
  test('conflits : hachures sous un contour, parcs en contour sans le calque', () => {
    const doc = (fx: object, layers: object = {}) => ({kind: 'map' as const, style: {...DEFAULT_DOC.style, effects: {...DEFAULT_DOC.style.effects, ...fx}, layers: {...DEFAULT_DOC.style.layers, ...layers}}});
    expect(conflicts(doc({hatch: true, waterOutline: true})).map(c => c.id)).toEqual(['look.effects.hatch']);
    expect(conflicts(doc({parkHatch: true, parkOutline: true})).map(c => c.id)).toEqual(['look.effects.parkHatch']);
    expect(conflicts(doc({parkOutline: true}, {parks: false})).map(c => c.id)).toEqual(['look.effects.parkOutline']);
    expect(conflicts(doc({waterOutline: true}))).toEqual([]);
  });
});
