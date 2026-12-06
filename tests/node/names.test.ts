// Noms d'affiches (#193) : premier nom libre, casse ignorée, 80 caractères au plus.
import {describe, expect, test} from 'vitest';
import {uniqueName} from '../../src/core/names.js';

describe('uniqueName', () => {
  test('nom libre : inchangé', () => expect(uniqueName('Blois', ['Lyon'])).toBe('Blois'));
  test('nom pris (casse ignorée) : suffixe (2), puis (3)', () => {
    expect(uniqueName('Blois', ['blois'])).toBe('Blois (2)');
    expect(uniqueName('Blois', ['Blois', 'BLOIS (2)'])).toBe('Blois (3)');
  });
  test('nom vide : nom par défaut ; trop long : coupé, suffixe compris dans les 80 caractères', () => {
    expect(uniqueName('  ', [])).toBe('Mon affiche');
    const long = 'x'.repeat(100), n = uniqueName(long, ['x'.repeat(80)]);
    expect(n.length).toBe(80); expect(n.endsWith(' (2)')).toBe(true);
  });
});
