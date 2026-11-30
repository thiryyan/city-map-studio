// Oracle de la mise en page (#140) : geom() rend, sur chaque cas, exactement la sortie figée (égalité stricte, sans arrondi).
// Un écart n'est accepté que listé et justifié dans la pull request : régénérer l'empreinte (VITE_UPDATE_ORACLE=1) puis le déclarer.
import {readFileSync, writeFileSync} from 'node:fs';
import {describe, expect, test} from 'vitest';
import {fingerprint, geomText, oracleCases} from './layout-oracle-cases.js';

const FILE = new URL('./__snapshots__/layout-oracle.json', import.meta.url).pathname;
const cases = oracleCases();
describe('oracle de la mise en page', () => {
  test('environ 1 000 cas, tous distincts', () => {
    expect(cases.length).toBeGreaterThanOrEqual(1000); expect(cases.length).toBeLessThanOrEqual(1250);
    expect(new Set(cases.map(c => c.id)).size).toBe(cases.length);
  });
  test('chaque cas rend la sortie figée', () => {
    const now = Object.fromEntries(cases.map(c => [c.id, fingerprint(geomText(c))]));
    if (process.env.VITE_UPDATE_ORACLE) { writeFileSync(FILE, JSON.stringify(now, null, 0).replace(/,"/g, ',\n"') + '\n'); return; }
    const was = JSON.parse(readFileSync(FILE, 'utf8')) as Record<string, string>;
    const bad = cases.filter(c => was[c.id] !== now[c.id]).map(c => c.id);
    expect(bad, `écarts (${bad.length}) ; premier cas : ${bad[0] && geomText(cases.find(c => c.id === bad[0])!)}`).toEqual([]);
    expect(Object.keys(was).length).toBe(cases.length);
  });
});
