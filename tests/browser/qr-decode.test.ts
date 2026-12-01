// Code QR : décodage par un lecteur indépendant de notre encodeur (jsqr, Apache-2.0, dépendance de développement seulement).
// qr.test.ts compare les pixels à l'encodeur ; ici, un lecteur tiers doit retrouver le contenu exact dans l'export réel (A4 et 10 × 15,
// 300 dpi), pour les trois types d'affiche, sur papier texturé avec effets, avec un message accentué, et une fois l'image réduite de
// moitié (photo prise de plus loin). Un défaut commun à l'encodeur et à la relecture des modules ne passe donc plus.
import jsQR from 'jsqr';
import {describe, expect, test} from 'vitest';
import {FORMATS} from '../../src/content/config.js';
import type {PosterDoc} from '../../src/core/doc/schema.js';
import {doc as sceneDoc} from '../../src/core/scene.js';
import {geom} from '../../src/render/layout.js';
import {qrPlacement} from '../../src/render/poster-qr.js';
import {compose, qrDocs, withIllustration} from './support.js';

/** Lit le code dans une zone de l'export qui déborde de 25 % autour du bloc (affiche comprise), à l'échelle `scale` */
function decode(cv: HTMLCanvasElement, P: {x: number, y: number, w: number, h: number}, scale: number): string | null {
  const m = Math.round(P.w * 0.25), x = Math.max(0, P.x - m), y = Math.max(0, P.y - m);
  const w = Math.min(cv.width, P.x + P.w + m) - x, h = Math.min(cv.height, P.y + P.h + m) - y;
  const out = document.createElement('canvas'); out.width = Math.round(w * scale); out.height = Math.round(h * scale);
  const ctx = out.getContext('2d', {willReadFrequently: true})!;
  ctx.imageSmoothingQuality = 'high'; ctx.drawImage(cv, x, y, w, h, 0, 0, out.width, out.height);
  const img = ctx.getImageData(0, 0, out.width, out.height);
  const r = jsQR(img.data, img.width, img.height, {inversionAttempts: 'attemptBoth'});
  return r ? new TextDecoder().decode(new Uint8Array(r.binaryData)) : null;
}

describe('exports : un lecteur indépendant retrouve le contenu du code', () => {
  const docs = qrDocs(), base = docs.find(([n]) => n === 'qr-carte')![1];
  const papier = structuredClone(base);
  papier.style.texture = 'kraft'; papier.style.folds = true; papier.style.effects.foil = true; papier.style.effects.riso = true;
  const accents = structuredClone(base); accents.qr.kind = 'text'; accents.qr.content = 'Là où tout a commencé — Blois, 23 septembre ♥';
  const all: [string, PosterDoc][] = [...docs, ['qr-carte-papier-et-effets', papier], ['qr-carte-message-accentue', accents]];
  const cases = all.flatMap(([name, d]) => ['a4', '10x15'].flatMap(format => [1, 0.5].map(scale => [`${name} · ${format} · échelle ${scale}`, d, format, scale] as const)));
  test.each(cases)('%s', async (_label, d0, format, scale) => {
    const d: PosterDoc = structuredClone(d0); d.output.format = format as PosterDoc['output']['format'];
    if (d.kind !== 'map') await withIllustration(d);
    const f = FORMATS.find(x => x[0] === format)!, W = Math.round(f[2] / 25.4 * 300), H = Math.round(f[3] / 25.4 * 300);
    const cv = await compose(d, W, H), P = qrPlacement(geom(sceneDoc, W, H), W, H)!;
    expect(P, 'le code est placé').not.toBeNull();
    expect(decode(cv, P, scale), 'contenu lu par jsqr').toBe(d.qr.content);
  });
});
