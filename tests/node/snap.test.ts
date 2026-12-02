// Guides magnétiques (#166) : cibles d'aimantation et accroche d'une boîte (bords et centre), en fractions de l'affiche.
import {describe, expect, test} from 'vitest';
import {snapBox, snapTargets} from '../../src/core/snap.js';
import type {JournalEntry} from '../../src/core/ui-state.js';

const W = 1000, H = 1400;
const E = (key: string, kind: JournalEntry['kind'], x1: number, y1: number, x2: number, y2: number): JournalEntry => ({key, kind, bbox: {x1, y1, x2, y2}, section: 'x'});

describe('snapTargets', () => {
  test('sans journal : axes du centre de l’affiche', () => expect(snapTargets([], {W, H})).toEqual({x: [0.5], y: [0.5]}));
  test('marges du gabarit et zone de sécurité, de chaque côté', () => {
    const a = snapTargets([], {W, H, margin: 70, safe: 50});
    expect(a.x).toEqual([0.05, 0.07, 0.5, 0.93, 0.95]);
    expect(a.y).toEqual([0.03571, 0.05, 0.5, 0.95, 0.96429]);
  });
  test('centre de la zone du bloc', () => expect(snapTargets([], {W, H, area: {x: 0.1, y: 0.6, w: 0.8, h: 0.3}})).toEqual({x: [0.5], y: [0.5, 0.75]}));
  test('autres éléments : bords et centres ; repère : axe vertical seulement ; carte : bords seulement', () => {
    const a = snapTargets([E('date', 'date', 400, 1200, 600, 1250), E('m', 'marker', 300, 500, 340, 560), E('map', 'map', 100, 100, 900, 1000)], {W, H});
    expect(a.x).toEqual([0.1, 0.32, 0.4, 0.5, 0.6, 0.9]);
    expect(a.y).toEqual([0.07143, 0.5, 0.71429, 0.85714, 0.875, 0.89286]);
  });
  test('le bloc déplacé est ignoré', () => {
    const a = snapTargets([E('title', 'title', 200, 100, 800, 200)], {W, H, skip: e => e.kind === 'title'});
    expect(a).toEqual({x: [0.5], y: [0.5]});
  });
});

describe('snapBox', () => {
  const axes = {x: [0.1, 0.5, 0.9], y: [0.5]}, tol = {x: 0.01, y: 0.01};
  test('centre accroché à l’axe', () => expect(snapBox({x1: 0.395, y1: 0.2, x2: 0.595, y2: 0.3}, axes, tol)).toEqual({dx: expect.closeTo(0.005, 9), dy: 0, gx: 0.5, gy: null}));
  test('bord gauche accroché à la marge', () => expect(snapBox({x1: 0.108, y1: 0.45, x2: 0.3, y2: 0.553}, axes, tol)).toMatchObject({dx: expect.closeTo(-0.008, 9), gx: 0.1, gy: 0.5}));
  test('hors tolérance : rien', () => expect(snapBox({x1: 0.2, y1: 0.2, x2: 0.3, y2: 0.3}, axes, tol)).toEqual({dx: 0, dy: 0, gx: null, gy: null}));
  test('la ligne la plus proche l’emporte', () => expect(snapBox({x1: 0.093, y1: 0, x2: 0.896, y2: 0.1}, axes, tol).gx).toBe(0.9));
});
