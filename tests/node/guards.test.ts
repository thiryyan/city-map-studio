// Garde-fous d'architecture (#35, #102, #118) : règle de dépendance entre couches de src/, plafonds qui ne peuvent que baisser.
// Les noms utilisés sans import et les variables importées réaffectées sont refusés par TypeScript (npm run typecheck).
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {expect, test} from 'vitest';

const MAX = Object.fromEntries(readFileSync(new URL('./layers.max', import.meta.url), 'utf8').split(/\s+/).filter(l => l.includes(':')).map(l => l.split(':')));
const report = JSON.parse(execFileSync('node', ['scripts/check-layers.mjs', '--json'], {encoding: 'utf8'})) as Record<string, string[][]>;

test.each([
  ['imports', 'imports hors règle (importer dans le bon sens, ou passer par un événement)'],
  ['late', 'appels par le registre « late »'],
  ['writes', 'écritures directes de l\'état hors du magasin (passer par update())'],
  ['cms', 'occurrences du registre global « CMS. » (importer directement le module)'],
  ['big', 'fichiers source de plus de 40 Ko'],
])('couches : %s', (key, label) => {
  const items = report[key], cap = Number(MAX[key]);
  expect(items.length, `${label} : ${items.slice(0, 20).map(i => i.join(' → ')).join(' ; ')}`).toBeLessThanOrEqual(cap);
  if (items.length < cap) throw new Error(`abaisser le plafond « ${key} » de tests/node/layers.max à ${items.length}`);
});
