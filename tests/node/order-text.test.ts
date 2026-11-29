// Ordre des lignes de texte et fonctions pures sur les chaînes (dates, noms de fichier).
import {describe, expect, test} from 'vitest';
import {LINE_KEYS, currentOrder, normLineOrder, sortLines} from '../../src/core/order.js';
import {frDate, isoFromFr, slug} from '../../src/core/text.js';
import {D} from './support.js';

const S = (p: {kind?: string; layout?: string; lineOrder: string[] | null}) => D({kind: p.kind ?? 'map', style: {layout: p.layout ?? 'souvenir', typography: {lineOrder: p.lineOrder}}});

describe('ordre des lignes', () => {
  test('normLineOrder : permutation complète ou rien', () => {
    expect(normLineOrder([...LINE_KEYS].reverse())).toEqual([...LINE_KEYS].reverse());
    expect(normLineOrder(['title'])).toBeNull();
    expect(normLineOrder(['title', 'title', 'coords', 'dedication', 'names', 'date'])).toBeNull();
    expect(normLineOrder('x')).toBeNull();
  });
  test('sortLines : sans ordre inchangé, avec ordre trié de façon stable, clé inconnue en fin', () => {
    expect(sortLines(['date', 'title'], S({lineOrder: null}))).toEqual(['date', 'title']);
    const order = ['date', 'names', 'dedication', 'coords', 'subtitle', 'title'];
    expect(sortLines(['title', 'legende', 'date', 'names'], S({lineOrder: order}))).toEqual(['date', 'names', 'title', 'legende']);
  });
  test('currentOrder : choisi, Polaroid, modes illustrés, par défaut', () => {
    expect(currentOrder(S({lineOrder: [...LINE_KEYS].reverse()}))).toEqual([...LINE_KEYS].reverse());
    expect(currentOrder(S({kind: 'map', layout: 'polaroid', lineOrder: null}))[0]).toBe('dedication');
    expect(currentOrder(S({kind: 'illustration', lineOrder: null}))).toEqual(['title', 'subtitle', 'dedication', 'names', 'date', 'coords']);
    expect(currentOrder(S({kind: 'map', layout: 'classic', lineOrder: null}))).toEqual(LINE_KEYS);
  });
});

describe('textes', () => {
  test('slug : sans accents, tirets, « ville » si vide', () => {
    expect(slug('Saint-Étienne du Rouvray !')).toBe('saint-etienne-du-rouvray');
    expect(slug('')).toBe('ville'); expect(slug('***')).toBe('ville');
  });
  test('frDate : « 1er » pour le premier du mois, date invalide vide', () => {
    expect(frDate('2023-07-01')).toBe('Le 1er juillet 2023');
    expect(frDate('2023-12-25')).toBe('Le 25 décembre 2023');
    expect(frDate('')).toBe(''); expect(frDate('pas-une-date')).toBe('');
  });
  test('isoFromFr : lecture inverse, texte libre et mois inconnu refusés', () => {
    expect(isoFromFr('Le 1er juillet 2023')).toBe('2023-07-01');
    expect(isoFromFr('le 14 février 2019')).toBe('2019-02-14');
    expect(isoFromFr('bientôt')).toBe(''); expect(isoFromFr('3 smarch 2020')).toBe('');
    expect(isoFromFr(frDate('2024-03-09'))).toBe('2024-03-09');
  });
});
