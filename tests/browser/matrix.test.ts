// Gabarit × thème (#120) : les 11 gabarits dans chacun des 16 thèmes, en portrait, comparés par empreinte SHA-256 des pixels
// (refs/matrix.json). Complète les 89 affiches de référence, qui ne croisent pas gabarits et thèmes. npm run test:refs régénère.
import {commands} from '@vitest/browser/context';
import {expect, test} from 'vitest';
import {LAYOUTS, THEMES} from '../../src/content/config.js';
import expected from './refs/matrix.json';
import {baseState, compose, patched, sha256} from './support.js';

const UPDATE = import.meta.env.VITE_UPDATE_REFS === '1';
const W = 310, H = 439;   // demi-taille : 176 rendus restent rapides
const SKY = {when: '2023-09-23T22:00', tz: 120};
const PLACE2 = {center: {lat: 47.59, lon: 1.34}, zoom: 14.5, marker: {lat: 47.59, lon: 1.34}};
const toBase64 = (text: string) => btoa(String.fromCharCode(...new TextEncoder().encode(text)));

test('gabarits × thèmes : 176 empreintes', async () => {
  const got: Record<string, string> = {};
  for (const [layout] of LAYOUTS) for (const theme of Object.keys(THEMES))
    got[`${layout} × ${theme}`] = await sha256(await compose(patched(baseState(), {layout, theme, colors: {...THEMES[theme].c}, sky: SKY, place2: PLACE2}), W, H));
  expect(Object.keys(got)).toHaveLength(LAYOUTS.length * Object.keys(THEMES).length);
  if (UPDATE) { await (commands as any).writeFixture('refs/matrix.json', toBase64(JSON.stringify(got, null, 1) + '\n')); return; }
  const wrong = Object.keys(got).filter(k => got[k] !== (expected as Record<string, string>)[k]);
  expect(wrong, `${wrong.length} combinaisons différentes de la référence`).toEqual([]);
  expect(new Set(Object.values(got)).size, 'les combinaisons donnent des affiches distinctes').toBeGreaterThan(100);
});
