// Affiches de référence (#120, documents v1 : #125) : une affiche par chemin de code du rendu, enregistrée en version 1 avec 2.0.0
// (tests/fixtures/docs-v1/), lue par parseDoc (migration v1 → v2), composée par le chemin de l'export (composeInto) à sa taille de
// référence (petit côté 310 px, proportions du format et de l'orientation), puis comparée pixel à pixel, sans tolérance, à l'image
// versionnée (refs/*.png). Aucune régénération des références n'est permise dans le lot 1 de l'Horizon 2 : les 57 images restent
// celles de 2.0.0. Les références ne valent que pour le Chromium de l'image Docker de Playwright fixée dans la CI (même version que
// @playwright/test) ; un changement visuel voulu : régénération dans cette image (CONTRIBUTING.md), images relues dans la PR.
import {commands} from '@vitest/browser/context';
import {describe, expect, test} from 'vitest';
import {chronoDocs, compose, qrDocs, referenceDocs, sizeOf, traceDocs, waveDocs, withIllustration} from './support.js';

const UPDATE = import.meta.env.VITE_UPDATE_REFS === '1';
const refs = import.meta.glob('./refs/*.png', {query: '?url', import: 'default', eager: true}) as Record<string, string>;
/** Nom de fichier d'une fixture : « gabarit-souvenir.json » ↔ « refs/gabarit-souvenir.png » */
const fileOf = (name: string) => `refs/${name}.png`;
// Les noms de fichier des fixtures sont ceux des références (même découpage en mots : tests/fixtures/docs-v1/ créé à partir de refs/)
async function pixelsOf(url: string) {
  const bmp = await createImageBitmap(await (await fetch(url)).blob());
  const cv = document.createElement('canvas'); cv.width = bmp.width; cv.height = bmp.height;
  const ctx = cv.getContext('2d', {willReadFrequently: true})!; ctx.drawImage(bmp, 0, 0);
  return ctx.getImageData(0, 0, cv.width, cv.height);
}
const png = (cv: HTMLCanvasElement) => cv.toDataURL('image/png').split(',')[1];

describe('affiches de référence', () => {
  const all = [...referenceDocs(), ...qrDocs(), ...chronoDocs(), ...traceDocs(), ...waveDocs()];
  test('58 documents + 3 affiches à code QR (#141) + 3 tracés manuels (#167) + 3 ondes sonores (#167) + 4 styles de frise (#167) + 4 chronologies (#152 : trait droit, arc, gabarit Frise en portrait et en paysage), une image par document, aucune image en trop dans refs/', () => {
    expect(all).toHaveLength(75);
    if (!UPDATE) expect(Object.keys(refs).sort()).toEqual(all.map(([n]) => './' + fileOf(n)).sort());
  });
  test.each(all)('%s', async (name, doc0) => {
    const doc = doc0.kind === 'map' ? doc0 : await withIllustration(doc0), [w, h] = sizeOf(doc), cv = await compose(doc, w, h);
    if (UPDATE) { await (commands as any).writeFixture(fileOf(name), png(cv)); return; }
    const url = refs['./' + fileOf(name)];
    expect(url, `référence absente : ${fileOf(name)}`).toBeTruthy();
    const want = await pixelsOf(url), got = cv.getContext('2d')!.getImageData(0, 0, w, h);
    let differing = want.width === w && want.height === h ? 0 : w * h;
    for (let i = 0; !differing && i < want.data.length; i += 4)
      if (want.data[i] !== got.data[i] || want.data[i + 1] !== got.data[i + 1] || want.data[i + 2] !== got.data[i + 2] || want.data[i + 3] !== got.data[i + 3]) differing = -1;
    if (differing) {   // l'image obtenue va dans refs/actual/ (ignoré par git ; artefact de la CI) : c'est aussi la nouvelle référence si l'écart est voulu
      await (commands as any).writeFixture(`refs/actual/${name}.png`, png(cv));
      if (differing < 0) for (let i = 0, n = 0; i < want.data.length; i += 4) if (want.data[i] !== got.data[i] || want.data[i + 1] !== got.data[i + 1] || want.data[i + 2] !== got.data[i + 2] || want.data[i + 3] !== got.data[i + 3]) differing = ++n;
    }
    expect(differing, `${differing} pixels différents de ${fileOf(name)} (${want.width} × ${want.height} attendu, ${w} × ${h} obtenu)`).toBe(0);
  });
});
