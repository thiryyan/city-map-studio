// Tirages (#187, lot 10) : aucun par défaut ; fonction de pixels pure : cyanotype (fond foncé, traits clairs, bleu), néon (fond de nuit,
// traits lumineux, lueur autour), linogravure (deux tons exactement) et taille-douce (encre et papier, bords adoucis) ; même part d'encre à toute taille.
import {describe, expect, test} from 'vitest';
import {DEFAULT_DOC} from '../../src/core/doc/schema.js';
import {CYANO_DARK, NEON_BG, printTone, type PrintTone} from '../../src/render/print-tone.js';

const colors = {text: '#111111', paper: '#ffffff'};
/** Carte synthétique : terre claire, un trait foncé vertical au milieu, une bande d'eau grise en bas */
function map(w: number) {
  const h = w, data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, line = Math.abs(x - w / 2) < w / 160, water = y > h * 0.7;
    const v = line ? 30 : water ? 210 : 242; data[i] = data[i + 1] = data[i + 2] = v; data[i + 3] = 255; }
  return {width: w, height: h, data, colorSpace: 'srgb'} as ImageData;
}
const at = (img: ImageData, x: number, y: number) => { const i = (Math.round(y) * img.width + Math.round(x)) * 4; return [img.data[i]!, img.data[i + 1]!, img.data[i + 2]!]; };
const run = (tone: PrintTone, w = 400) => { const m = map(w); printTone(m, tone, colors); return m; };

describe('tirages', () => {
  test('aucun par défaut ; « none » ne touche à rien', () => {
    expect(DEFAULT_DOC.style.print).toBe('none');
    const a = map(100), b = map(100); printTone(b, 'none', colors); expect(b.data).toEqual(a.data);
  });
  test('cyanotype : fond bleu de Prusse, traits réservés en clair', () => {
    const m = run('cyanotype'), land = at(m, 50, 50), line = at(m, 200, 50);
    expect(land[2]).toBeGreaterThan(land[0]!); expect(Math.abs(land[0]! - CYANO_DARK[0])).toBeLessThan(25);
    expect(line[0]).toBeGreaterThan(200);
  });
  test('néon : fond de nuit, trait lumineux, lueur à côté du trait', () => {
    const m = run('neon'), far = at(m, 50, 50), near = at(m, 200 + 5, 50), line = at(m, 200, 50);
    far.forEach((v, k) => expect(Math.abs(v - NEON_BG[k]!)).toBeLessThan(30));
    expect(line[0]! + line[1]! + line[2]!).toBeGreaterThan(400);
    expect(near[0]! + near[1]! + near[2]!).toBeGreaterThan(far[0]! + far[1]! + far[2]!);
  });
  for (const t of ['lino', 'intaglio'] as const) test(`${t} : encre et papier seulement (deux tons ; taille-douce : bords adoucis entre les deux), trait foncé à l'encre, terre au papier`, () => {
    const m = run(t), seen = new Set<string>();
    for (let i = 0; i < m.data.length; i += 4) seen.add(`${m.data[i]},${m.data[i + 1]},${m.data[i + 2]}`);
    if (t === 'lino') expect([...seen].sort()).toEqual(['17,17,17', '255,255,255']);
    else for (const c of seen) { const [r, g, b] = c.split(',').map(Number); expect(r === g && g === b).toBe(true); }
    expect(at(m, 200, 50)).toEqual([17, 17, 17]); expect(at(m, 50, 50)).toEqual([255, 255, 255]);
  });
  test('néon éteint (vidéo, #187, lot 22) : niveau 1 identique au néon d\'origine ; niveau bas : tubes et lueur baissés, fond inchangé', () => {
    const on = map(400), same = map(400), off = map(400);
    printTone(on, 'neon', colors); printTone(same, 'neon', colors, 1); printTone(off, 'neon', colors, 0.12);
    expect(same.data).toEqual(on.data);
    const sum = (m: ImageData, x: number) => at(m, x, 100).reduce((a, b) => a + b, 0);
    expect(sum(off, 200)).toBeLessThan(sum(on, 200) * 0.4);   // le tube
    at(off, 20, 100).forEach((v, k) => expect(Math.abs(v - NEON_BG[k]!)).toBeLessThanOrEqual(2));   // loin du trait : la nuit
  });
  test('l\'eau grise : gravée (part d\'encre entre 25 et 90 %) en linogravure et en taille-douce', () => {
    for (const t of ['lino', 'intaglio'] as const) { const m = run(t); let ink = 0, n = 0;
      for (let y = 300; y < 390; y++) for (let x = 20; x < 180; x++) { n++; ink += (255 - at(m, x, y)[0]!) / 238; }
      expect(ink / n).toBeGreaterThan(0.25); expect(ink / n).toBeLessThan(0.9); }
  });
  test('même rendu à toute taille : part d\'encre de l\'eau en taille-douce à 400 et 800 px', () => {
    const share = (w: number) => { const m = run('intaglio', w); let ink = 0, n = 0;
      for (let y = Math.round(w * 0.75); y < Math.round(w * 0.95); y++) for (let x = 0; x < w / 2.5; x++) { n++; ink += (255 - at(m, x, y)[0]!) / 238; } return ink / n; };
    expect(Math.abs(share(400) - share(800))).toBeLessThan(0.02); expect(Math.abs(share(400) - share(1300))).toBeLessThan(0.02);
  });
});
