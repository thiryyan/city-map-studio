// Zone de sécurité (#150, dette de test P2) : trait à 5 mm et éléments signalés, par format (src/core/geo/safe-zone.ts).
import {describe, expect, test} from 'vitest';
import {FORMATS} from '../../src/content/config.js';
import {SAFE_LABELS, SAFE_MM, safeInset, safeOutside, safeReport} from '../../src/core/geo/safe-zone.js';

const W = 600, box = (k: string, x1: number, y1: number, x2: number, y2: number) => ({k, x1, y1, x2, y2});

describe('bande de 5 mm', () => {
  test('SAFE_MM vaut 5', () => expect(SAFE_MM).toBe(5));
  // largeur imprimée (petit côté, portrait) : A4 210 mm, A3 297, 50 × 70 : 500, 10 × 15 : 100
  test.each(FORMATS.map(([key, , small]) => [key, small] as const))('format %s (%i mm de large) : 5 mm = 5 / largeur de l\'affiche', (_k, mm) => {
    expect(safeInset(W, mm)).toBeCloseTo(5 / mm * W, 10);
  });
  test('plus l\'affiche est petite, plus la bande est large (10 × 15 > A4 > 50 × 70)', () => {
    expect(safeInset(W, 100)).toBeGreaterThan(safeInset(W, 210)); expect(safeInset(W, 210)).toBeGreaterThan(safeInset(W, 500));
  });
  test('paysage : la largeur imprimée est le grand côté, la bande rétrécit', () => expect(safeInset(W, 297)).toBeLessThan(safeInset(W, 210)));
});

describe('éléments signalés, par format', () => {
  const H = 900;
  test.each(FORMATS.map(([key, , small]) => [key, small] as const))('format %s : un élément juste dans la bande est signalé, juste en dedans non', (_k, mm) => {
    const i = safeInset(W, mm);
    expect(safeOutside([box('title', i - 3, 300, 300, 340)], W, H, mm)).toEqual(['le titre']);           // déborde à gauche
    expect(safeOutside([box('title', i + 3, 300, 300, 340)], W, H, mm)).toEqual([]);                     // dedans
    expect(safeOutside([box('date', 100, i - 3, 200, i + 20)], W, H, mm)).toEqual(['la date']);            // en haut
    expect(safeOutside([box('legend', 100, 800, 200, H - i + 3)], W, H, mm)).toEqual(['la légende']);   // en bas
    expect(safeOutside([box('names', 100, 800, W - i + 3, 850)], W, H, mm)).toEqual(['les noms']);      // à droite
  });
  test('tolérance d\'un demi-pixel : un élément à ½ px de la bande n\'est pas signalé', () => {
    const i = safeInset(W, 210); expect(safeOutside([box('title', i - 0.4, 300, 300, 340)], W, H, 210)).toEqual([]);
  });
  test('un élément vide (x2 ≤ x1) est ignoré', () => expect(safeOutside([box('title', 0, 0, 0, 40)], W, H, 210)).toEqual([]));
  test('libellés sans doublon, un libellé par genre, genre inconnu = « un texte »', () => {
    const r = safeOutside([box('title', 0, 0, 50, 40), box('title', 0, 100, 50, 140), box('coords', 0, 200, 50, 240), box('zzz', 0, 300, 50, 340)], W, H, 210);
    expect(r).toEqual(['le titre', 'les coordonnées', 'un texte']);
  });
  test('chaque genre de texte a son libellé', () => {
    for (const k of Object.keys(SAFE_LABELS)) expect(safeOutside([box(k, 0, 300, 50, 340)], W, H, 210)).toEqual([SAFE_LABELS[k]]);
  });
});

describe('message du relevé', () => {
  const H = 900;
  test('rien dans la bande : message rassurant, sans alerte', () => {
    expect(safeReport([box('title', 200, 300, 400, 340)], W, H, 210, 'a4')).toEqual({msg: 'Textes et repères dans la zone imprimable.', warn: false});
  });
  test('un élément : alerte et conseil de marge', () => {
    const r = safeReport([box('title', 0, 300, 100, 340)], W, H, 210, 'a4');
    expect(r.warn).toBe(true); expect(r.msg).toBe('⚠ Trop près du bord pour une imprimante de bureau : le titre. Augmentez la marge (étape L’allure) ou réduisez la taille de ces textes.');
  });
  test('plusieurs éléments : énumération « a, b et c »', () => {
    const r = safeReport([box('title', 0, 300, 100, 340), box('date', 0, 400, 100, 440), box('names', 0, 500, 100, 540)], W, H, 210, 'a4');
    expect(r.msg).toContain('le titre, la date et les noms.');
  });
  test('10 × 15, mention des sources seule : conseil « sans marge », pas de conseil de marge', () => {
    const r = safeReport([box('attribution', 100, 880, 300, 899)], W, H, 100, '10x15');
    expect(r.warn).toBe(true); expect(r.msg).toContain('imprimez « sans marge »'); expect(r.msg).not.toContain('Augmentez la marge');
  });
  test('10 × 15, mention des sources et un titre : les deux conseils', () => {
    const r = safeReport([box('attribution', 100, 880, 300, 899), box('title', 0, 300, 100, 340)], W, H, 100, '10x15');
    expect(r.msg).toContain('Augmentez la marge'); expect(r.msg).toContain('imprimez « sans marge »');
  });
  test('A4, mention des sources : conseil de marge seulement (pas de conseil photo)', () => {
    const r = safeReport([box('attribution', 100, 880, 300, 899)], W, H, 210, 'a4');
    expect(r.msg).toContain('Augmentez la marge'); expect(r.msg).not.toContain('sans marge');
  });
});
