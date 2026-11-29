// Affiches de référence (#117, #120) : les 89 affiches (82 cartes, 7 illustrées) sont composées par le chemin de l'export
// (composeInto). Deux contrôles, sans aucune tolérance :
//   - pleine taille (620 × 877 px, celle de l'ancien contrôle de parité) : empreinte SHA-256 des pixels (refs/hashes.json) ;
//   - demi-taille (310 × 439 px) : comparaison pixel à pixel à l'image versionnée (refs/*.png), qui montre l'écart à l'œil.
// Un changement visuel voulu : npm run test:refs régénère images et empreintes, relues dans la pull request.
import {commands} from '@vitest/browser/context';
import {describe, expect, test} from 'vitest';
import {ILLUSTRATED, mapScenarios, type Scenario} from './scenarios.js';
import {baseState, compose, H, patched, sha256, W, withAmbiance, withIllustration} from './support.js';
import hashes from './refs/hashes.json';

const UPDATE = import.meta.env.VITE_UPDATE_REFS === '1';
const refs = import.meta.glob('./refs/*.png', {query: '?url', import: 'default', eager: true}) as Record<string, string>;
const slug = (name: string) => name.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase();
const fileOf = (name: string) => `refs/${slug(name)}.png`;

const HALF = [Math.round(W / 2), Math.round(H / 2)] as const;
async function docOf(s: Scenario, illustrated: boolean) {
  const base = illustrated ? await withIllustration(baseState()) : baseState();
  return s.ambiance ? withAmbiance(base, s.ambiance) : patched(base, s.patch);
}
const newHashes: Record<string, string> = {};
const toBase64 = (text: string) => btoa(String.fromCharCode(...new TextEncoder().encode(text)));   // UTF-8 (les noms ont des accents)
async function pixelsOf(url: string) {
  const bmp = await createImageBitmap(await (await fetch(url)).blob());
  const cv = document.createElement('canvas'); cv.width = bmp.width; cv.height = bmp.height;
  const ctx = cv.getContext('2d', {willReadFrequently: true})!; ctx.drawImage(bmp, 0, 0);
  return ctx.getImageData(0, 0, cv.width, cv.height);
}

describe('affiches de référence', () => {
  const all: [Scenario, boolean][] = [...mapScenarios().map(s => [s, false] as [Scenario, boolean]), ...ILLUSTRATED.map(s => [s, true] as [Scenario, boolean])];
  test('il y a 89 affiches, aux noms de fichier distincts', () => {
    expect(all).toHaveLength(89);
    expect(new Set(all.map(([s]) => slug(s.name))).size).toBe(89);
  });
  test.each(all)('$0.name', async (s, illustrated) => {
    const doc = await docOf(s, illustrated), full = await compose(doc, W, H), cv = await compose(doc, ...HALF);
    const hash = await sha256(full);
    if (UPDATE) {
      newHashes[s.name] = hash; await (commands as any).writeFixture(fileOf(s.name), cv.toDataURL('image/png').split(',')[1]);
      await (commands as any).writeFixture('refs/hashes.json', toBase64(JSON.stringify(newHashes, null, 1) + '\n')); return;
    }
    // Écart : l'image obtenue est écrite dans refs/actual/ (ignorée par git ; artefact de la CI) pour la comparer à la référence
    const dump = () => (commands as any).writeFixture(`refs/actual/${slug(s.name)}.png`, cv.toDataURL('image/png').split(',')[1]);
    if (hash !== (hashes as Record<string, string>)[s.name]) await dump();
    expect(hash, `empreinte pleine taille de « ${s.name} » (${W} × ${H})`).toBe((hashes as Record<string, string>)[s.name]);
    const url = refs['./' + fileOf(s.name)];
    expect(url, `référence absente : ${fileOf(s.name)} (UPDATE_REFS=1 pour la créer)`).toBeTruthy();
    const want = await pixelsOf(url), got = cv.getContext('2d')!.getImageData(0, 0, HALF[0], HALF[1]);
    expect([want.width, want.height]).toEqual([...HALF]);
    let differing = 0;
    for (let i = 0; i < want.data.length; i += 4)
      if (want.data[i] !== got.data[i] || want.data[i + 1] !== got.data[i + 1] || want.data[i + 2] !== got.data[i + 2] || want.data[i + 3] !== got.data[i + 3]) differing++;
    if (differing) await dump();
    expect(differing, `${differing} pixels différents de ${fileOf(s.name)}`).toBe(0);
  });
});
