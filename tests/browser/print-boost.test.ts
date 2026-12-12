// Renfort pour l'impression maison : sur l'affiche composée par le chemin de l'export, « Aucun » ne change rien (défaut, comme avant) ;
// un niveau assombrit les gris clairs et augmente le contraste sans toucher au blanc du papier ; le code QR, posé après la retouche, reste
// exactement celui de l'encodeur (noir et blanc) ; la retouche est la même par le moteur Fichier et par une carte GPU déjà rendue. Oracles relatifs.
import {describe, expect, test} from 'vitest';
import type {PosterDoc} from '../../src/core/doc/schema.js';
import {doc as sceneDoc} from '../../src/core/scene.js';
import {geom} from '../../src/render/layout.js';
import {qrPlacement} from '../../src/render/poster-qr.js';
import {compose, qrDocs, referenceDocs, sizeOf} from './support.js';

const base = new Map(referenceDocs()).get('gabarit-souvenir')!;
const lum = (d: Uint8ClampedArray, i: number) => (0.2126 * d[i]! + 0.7152 * d[i + 1]! + 0.0722 * d[i + 2]!) / 255;
const data = (cv: HTMLCanvasElement, x = 0, y = 0, w = cv.width, h = cv.height) => cv.getContext('2d', {willReadFrequently: true})!.getImageData(x, y, w, h).data;
const stats = (d: Uint8ClampedArray) => { let s = 0, s2 = 0, n = 0; for (let i = 0; i < d.length; i += 4) { const l = lum(d, i); s += l; s2 += l * l; n++; } const m = s / n; return {mean: m, sd: Math.sqrt(s2 / n - m * m)}; };

describe('renfort pour l\'impression (export)', () => {
  test('« Aucun » et l\'absence de réglage donnent la même image, pixel pour pixel', async () => {
    const [w, h] = sizeOf(base), a = data(await compose(base, w, h)), b = data(await compose(base, w, h, [], 'file', 'none'));
    expect(a.length).toBe(b.length); expect(a.every((x, i) => x === b[i])).toBe(true);
  });
  test('un niveau marqué : plus de contraste, plus sombre en moyenne, blanc du papier et opacité intacts', async () => {
    const [w, h] = sizeOf(base), a = await compose(base, w, h), b = await compose(base, w, h, [], 'file', 'medium'), da = data(a), db = data(b);
    const sa = stats(da), sb = stats(db);
    expect(sb.sd).toBeGreaterThan(sa.sd + 0.005); expect(sb.mean).toBeLessThan(sa.mean);
    for (let i = 3; i < db.length; i += 4) if (db[i] !== 255) throw new Error('opacité modifiée');
    expect([...db.subarray(0, 3)]).toEqual([...da.subarray(0, 3)]);   // coin : papier blanc
  });
  test('les niveaux se suivent : « Fort » plus contrasté que « Marqué », plus que « Léger »', async () => {
    const [w, h] = sizeOf(base), sd = async (k: 'light' | 'medium' | 'strong') => stats(data(await compose(base, w, h, [], 'file', k))).sd;
    const [l, m, s] = [await sd('light'), await sd('medium'), await sd('strong')]; expect(m).toBeGreaterThan(l); expect(s).toBeGreaterThan(m);
  });
  test('le code QR reste noir et blanc, identique avec ou sans renfort (posé après la retouche)', async () => {
    const d: PosterDoc = structuredClone(qrDocs().find(([n]) => n === 'qr-carte')![1]), [w, h] = sizeOf(d, 620);
    const a = await compose(d, w, h), P = qrPlacement(geom(sceneDoc, w, h), w, h)!, b = await compose(d, w, h, [], 'file', 'strong');
    const qa = data(a, P.x, P.y, P.w, P.w), qb = data(b, P.x, P.y, P.w, P.w);
    expect(qa.length).toBe(qb.length); let diff = 0; for (let i = 0; i < qa.length; i++) if (qa[i] !== qb[i]) diff++;
    expect(diff, 'octets du code différents avec le renfort').toBe(0);
    const fa = data(a), fb = data(b); let other = 0; for (let i = 0; i < fa.length; i += 4) if (fa[i] !== fb[i]) other++;
    expect(other, 'le reste de l\'affiche a bien changé').toBeGreaterThan(1000);
  });
  test('moteur GPU : une carte déjà rendue reçoit la même retouche (carte pâle : gris clairs plus nets)', async () => {
    const [w, h] = sizeOf(base), r = geom(base, w, h).places[0]!.rect;
    const src = document.createElement('canvas'); src.width = Math.round(r.w); src.height = Math.round(r.h);
    const sx = src.getContext('2d')!; sx.fillStyle = '#f2f2f2'; sx.fillRect(0, 0, src.width, src.height); sx.fillStyle = '#d8d8d8'; sx.fillRect(10, 10, 80, 80);
    const a = await compose(base, w, h, [src], 'maplibre'), b = await compose(base, w, h, [src], 'maplibre', 'medium');
    const gap = (cv: HTMLCanvasElement) => { const d = data(cv, Math.round(r.x) + 5, Math.round(r.y) + 5, 100, 100), at = (x: number, y: number) => lum(d, (y * 100 + x) * 4); return at(2, 2) - at(50, 50); };
    expect(gap(b)).toBeGreaterThan(gap(a));   // l'écart entre le fond de carte et l'aplat plus sombre grandit
  });
});
