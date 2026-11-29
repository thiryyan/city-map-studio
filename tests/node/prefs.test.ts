// Préférences de l'appareil : reprise des données d'avant le #118 (cms3.*) ; ce module ne les efface pas (src/storage/migrate.ts s'en charge, testé par le parcours 9).
import {beforeEach, describe, expect, test, vi} from 'vitest';

async function fresh() { vi.resetModules(); return import('../../src/core/prefs.js'); }
beforeEach(() => localStorage.clear());

describe('prefs', () => {
  test('sans donnée cms3.* : rien à reprendre', async () => {
    const p = await fresh();
    expect(p.legacyChanged).toBe(false); expect(p.prefKey('consent')).toBe('cms:consent');
  });
  test('première visite après le #118 : préférences recopiées, anciennes clés conservées', async () => {
    localStorage.setItem('cms3.consent', '1'); localStorage.setItem('cms3.uiScale', '1.2'); localStorage.setItem('cms3.poster', '{"x":1}');
    const p = await fresh();
    expect(p.legacyChanged).toBe(true);
    expect(localStorage.getItem('cms:consent')).toBe('1'); expect(localStorage.getItem('cms:uiScale')).toBe('1.2');
    expect(localStorage.getItem('cms:poster')).toBeNull();           // l'affiche n'est pas une préférence
    expect(localStorage.getItem('cms3.consent')).toBe('1');          // jamais effacées
  });
  test('inchangées depuis la dernière reprise : pas de nouvelle reprise ; modifiées : reprise', async () => {
    localStorage.setItem('cms3.consent', '1');
    expect((await fresh()).legacyChanged).toBe(true);
    expect((await fresh()).legacyChanged).toBe(false);
    localStorage.setItem('cms3.welcomed', '1');
    const p = await fresh();
    expect(p.legacyChanged).toBe(true); expect(localStorage.getItem('cms:welcomed')).toBe('1');
  });
});
