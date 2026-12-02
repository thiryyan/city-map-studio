// Moteur GPU (MapLibre) en rendu (#150, dette de test P2) : tuiles vectorielles figées servies localement (tests/fixtures/tiles/), une
// référence par effet de tracé côté GPU (tests/browser/refs-gpu/), comparée avec une tolérance bornée (rendu WebGL logiciel).
// Les 61 références du moteur Fichier (references.test.ts) restent sans tolérance. Ces références ne valent que dans l'image Docker de la CI.
import {commands} from '@vitest/browser/context';
import {describe, expect, test} from 'vitest';
import {TOL, composeGpu, diff, setupGpu} from './gpu-support.js';
import {referenceDocs, sizeOf} from './support.js';
import type {PosterDoc} from '../../src/core/doc/schema.js';

const UPDATE = import.meta.env.VITE_UPDATE_REFS === '1';
const refs = import.meta.glob('./refs-gpu/*.png', {query: '?url', import: 'default', eager: true}) as Record<string, string>;
/** Effets de tracé du moteur GPU (src/map/engines.ts, buildStyle) : un chemin de code chacun ; « base » : aucun effet, tous les calques */
const EFFECTS = ['dots', 'glow', 'hatch', 'outline', 'parkhatch', 'pencil', 'quarter', 'riso', 'waterlines'] as const;
const CASES: [string, string][] = [['gpu-base', 'gabarit-classic'], ...EFFECTS.map(e => [`gpu-${e}`, `effet-${e}`] as [string, string])];
/** Petit côté des références GPU : 620 px (le double du moteur Fichier) : à 310 px, les motifs (hachures, points) tombent à 2 px et se confondent avec l'aplat */
const SHORT = 620;
const docOf = (fixture: string): PosterDoc => {
  const doc = structuredClone(referenceDocs().find(([n]) => n === fixture)![1]);
  if (fixture === 'effet-quarter') doc.style.focusRadius = 40;   // rayon large : le quartier en relief couvre assez de rues pour être vu
  return doc;
};
/** Rendu d'un cas, gardé : le rendu sans effet sert de comparaison à chaque effet */
const rendered = new Map<string, Promise<HTMLCanvasElement>>();
const render = (name: string, fixture: string) => { if (!rendered.has(name)) { const doc = docOf(fixture), [w, h] = sizeOf(doc, SHORT); rendered.set(name, composeGpu(doc, w, h)); } return rendered.get(name)!; };
const fileOf = (name: string) => `refs-gpu/${name}.png`;
const png = (cv: HTMLCanvasElement) => cv.toDataURL('image/png').split(',')[1];
const pixels = (cv: HTMLCanvasElement) => cv.getContext('2d', {willReadFrequently: true})!.getImageData(0, 0, cv.width, cv.height);
async function pixelsOf(url: string) {
  const bmp = await createImageBitmap(await (await fetch(url)).blob());
  const cv = document.createElement('canvas'); cv.width = bmp.width; cv.height = bmp.height; cv.getContext('2d', {willReadFrequently: true})!.drawImage(bmp, 0, 0);
  return pixels(cv);
}

describe('moteur GPU : tuiles figées', () => {
  test('la carte est dessinée depuis les tuiles locales : eau, parcs, bâtiments, rues', async () => {
    await setupGpu();
    const doc = docOf('gabarit-classic'), [w, h] = sizeOf(doc, SHORT), cv = await composeGpu(doc, w, h), d = pixels(cv).data, colors = new Set<number>();
    for (let i = 0; i < d.length; i += 4 * 7) colors.add(d[i] << 16 | d[i + 1] << 8 | d[i + 2]);
    expect(colors.size, 'une carte vide n\'aurait que quelques teintes').toBeGreaterThan(20);
  }, 60000);
  test('déterminisme : deux rendus successifs sont identiques à l\'octet près', async () => {
    const doc = docOf('effet-outline'), [w, h] = sizeOf(doc, SHORT), a = await composeGpu(doc, w, h), b = await composeGpu(doc, w, h);
    expect(diff(pixels(a), pixels(b))).toMatchObject({differing: 0, maxDelta: 0});
  }, 60000);
});

describe('moteur GPU : une référence par effet', () => {
  test(`${CASES.length} cas, une image par cas, aucune image en trop dans refs-gpu/`, () => {
    if (!UPDATE) expect(Object.keys(refs).sort()).toEqual(CASES.map(([n]) => './' + fileOf(n)).sort());
  });
  test.each(CASES)('%s', async (name, fixture) => {
    const cv = await render(name, fixture);
    if (UPDATE) { await (commands as any).writeFixture(fileOf(name), png(cv)); return; }
    const url = refs['./' + fileOf(name)];
    expect(url, `référence absente : ${fileOf(name)}`).toBeTruthy();
    const d = diff(await pixelsOf(url), pixels(cv));
    if (import.meta.env.VITE_GPU_STATS === '1') console.log(`STAT ${name} ratio=${(d.ratio * 100).toFixed(4)}% max=${d.maxDelta}`);
    if (d.ratio > TOL.RATIO) await (commands as any).writeFixture(`refs-gpu/actual/${name}.png`, png(cv));   // artefact de la CI (ignoré par git)
    if (name !== 'gpu-base') {   // sensibilité : l'effet change l'image bien au-delà de la tolérance (sinon la tolérance le masquerait)
      const s = diff(pixels(await render('gpu-base', 'gabarit-classic')), pixels(cv));
      expect(s.ratio, `effet peu visible : ${s.differing} pixels de plus que le rendu sans effet`).toBeGreaterThan(TOL.RATIO * 2);
    }
    expect(d.ratio, `${d.differing} pixels hors tolérance (écart > ${TOL.CHANNEL}, écart maximal ${d.maxDelta}) de ${fileOf(name)}`).toBeLessThanOrEqual(TOL.RATIO);
  }, 60000);
});
