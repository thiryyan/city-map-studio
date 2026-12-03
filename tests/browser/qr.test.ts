// Code QR (#141) : les exports A4 et 10 × 15 (taille réelle, 300 dpi) portent le code tel que l'encodeur le calcule. Chaque module est relu
// au centre de son carré de pixels ; la marge claire de 4 modules est unie ; les modules sont entiers (alignés sur les pixels de l'export) ;
// le symbole mesure au moins la taille demandée. Le décodage par un lecteur indépendant est dans qr-decode.test.ts (jsqr, dépendance de développement).
import {describe, expect, test} from 'vitest';
import {FORMATS} from '../../src/content/config.js';
import type {PosterDoc} from '../../src/core/doc/schema.js';
import {QR_QUIET, QR_SAFE_MM, qrPayload, shortSideMm} from '../../src/core/qr-model.js';
import {doc as sceneDoc} from '../../src/core/scene.js';
import {geom} from '../../src/render/layout.js';
import {qrEncode, qrInk, qrPlacement} from '../../src/render/poster-qr.js';
import {compose, qrDocs, sizeOf, withIllustration} from './support.js';

const rgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const near = (a: ArrayLike<number>, b: number[]) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) <= 6;

describe('exports : le code relu dans les pixels est celui de l\'encodeur', () => {
  // Papier, plis et dorure ne passent jamais sous le code : une affiche carte avec tout cela, en plus des trois types
  const docs = qrDocs(), base = docs.find(([n]) => n === 'qr-carte')![1], papier = structuredClone(base);
  papier.style.texture = 'kraft'; papier.style.folds = true; papier.style.effects.foil = true; papier.style.effects.riso = true; papier.style.effects.hatch = true;
  // Code déplacé à la main (#146) : au milieu de l'affiche, et poussé dans le coin bas droit (rangé dans la marge de sécurité)
  const libre = structuredClone(base), coin = structuredClone(base); libre.qr.free = {x: 0.5, y: 0.5}; coin.qr.free = {x: 1, y: 1};
  const cases = [...docs, ['qr-carte-papier-et-effets', papier] as [string, PosterDoc], ['qr-carte-libre', libre] as [string, PosterDoc], ['qr-carte-libre-coin', coin] as [string, PosterDoc]].flatMap(([name, d]) => ['a4', '10x15'].map(format => [`${name} · ${format}`, name, d, format] as const));
  test.each(cases)('%s', async (_label, _name, d0, format) => {
    const d: PosterDoc = structuredClone(d0); d.output.format = format as PosterDoc['output']['format'];
    if (d.kind !== 'map') await withIllustration(d);
    const f = FORMATS.find(x => x[0] === format)!, W = Math.round(f[2] / 25.4 * 300), H = Math.round(f[3] / 25.4 * 300);
    const cv = await compose(d, W, H), g = geom(sceneDoc, W, H), P = qrPlacement(g, W, H)!;
    expect(P, 'le code est placé').not.toBeNull();
    const chk = qrPayload(d.qr), code = qrEncode(chk.ok ? chk.data : '')!, ink = qrInk(d.style.colors, d.qr.color, d.qr.bg);
    expect(Number.isInteger(P.mod) && P.mod >= 4, `modules entiers (${P.mod})`).toBe(true);
    if (d.qr.free) { const safe = QR_SAFE_MM / shortSideMm(format) * g.U; expect(P.slot).toBe('free'); expect(P.x).toBeGreaterThanOrEqual(Math.floor(safe)); expect(P.y).toBeGreaterThanOrEqual(Math.floor(safe)); expect(P.x + P.w).toBeLessThanOrEqual(Math.ceil(W - safe)); expect(P.y + P.h).toBeLessThanOrEqual(Math.ceil(H - safe)); }
    expect(P.sym.w / g.U * shortSideMm(format), 'symbole ≥ taille demandée (mm)').toBeGreaterThanOrEqual(d.qr.size - 1e-6);
    const px = cv.getContext('2d', {willReadFrequently: true})!.getImageData(P.x, P.y, P.w, P.h), at = (x: number, y: number) => px.data.subarray((y * P.w + x) * 4, (y * P.w + x) * 4 + 3);
    const ox = P.sym.x - P.x, oy = P.sym.y - P.y, q = QR_QUIET * P.mod;
    let wrong = 0;
    for (let j = 0; j < code.size; j++) for (let i = 0; i < code.size; i++) {
      const c = at(Math.round(ox + (i + 0.5) * P.mod), Math.round(oy + (j + 0.5) * P.mod));
      if (!near(c, rgb(code.getModule(i, j) ? ink.modules : ink.panel))) wrong++;
    }
    expect(wrong, 'modules différents de ceux de l\'encodeur').toBe(0);
    let dirty = 0;   // marge claire : ni module ni texte ni papier sous le code, sur toute la largeur de 4 modules
    for (let y = 0; y < P.w; y++) for (let x = 0; x < P.w; x++) if ((x < q - 1 || y < q - 1 || x >= P.w - q + 1 || y >= P.w - q + 1) && !near(at(x, y), rgb(ink.panel))) dirty++;
    expect(dirty, 'pixels étrangers dans la marge').toBe(0);
    expect(sizeOf(d)[0]).toBeGreaterThan(0);
  });
});
