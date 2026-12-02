// Journal d'emprises de chaque gabarit, en portrait et en paysage (#140) : les boîtes de la carte, du titre, des lignes, du repère…
// sont figées dans journal-layouts.json, arrondies au dixième de pixel et comparées à 8 px près (largeurs de texte du Chromium). Le lot 1 de l'Horizon 3 (gabarits déclaratifs) les a laissées
// identiques pour les 11 gabarits existants ; « Carte postale » puis « Frise » (#152) sont ajoutés, déclarés. Régénération : VITE_UPDATE_JOURNAL=1.
import {commands} from '@vitest/browser/context';
import {describe, expect, test} from 'vitest';
import {composeInto} from '../../src/render/compose.js';
import {journalLayout} from '../../src/render/layout-journal.js';
import {LAYOUTS} from '../../src/content/config.js';
import {withScene} from '../../src/core/scene.js';
import type {JournalEntry} from '../../src/core/ui-state.js';
import {loadFonts} from '../../src/render/fonts.js';
import {chronoDocs, osm, referenceDocs, setupFonts, sizeOf} from './support.js';
import snapshot from './journal-layouts.json';

const UPDATE = import.meta.env.VITE_UPDATE_JOURNAL === '1';
const TOL = 8;   // pixels
const tenth = (v: number) => Math.round(v * 10) / 10;
const docs = [...referenceDocs(), ...chronoDocs()];   // « Frise » : sa fixture a des lieux (tests/fixtures/chrono/)
async function journalOf(layout: string, land: boolean) {
  const base = docs.find(([n]) => n === 'gabarit-' + layout)?.[1] ?? docs.find(([n]) => n === 'gabarit-souvenir')![1];
  const doc = structuredClone(base); doc.style.layout = layout; doc.output.orientation = land ? 'landscape' : 'portrait';
  const [W, H] = sizeOf(doc); await setupFonts();
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const entries: JournalEntry[] = [];
  const {useLive} = await import('../../src/core/scene.js'); useLive(doc, {}); await loadFonts();
  const g = composeInto(cv.getContext('2d')!, {doc, W, H, maps: [], osm, engine: 'file', ui: {journal: entries}});
  withScene({doc, ui: {journal: entries}}, () => journalLayout(g));
  return entries.map(e => `${e.key} ${e.kind} ${tenth(e.bbox.x1)} ${tenth(e.bbox.y1)} ${tenth(e.bbox.x2)} ${tenth(e.bbox.y2)}`);
}
const cases = LAYOUTS.flatMap(([id]) => [[id, false], [id, true]] as [string, boolean][]);
describe('journal d\'emprises par gabarit', () => {
  const was = snapshot as Record<string, string[]>, now: Record<string, string[]> = {};
  test.each(cases)('%s · paysage : %s', async (id, land) => {
    const key = `${id}/${land ? 'paysage' : 'portrait'}`, got = await journalOf(id, land);
    now[key] = got;
    if (UPDATE) { await (commands as any).writeFixture('journal-layouts.json', btoa(unescape(encodeURIComponent(JSON.stringify({...was, ...now}, null, 1) + '\n')))); return; }
    expect(was[key], `emprises absentes de journal-layouts.json : ${key}`).toBeTruthy();
    // Largeurs de texte : le Chromium de l'image Docker diffère de quelques pixels d'un autre poste ; une erreur de mise en page dépasse TOL de loin
    expect(got.map(e => e.split(' ').slice(0, 2).join(' ')), 'éléments').toEqual(was[key].map(e => e.split(' ').slice(0, 2).join(' ')));
    got.forEach((e, i) => e.split(' ').slice(2).map(Number).forEach((v, j) => expect(Math.abs(v - Number(was[key][i].split(' ')[2 + j])), `${key} ${e} ≠ ${was[key][i]}`).toBeLessThanOrEqual(TOL)));
  });
});
