// Tirages (#187, lot 10) : sur l'affiche composée par le chemin de l'export, la carte est retaillée (néon : fond de nuit ; linogravure :
// deux tons dans la carte) mais le repère et les textes restent intacts ; avec le moteur GPU, la carte déjà rendue reçoit le même tirage
// que celle du moteur Fichier (même fonction) ; masque d'export sans tirage. Oracles relatifs.
import {describe, expect, test} from 'vitest';
import type {PosterDoc} from '../../src/core/doc/schema.js';
import {geom} from '../../src/render/layout.js';
import {printTone} from '../../src/render/print-tone.js';
import {compose, referenceDocs, sizeOf} from './support.js';

const base = new Map(referenceDocs()).get('gabarit-souvenir')!;
const edit = (f: (d: PosterDoc) => void): PosterDoc => { const d = JSON.parse(JSON.stringify(base)) as PosterDoc; f(d); return d; };
const hex = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));

describe('tirages (export)', () => {
  test('néon : la carte passe sur fond de nuit, le bas de l\'affiche (textes) ne change pas', async () => {
    const [w, h] = sizeOf(base), a = await compose(base, w, h), b = await compose(edit(d => { d.style.print = 'neon'; }), w, h);
    const r = geom(base, w, h).places[0]!.rect, cx = Math.round(r.x + 6), cy = Math.round(r.y + 6);
    const pa = a.getContext('2d')!.getImageData(cx, cy, 1, 1).data, pb = b.getContext('2d')!.getImageData(cx, cy, 1, 1).data;
    expect(pb[0]! + pb[1]! + pb[2]!).toBeLessThan(pa[0]! + pa[1]! + pa[2]! - 300);
    const foot = (cv: HTMLCanvasElement) => cv.getContext('2d')!.getImageData(0, Math.ceil(r.y + r.h + 4), w, h - Math.ceil(r.y + r.h + 4)).data;
    const fa = foot(a), fb = foot(b); expect(fa.every((x, i) => x === fb[i])).toBe(true);
  });
  test('linogravure : la carte en deux tons (encre des textes, papier), le repère garde sa couleur', async () => {
    const d = edit(x => { x.style.print = 'lino'; x.style.texture = 'none'; }), [w, h] = sizeOf(d), cv = await compose(d, w, h), r = geom(d, w, h).places[0]!.rect;
    const px = cv.getContext('2d')!.getImageData(Math.ceil(r.x + 2), Math.ceil(r.y + 2), Math.floor(r.w - 4), Math.floor(r.h * 0.3)).data;
    const ink = hex(d.style.colors.text), paper = hex(d.style.colors.paper); let other = 0;
    for (let i = 0; i < px.length; i += 4) { const c = [px[i]!, px[i + 1]!, px[i + 2]!]; if (c.join() !== ink.join() && c.join() !== paper.join()) other++; }
    expect(other / (px.length / 4)).toBeLessThan(0.02);   // reste : bords du cadre et lisière de découpe
    const all = cv.getContext('2d')!.getImageData(0, 0, w, h).data, mk = hex(d.style.colors.marker); let red = 0;
    for (let i = 0; i < all.length; i += 4) if (all[i] === mk[0] && all[i + 1] === mk[1] && all[i + 2] === mk[2]) red++;
    expect(red).toBeGreaterThan(50);
  });
  test('moteur GPU : la carte rendue reçoit le même tirage que par la fonction seule', async () => {
    const d = edit(x => { x.style.print = 'cyanotype'; }), [w, h] = sizeOf(d), r = geom(d, w, h).places[0]!.rect;
    const src = document.createElement('canvas'); src.width = Math.round(r.w); src.height = Math.round(r.h);
    const sx = src.getContext('2d')!; const g = sx.createLinearGradient(0, 0, src.width, 0); g.addColorStop(0, '#202020'); g.addColorStop(1, '#f0f0f0'); sx.fillStyle = g; sx.fillRect(0, 0, src.width, src.height);
    const cv = await compose(d, w, h, [src], 'maplibre');
    const want = sx.getImageData(0, 0, src.width, src.height); printTone(want, 'cyanotype', d.style.colors);
    const y = Math.round(src.height * 0.2), got = cv.getContext('2d')!.getImageData(Math.round(r.x), Math.round(r.y) + y, src.width, 1).data;
    for (const x of [10, Math.round(src.width / 2), src.width - 10]) for (let k = 0; k < 3; k++) expect(Math.abs(got[x * 4 + k]! - want.data[(y * src.width + x) * 4 + k]!)).toBeLessThan(4);
  });
});

describe('tirages (carte GPU interactive)', () => {
  test('chaque image de la carte est copiée et retaillée dans un canvas posé dessus ; masqué sans tirage', async () => {
    const {toneLive} = await import('../../src/map/engines.js'), {lendDoc} = await import('../../src/core/doc/store.js'), {useLive} = await import('../../src/core/scene.js');
    const box = document.createElement('div'), src = document.createElement('canvas'); src.width = 120; src.height = 80; box.appendChild(src); document.body.appendChild(box);
    const x = src.getContext('2d')!; x.fillStyle = '#f0f0f0'; x.fillRect(0, 0, 120, 80); x.fillStyle = '#202020'; x.fillRect(55, 0, 10, 80);
    const map = {getCanvas: () => src, getContainer: () => box}, run = (d: PosterDoc) => { useLive(d, {}); const r = lendDoc(d); try { toneLive(map); } finally { r(); } };
    const d = edit(y => { y.style.print = 'cyanotype'; }); run(d);
    const cv = box.querySelector<HTMLCanvasElement>('canvas.tone-live')!;
    expect(cv.hidden).toBe(false); expect([cv.width, cv.height]).toEqual([120, 80]);
    const want = x.getImageData(0, 0, 120, 80); printTone(want, 'cyanotype', d.style.colors);
    expect([...cv.getContext('2d')!.getImageData(0, 0, 120, 80).data]).toEqual([...want.data]);
    run(base); expect(cv.hidden).toBe(true);
    box.remove();
  });
});
