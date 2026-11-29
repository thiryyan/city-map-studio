// Fichiers d'export (#119) : PNG avec sa résolution (pHYs) et PDF d'une page, écrits à la main.
import {describe, expect, test} from 'vitest';
import {pdfFromJpeg, withDpi} from '../../src/render/encode.js';

// PNG 1 × 1 px valide (signature, IHDR, IDAT, IEND)
const PNG_1PX = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='), c => c.charCodeAt(0));
const text = (b: Uint8Array) => new TextDecoder('latin1').decode(b);

describe('withDpi', () => {
  test('insère un chunk pHYs de 300 DPI (11811 px/m) juste après IHDR, sans toucher au reste', async () => {
    const out = new Uint8Array(await (await withDpi(new Blob([PNG_1PX as BlobPart]), 300)).arrayBuffer());
    expect(out.length).toBe(PNG_1PX.length + 21);
    expect(Array.from(out.subarray(0, 33))).toEqual(Array.from(PNG_1PX.subarray(0, 33)));
    expect(Array.from(out.subarray(54))).toEqual(Array.from(PNG_1PX.subarray(33)));
    const dv = new DataView(out.buffer, 33, 21);
    expect(dv.getUint32(0)).toBe(9); expect(text(out.subarray(37, 41))).toBe('pHYs');
    expect(dv.getUint32(8)).toBe(11811); expect(dv.getUint32(12)).toBe(11811); expect(out[49]).toBe(1);
  });
  test('la somme de contrôle du chunk est celle de la norme (CRC-32 de « pHYs » + données)', async () => {
    const out = new Uint8Array(await (await withDpi(new Blob([PNG_1PX as BlobPart]), 72)).arrayBuffer());
    const body = out.subarray(37, 50); let c = ~0;
    for (const b of body) { c ^= b; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; }
    expect(new DataView(out.buffer).getUint32(50)).toBe((~c) >>> 0);
  });
});

describe('pdfFromJpeg', () => {
  const jpeg = new Uint8Array([0xFF, 0xD8, 1, 2, 3, 0xFF, 0xD9]);
  test('une page à la taille exacte (A4 en points), image JPEG sans rééchantillonnage', async () => {
    const blob = pdfFromJpeg(jpeg, 2480, 3508, [210, 297], 'Blois'), s = text(new Uint8Array(await blob.arrayBuffer()));
    expect(blob.type).toBe('application/pdf');
    expect(s.startsWith('%PDF-1.4\n')).toBe(true); expect(s.trimEnd().endsWith('%%EOF')).toBe(true);
    expect(s).toContain('/MediaBox [0 0 595.28 841.89]');
    expect(s).toContain('/Width 2480 /Height 3508'); expect(s).toContain('/Filter /DCTDecode /Length 7');
    expect(s).toContain('/Count 1');
  });
  test('titre en UTF-16BE hexadécimal (accents) et table des références cohérente', async () => {
    const bytes = new Uint8Array(await pdfFromJpeg(jpeg, 10, 10, [100, 150], 'Orléans').arrayBuffer()), s = text(bytes);
    expect(s).toContain('/Title <FEFF004F0072006C00E90061006E0073>');
    const xref = Number(/startxref\n(\d+)/.exec(s)![1]);
    expect(s.slice(xref, xref + 4)).toBe('xref');
    for (const m of s.slice(xref).matchAll(/(\d{10}) 00000 n/g)) expect(/^\d+ 0 obj/.test(s.slice(Number(m[1])))).toBe(true);
  });
});
