// City Map Studio — Tableau des réglages de docs/inventaire-interface.md, produit depuis le registre (src/content/settings.ts, #166).
// Réécrit le seul bloc compris entre les deux balises ; la prose autour reste écrite à la main. tests/node/inventaire.test.ts échoue
// si le bloc n'est pas à jour. Usage : npm run inventaire
import {build} from 'esbuild';
import {readFileSync, writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

export const DOC = 'docs/inventaire-interface.md', START = '<!-- registre:début (npm run inventaire) -->', END = '<!-- registre:fin -->';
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

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const {outputFiles} = await build({entryPoints: [path.join(root, 'src/content/settings.ts')], bundle: true, write: false, format: 'esm', platform: 'node', logLevel: 'silent'});
  const mod = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].text).toString('base64'));
  const file = path.join(root, DOC), next = withTable(readFileSync(file, 'utf8'), renderTable(mod));
  writeFileSync(file, next); console.log(`${DOC} : ${mod.settings().length} entrées`);
}
