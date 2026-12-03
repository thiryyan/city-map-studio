// Couches CSS natives (#173) : la priorité entre familles de feuilles est déclarée (`@layer`), non plus déduite de l'ordre des fichiers.
// Garde-fou 1 : aucune règle hors `@layer` (sinon elle l'emporterait sur toute règle couchée, quelle que soit sa spécificité).
// Garde-fou 2 : table feuille → couche figée ici ; ajouter ou déplacer une feuille oblige à modifier cette table (et sa justification).
import {existsSync, readdirSync, readFileSync} from 'node:fs';
import {join} from 'node:path';
import {expect, test} from 'vitest';

/** Ordre de déclaration : la dernière couche l'emporte (les `!important` s'inversent : la première l'emporte) */
const LAYERS = ['vendor', 'base', 'shell', 'components', 'views', 'utilities'];
const TABLE: Record<string, string> = {
  '01-base': 'base',
  '02-coque': 'shell', '03-onglets': 'shell', '05-voyant-etat': 'shell',
  '06-composants': 'components', '08-fenetres': 'components',
  '04-barre-actions': 'views', '07-scene': 'views', '09-etapes': 'views', '10-reglages-affiche': 'views', '11-type-affiche': 'views',
  '12-illustration': 'views', '13-lecture-modification': 'views', '14-apercu-seul': 'views', '15-variantes': 'views', '16-decrire-en-mots': 'views',
  '17-parcours-express': 'views', '18-series': 'views', '19-export-diagnostic': 'views', '20-a-propos-essais': 'views', '21-mes-affiches': 'views',
  '22-utilitaires': 'utilities',
};
const strip = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '');
const app = strip(readFileSync('css/app.css', 'utf8'));

test('app.css : déclaration unique de l\'ordre des couches, en tête', () => {
  const statements = [...app.matchAll(/@layer\s+([^;{]+);/g)];
  expect(statements).toHaveLength(1);
  expect(statements[0][1].split(',').map(s => s.trim())).toEqual(LAYERS);
  expect(app.trimStart().startsWith('@layer')).toBe(true);
});

test('app.css : rien d\'autre que la déclaration des couches et des @import couchés (aucune règle hors couche)', () => {
  const rest = app.replace(/@layer\s+[^;{]+;/g, '').replace(/@import\s+'[^']+'\s+layer\(\w+\);/g, '').trim();
  expect(rest, 'règle ou @import sans layer() dans css/app.css').toBe('');
});

test('table feuille → couche : chaque feuille de css/parts/ est importée une fois, dans la couche prévue, dans l\'ordre numérique', () => {
  const imports = [...app.matchAll(/@import\s+'\.\/parts\/([^']+)\.css'\s+layer\((\w+)\);/g)].map(m => [m[1], m[2]]);
  const files = readdirSync('css/parts').filter(f => f.endsWith('.css')).map(f => f.replace(/\.css$/, '')).sort();
  expect(imports.map(i => i[0])).toEqual(files);
  expect(Object.fromEntries(imports)).toEqual(TABLE);
  for (const [, layer] of imports) expect(LAYERS).toContain(layer);
});

test('les feuilles de css/parts/ ne déclarent ni couche ni import (elles ne peuvent pas sortir de leur couche)', () => {
  for (const f of readdirSync('css/parts')) expect(strip(readFileSync(join('css/parts', f), 'utf8')), f).not.toMatch(/@layer|@import/);
});

/** Premiers niveaux d'une feuille : texte de chaque instruction ou règle avant `{` ou `;` à profondeur 0 */
const topLevel = (css: string) => {
  const out: string[] = []; let depth = 0, cur = '', q = '';
  for (const ch of css) {
    if (q) { if (depth === 0) cur += ch; if (ch === q) q = ''; continue; }
    if (ch === '"' || ch === "'") { q = ch; if (depth === 0) cur += ch; continue; }
    if (ch === '{') { if (depth === 0) { out.push(cur.trim()); cur = ''; } depth++; continue; }
    if (ch === '}') { depth--; continue; }
    if (ch === ';' && depth === 0) { out.push(cur.trim()); cur = ''; continue; }
    if (depth === 0) cur += ch;
  }
  return out.filter(Boolean);
};
const ROOT = process.env.CMS_ROOT || 'dist';
test('site construit : feuille d\'application entièrement couchée, MapLibre dans la couche vendor', () => {
  expect(existsSync(join(ROOT, 'css')), `site construit introuvable dans ${ROOT} : npm run build`).toBe(true);
  const name = readdirSync(join(ROOT, 'css')).find(n => /^app\..+\.css$/.test(n))!;
  const tops = topLevel(readFileSync(join(ROOT, 'css', name), 'utf8'));
  expect(tops.filter(t => !t.startsWith('@layer')), 'instructions hors @layer dans la feuille construite').toEqual([]);
  expect(tops[0]).toBe(`@layer ${LAYERS.join(',')}`);
  const ml = readFileSync(join(ROOT, 'lib/maplibre-gl.css'), 'utf8');
  expect(topLevel(ml)).toEqual(['@layer vendor']);
});
