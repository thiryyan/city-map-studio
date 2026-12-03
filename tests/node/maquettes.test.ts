// Maquette de la lumière (H5, #168, D14) : page autonome HORS de l'application. Garde-fous : sans réseau, images présentes, absente de la compilation.
import {existsSync, readFileSync} from 'node:fs';
import {join} from 'node:path';
import {describe, expect, test} from 'vitest';

const DIR = 'maquettes', read = (f: string) => readFileSync(f, 'utf8');
const page = read(join(DIR, 'index.html')), sansCommentaires = page.replace(/<!--[\s\S]*?-->/g, '');

describe('maquette de la lumière (#168)', () => {
  test('page autonome, sans réseau : aucune adresse absolue, aucun appel réseau, aucun script ni feuille externes', () => {
    expect(sansCommentaires).not.toMatch(/https?:\/\//);
    expect(sansCommentaires).not.toMatch(/\bfetch\(|XMLHttpRequest|WebSocket|sendBeacon|\bimport\(|<script[^>]+\bsrc=|<link[^>]+rel=["']?stylesheet/);
  });
  test('toutes les images référencées existent dans assets/', () => {
    const refs = [...new Set([...sansCommentaires.matchAll(/assets\/[\w.-]+\.png/g)].map(m => m[0]))];
    expect(refs.length, 'affiches et masques référencés').toBeGreaterThanOrEqual(8);
    for (const r of refs) expect(existsSync(join(DIR, r)), r).toBe(true);
  });
  test('les quatre effets, les deux paliers, le capteur, reduced-motion et la boucle sont présents', () => {
    for (const m of ['mix-blend-mode', 'mask-image', 'radial-gradient', 'prefers-reduced-motion', 'requestPermission', 'deviceorientation', 'getContext(\'webgl\'', 'LOOP_MS = 4000']) expect(page, m).toContain(m);
    for (const v of ['or', 'eau', 'lum', 'jn']) expect(page, v).toContain(`name="fx" value="${v}"`);
  });
  test('hors de la compilation : ni le script de construction, ni le service worker, ni le manifeste ne la citent', () => {
    for (const f of ['scripts/build.mjs', 'sw.js', 'manifest.webmanifest', 'index.html']) expect(read(f), f).not.toMatch(/maquettes/);
  });
});
