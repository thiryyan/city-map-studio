// Histoires (#151) : le catalogue est une donnée, vérifiée ici. Source unique avec les ambiances : chaque histoire pointe une ambiance existante,
// dont le gabarit et le repère existent ; les textes tiennent dans le schéma ; les noms d'exemple permettent de reconnaître ce qui n'a pas été saisi.
import {describe, expect, test} from 'vitest';
import {AMBIANCES, LAYOUTS, MARKERS} from '../../src/content/config.js';
import {KIND_LABELS, STORIES} from '../../src/content/stories.js';
import {D} from './support.js';

describe('histoires', () => {
  test('neuf histoires aux clés et aux noms uniques, les six modèles historiques en tête', () => {
    expect(STORIES).toHaveLength(9);
    expect(new Set(STORIES.map(s => s[0])).size).toBe(9); expect(new Set(STORIES.map(s => s[1])).size).toBe(9);
    expect(STORIES.slice(0, 6).map(s => s[0])).toEqual(['rencontre', 'mariage', 'naissance', 'maison', 'voyage', 'anniversaire']);
  });
  test('chaque histoire a une ambiance différente (aucune ne fait double emploi)', () => {
    expect(new Set(STORIES.map(s => s[4])).size).toBe(STORIES.length);
  });
  test.each(STORIES.map(s => [s[0], s] as const))('%s : ambiance, gabarit, repère et type d\'affiche reconnus', (_k, [, , , , amb, kind]) => {
    const a = AMBIANCES.find(x => x[0] === amb);
    expect(a, `ambiance « ${amb} »`).toBeTruthy();
    expect(LAYOUTS.some(l => l[0] === a![2].layout), 'gabarit').toBe(true);
    expect(MARKERS.some(m => m[0] === a![2].markerStyle), 'repère').toBe(true);
    expect(Object.keys(KIND_LABELS)).toContain(kind ?? 'map');
  });
  test.each(STORIES.map(s => [s[0], s] as const))('%s : textes non vides, conservés tels quels par le schéma', (_k, [, name, ded, names]) => {
    expect(name.trim()).not.toBe(''); expect(ded.trim()).not.toBe(''); expect(names.trim()).not.toBe('');
    const d = D({texts: {dedication: ded, names}});
    expect(d.texts.dedication).toBe(ded); expect(d.texts.names).toBe(names);
  });
  test('les noms d\'exemple sont assez courts pour tenir sur une ligne de l\'affiche', () => {
    for (const [k, , ded, names] of STORIES) { expect(names.length, k).toBeLessThanOrEqual(24); expect(ded.length, k).toBeLessThanOrEqual(40); }
  });
  test('un seul type conseillé autre que la carte : l\'hommage (carte + illustration)', () => {
    expect(STORIES.filter(s => s[5] && s[5] !== 'map').map(s => [s[0], s[5]])).toEqual([['hommage', 'map-illustration']]);
  });
  test('Chronologie (#152) : une seule histoire, « Notre parcours », active la numérotation et le trait qui relie les lieux', () => {
    expect(STORIES.filter(s => s[6]).map(s => s[0])).toEqual(['parcours']);
  });
});
