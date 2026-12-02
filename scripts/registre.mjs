// City Map Studio — Produits du registre des réglages (src/content/settings.ts, #166). Usage : npm run registre
//   1. src/content/settings-index.ts : index chargé au démarrage (cibles de l'inspecteur, champs qui ouvrent « Plus de réglages ») ;
//      le registre complet (libellés, mots-clés, options) reste dans le morceau de la palette (décision D4, E19).
//   2. docs/inventaire-interface.md : tableau des réglages, entre ses deux balises ; la prose autour reste écrite à la main.
// tests/node/registre.test.ts échoue si l'un des deux n'est pas à jour.
import {build} from 'esbuild';
import {readFileSync, writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

export const DOC = 'docs/inventaire-interface.md', INDEX = 'src/content/settings-index.ts', START = '<!-- registre:début (npm run registre) -->', END = '<!-- registre:fin -->';
const KIND = {toggle: 'case', choice: 'option', range: 'curseur', text: 'champ', action: 'commande', navigate: 'accès'};
const esc = s => String(s).replace(/\|/g, '\\|');

/** Bloc Markdown : un tableau par étape, une ligne par entrée du registre */
export function renderTable({settings, pathOf, selectorOf, STEP_LABELS}) {
  const all = settings(), groups = [...Object.keys(STEP_LABELS), undefined];
  const out = [START, '', `${all.length} entrées, dont ${all.filter(s => s.kind === 'choice').length} options produites depuis les catalogues (ambiances, thèmes, gabarits, polices, papiers, repères).`, ''];
  for (const step of groups) {
    const rows = all.filter(s => s.step === step); if (!rows.length) continue;
    out.push(`#### ${step ? STEP_LABELS[step] : 'Barre d’actions et commandes'} (${rows.length})`, '', '| Réglage | Chemin | Type | Champ ou élément | Contexte | Identifiant |', '| :--- | :--- | :--- | :--- | :--- | :--- |');
    for (const s of rows) out.push(`| ${esc(s.label)} | ${esc(pathOf(s))} | ${KIND[s.kind]} | ${s.field ? '`' + s.field + '`' : s.sel ? '`' + esc(s.sel) + '`' : s.cmd ? 'commande `' + s.cmd + '`' : ''} | ${s.when ? esc(s.when) : ''} | \`${s.id}\` |`);
    out.push('');
  }
  out.push(END);
  return out.join('\n');
}
/** Texte du document avec le bloc remplacé */
export function withTable(doc, table) {
  const a = doc.indexOf(START), b = doc.indexOf(END);
  if (a < 0 || b < a) throw new Error(`${DOC} : balises du registre introuvables`);
  return doc.slice(0, a) + table + doc.slice(b + END.length);
}

/** Index du démarrage, déduit du registre */
export function renderIndex({BASE_SETTINGS, SECTIONS, selectorOf}) {
  const targets = BASE_SETTINGS.filter(s => s.journal && s.step).map(s => `  ${JSON.stringify(s.journal)}: {step: '${s.step}', focus: ${JSON.stringify(selectorOf(s))}},`);
  const steps = [...new Set(BASE_SETTINGS.map(s => s.step).filter(Boolean))];
  const watched = steps.map(st => [st, BASE_SETTINGS.filter(s => s.step === st && SECTIONS[s.section]?.more && s.field && s.watch !== false).map(s => s.field)])
    .filter(([, f]) => f.length).map(([st, f]) => `  ${st}: [${f.map(x => `'${x}'`).join(', ')}],`);
  return `/* City Map Studio — Index du registre des réglages chargé au démarrage (#166). PRODUIT par \`npm run registre\` depuis
 * src/content/settings.ts : ne pas modifier à la main (tests/node/registre.test.ts échoue s'il n'est pas à jour). */
import type {StepId} from './settings-sections.js';

/** Cibles de l'inspecteur : section du journal d'emprises → étape et élément du panneau qui prend le focus */
export const JOURNAL_TARGETS: Record<string, {step: StepId; focus: string}> = {
${targets.join('\n')}
};

/** Champs de « Plus de réglages » dont l'écart au défaut ouvre la section d'office, par étape */
export const WATCHED: Partial<Record<StepId, readonly string[]>> = {
${watched.join('\n')}
};
`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const {outputFiles} = await build({entryPoints: [path.join(root, 'src/content/settings.ts')], bundle: true, write: false, format: 'esm', platform: 'node', logLevel: 'silent'});
  const mod = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].text).toString('base64'));
  const file = path.join(root, DOC), next = withTable(readFileSync(file, 'utf8'), renderTable(mod));
  writeFileSync(file, next); writeFileSync(path.join(root, INDEX), renderIndex(mod));
  console.log(`${INDEX} et ${DOC} : ${mod.settings().length} entrées`);
}
