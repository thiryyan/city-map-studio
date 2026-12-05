// Trame en demi-teinte (#187, lot 6) : progression de la dissolution (carte intacte au centre, papier plein au bord ; autour du repère :
// intacte près du repère), monotone, bornée ; pas de la trame proportionnel au cadre ; défauts sans migration.
import {describe, expect, test} from 'vitest';
import {DEFAULT_DOC} from '../../src/core/doc/schema.js';
import {parseDoc} from '../../src/core/doc/poster-doc.js';
import {halftoneAt, halftoneCell} from '../../src/render/halftone.js';

const r = {x: 0, y: 0, w: 800, h: 1000}, edges = {from: 'edges', size: 1, reach: 30}, marker = {from: 'marker', size: 1, reach: 30};
describe('trame en demi-teinte', () => {
  test('par défaut : effet coupé, depuis les bords, × 1, 30 % ; document d\'avant relu sans migration', () => {
    expect(DEFAULT_DOC.style.effects.halftone).toBe(false); expect(DEFAULT_DOC.style.halftone).toEqual({from: 'edges', size: 1, reach: 30});
    const old = JSON.parse(JSON.stringify(DEFAULT_DOC)); old.schemaVersion = 2; delete old.style.halftone; delete old.style.effects.halftone;
    expect(parseDoc(old).style.halftone).toEqual(DEFAULT_DOC.style.halftone);
  });
  test('depuis les bords : intacte au centre, papier plein au bord, croissante vers le bord', () => {
    expect(halftoneAt(400, 500, r, edges)).toBe(0); expect(halftoneAt(0, 500, r, edges)).toBe(1); expect(halftoneAt(400, 1000, r, edges)).toBe(1);
    let prev = 0; for (let x = 400; x >= 0; x -= 10) { const t = halftoneAt(x, 500, r, edges); expect(t).toBeGreaterThanOrEqual(prev); expect(t).toBeLessThanOrEqual(1); prev = t; }
    expect(halftoneAt(200, 500, r, {...edges, reach: 60})).toBeGreaterThan(halftoneAt(200, 500, r, edges));   // étendue plus grande : la trame gagne
  });
  test('autour du repère : intacte près du repère, croissante en s\'éloignant, pleine au loin', () => {
    const m = {x: 300, y: 400};
    expect(halftoneAt(300, 400, r, marker, m)).toBe(0); expect(halftoneAt(320, 410, r, marker, m)).toBe(0);
    expect(halftoneAt(300 + 600, 400, r, marker, m)).toBe(1);
    expect(halftoneAt(300 + 350, 400, r, marker, m)).toBeGreaterThan(halftoneAt(300 + 250, 400, r, marker, m));
  });
  test('pas de la trame proportionnel au cadre et à la taille réglée, jamais sous 2 px', () => {
    expect(halftoneCell(1600, 1)).toBeCloseTo(2 * halftoneCell(800, 1), 9); expect(halftoneCell(800, 2)).toBeCloseTo(2 * halftoneCell(800, 1), 9);
    expect(halftoneCell(50, 0.5)).toBe(2);
  });
});
