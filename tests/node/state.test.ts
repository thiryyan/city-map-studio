// État de l'affiche : normalisation de l'état (bornes, valeurs forgées, états d'avant les versions successives), chemins.
import {describe, expect, test} from 'vitest';
import {DEFAULT_STATE} from '../../src/content/config.js';
import {getPath, normState, setPath} from '../../src/core/doc/state.js';

const N = (o: unknown) => normState(o as never) as any;

describe('chemins', () => {
  test('getPath lit un chemin pointé, undefined si absent ; setPath écrit', () => {
    const o = {a: {b: {c: 3}}};
    expect(getPath(o, 'a.b.c')).toBe(3); expect(getPath(o, 'a.x.c')).toBeUndefined();
    setPath(o, 'a.b.c', 9); expect(o.a.b.c).toBe(9);
  });
});

describe('normState : réglages généraux', () => {
  test('état vide ou nul : réglages par défaut', () => {
    expect(N({}).layout).toBe(DEFAULT_STATE.layout);
    expect(N(null).zoom).toBe(DEFAULT_STATE.zoom);
  });
  test('nombres bornés, listes et énumérations corrigées', () => {
    const s = N({zoom: 999, margin: -5, layout: 'inconnu', theme: 'x', texture: 'bois', format: 'A0', orient: 'diagonal', fileType: 'gif'});
    expect(s.zoom).toBeLessThan(25); expect(s.margin).toBeGreaterThanOrEqual(0);
    expect(s.layout).toBe(DEFAULT_STATE.layout); expect(s.texture).toBe(DEFAULT_STATE.texture);
    expect(s.format).toBe('a4'); expect(s.orient).toBe(DEFAULT_STATE.orient); expect(s.fileType).toBe(DEFAULT_STATE.fileType);
  });
  test('lieux supplémentaires : coordonnées invalides écartées, deux au plus, libellés en chaîne', () => {
    const s = N({markers2: [{lat: 47, lon: 1, label: 'A'}, {lat: 'x', lon: 1}, {lat: 48, lon: 2, label: 7}, {lat: 49, lon: 3}]});
    expect(s.markers2.map((m: any) => m.label)).toEqual(['A', '']);
    expect(s.markers2).toHaveLength(2);
  });
  test('itinéraire : points invalides écartés, étapes nommées conservées', () => {
    const s = N({route: {name: 'B', show: true, pts: [[47, 1], ['x', 2], [47.1, 1.1]], wpts: [{lat: 47, lon: 1, name: 'D'}, {lat: 999, lon: 1}]}});
    expect(s.route.pts).toHaveLength(2); expect(s.route.wpts).toEqual([{lat: 47, lon: 1, name: 'D'}]);
  });
});

describe('normState : textes de l\'illustration', () => {
  test('état d\'avant la version 2 : ruban → capsule, « vintage » → auto en mode Carte, couleurs remises à Auto', () => {
    const s = N({mode: 'map', illusText: {style: 'vintage', color: '#123456', shadow: '#000000', outline: '#ffffff', deco: {title: 'ruban'}}});
    expect(s.illusText.deco.title).toBe('capsule'); expect(s.illusText.style).toBe('auto');
    expect([s.illusText.color, s.illusText.shadow, s.illusText.outline]).toEqual(['auto', 'auto', '']);
  });
  test('version 2 : réglages conservés, positions libres bornées, valeurs forgées corrigées', () => {
    const s = N({mode: 'illus', illusText: {v: 2, style: 'vintage', color: '#abcdef', off: 99, pos: 'nulle-part', free: {x: 3, y: -1}, ffree: {x: 'a', y: 1},
      plate: {line: 'zigzag', w: 100, color: 'auto', alpha: 9}, mix: {pos: 'bd', zone: {title: 'map', foot: 'nope'}}}});
    expect(s.illusText.style).toBe('vintage'); expect(s.illusText.color).toBe('#abcdef');
    expect(s.illusText.off).toBeLessThanOrEqual(12); expect(s.illusText.pos).toBe(DEFAULT_STATE.illusText.pos);
    expect(s.illusText.free).toEqual({x: 1, y: 0}); expect(s.illusText.ffree).toBeNull();
    expect(s.illusText.plate.w).toBeLessThanOrEqual(3); expect(s.illusText.plate.alpha).toBe(1); expect(s.illusText.plate.color).toBe('auto');
    expect(s.illusText.mix.pos).toBe('bd'); expect(s.illusText.mix.zone).toEqual({title: 'map', foot: 'illus'});
  });
  test('Carte + illustration : positions reprises de l\'Illustration quand l\'état n\'en a pas (#77)', () => {
    const s = N({mode: 'mix', illusText: {pos: 'bd', fpos: 'hg'}});
    expect(s.illusText.mix.pos).toBe('bd'); expect(s.illusText.mix.fpos).toBe('hg');
  });
});
