// Recherche de la palette (#166) : normalisation, paliers, faute tolérée, temps de recherche sur le registre réel.
import {describe, expect, test} from 'vitest';
import {settings} from '../../src/content/settings.js';
import {norm, rank, searchRanked, within1} from '../../src/core/search.js';

const search = <T extends {label: string}>(all: readonly T[], q: string): T[] => searchRanked(all, q).map(h => h.e);

const E = [
  {label: 'Dorure', keywords: ['or', 'doré', 'métal', 'gold']},
  {label: 'Touche d’or', keywords: ['doré']},
  {label: 'Bâtiments en contour', keywords: ['contour']},
  {label: 'Contour de la forme', keywords: ['trait']},
  {label: 'Bâtiments pointillés'},
  {label: 'Exporter en PDF', keywords: ['imprimer']},
  {label: 'Exporter en PNG', keywords: ['image']},
  {label: 'Rose des vents', keywords: ['boussole', 'nord']},
  {label: 'Titre'}, {label: 'Sous-titre'}, {label: 'Lueur', keywords: ['néon']},
];
const labels = (q: string) => search(E, q).map(e => e.label);

describe('normalisation', () => {
  test('accents, majuscules, apostrophes, espaces', () => {
    expect(norm('  L’ALLURE  Été ')).toBe("l'allure ete");
    expect(norm('d‘or')).toBe(norm("d'or"));
  });
});

describe('paliers', () => {
  test('début du libellé > début d’un mot > sous-chaîne > mot-clé', () => {
    expect(labels('contour')).toEqual(['Contour de la forme', 'Bâtiments en contour']);   // début du libellé d'abord
    expect(rank(E[2], 'contour')).toBe(1); expect(rank(E[3], 'contour')).toBe(0);
    expect(rank(E[0], 'zzz')).toBe(-1);
    expect(rank(E[0], 'rure')).toBe(2);                                                   // sous-chaîne
    expect(rank(E[7], 'bouss')).toBe(3);                                                  // mot-clé
    expect(labels('titre')).toEqual(['Titre', 'Sous-titre']);
  });
  test('apostrophes unifiées : « d’or » et « d\'or » donnent le même résultat', () => expect(labels("d'or")).toEqual(labels('d’or')));
  test('sans accents : « batiment » trouve « Bâtiments »', () => expect(labels('batiment')).toEqual(['Bâtiments en contour', 'Bâtiments pointillés']));
  test('plusieurs mots : chacun doit trouver sa place', () => {
    expect(labels('export pdf')).toEqual(['Exporter en PDF']);
    expect(labels('pdf export')).toEqual(['Exporter en PDF']);
    expect(labels('export jpeg')).toEqual([]);
  });
  test('une faute de frappe tolérée, sur les mots de 5 lettres et plus seulement', () => {
    expect(labels('bâtimnts')).toEqual(['Bâtiments en contour', 'Bâtiments pointillés']);    // lettre manquante ; à palier et longueur égaux, ordre du registre
    expect(labels('boussloe')).toEqual(['Rose des vents']);                                // transposition
    expect(labels('lueru')).toEqual(['Lueur']);
    expect(labels('lure')).toEqual([]);                                                     // moins de 5 lettres : aucune tolérance
    expect(labels('bâtimmmts')).toEqual([]);                                                // deux fautes : rien
  });
  test('pas de bruit : « or » ne remonte pas « Exporter » (sous-chaîne dès 3 caractères)', () => expect(labels('or')).toEqual(['Touche d’or', 'Dorure']));
  test('requête vide : rien', () => expect(search(E, '  ')).toEqual([]));
});

test('within1', () => {
  expect(within1('abcde', 'abcde')).toBe(true); expect(within1('abcde', 'abdce')).toBe(true);
  expect(within1('abcde', 'abde')).toBe(true); expect(within1('abcde', 'abxde')).toBe(true);
  expect(within1('abcde', 'axcye')).toBe(false); expect(within1('abc', 'abcde')).toBe(false);
});

test('registre réel : moins de 3 ms par recherche en moyenne', () => {
  const all = settings(); search(all, 'chauffe');   // préparation (normalisation mise en cache)
  const qs = ['dor', 'bati', 'export pdf', 'theme', 'lueru', 'boussole', 'titre', 'zz'], t = performance.now();
  for (let i = 0; i < 50; i++) for (const q of qs) search(all, q);
  expect((performance.now() - t) / (50 * qs.length)).toBeLessThan(3);
  expect(search(all, 'dorure')[0].id).toBe('look.effects.foil');
  expect(search(all, 'encre').map(s => s.id)).toContain('look.theme.ink');
});
