/* City Map Studio — produit un PDF par fichier Markdown du projet.
 *   node scripts/docs-pdf.mjs [dossier de sortie, « pdf » par défaut]
 * Fichiers : tous les .md suivis par Git (hors node_modules). Un PDF par fichier, à plat dans le dossier de sortie (nom = celui du .md).
 * Rendu : markdown-it (tableaux, code), KaTeX (formules $…$ et $$…$$), Mermaid (blocs ```mermaid), puis Chromium (Playwright) pour le PDF, A4.
 * Aucun appel réseau : KaTeX et Mermaid viennent de node_modules. Les liens vers un autre .md deviennent des liens vers son PDF. */
import {execFileSync} from 'node:child_process';
import {mkdirSync, readFileSync, writeFileSync, existsSync, statSync} from 'node:fs';
import {basename, dirname, join, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';
import {crc32} from 'node:zlib';
import MarkdownIt from 'markdown-it';
import katexModule from '@vscode/markdown-it-katex';
const katexPlugin = katexModule.default ?? katexModule;
import {chromium} from 'playwright';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = resolve(root, process.argv[2] || 'pdf');
const require = createRequire(import.meta.url);
const mermaidJs = require.resolve('mermaid/dist/mermaid.min.js');
const katexCss = readFileSync(join(dirname(require.resolve('katex/package.json')), 'dist', 'katex.min.css'), 'utf8')
  .replace(/url\(fonts\//g, `url(${pathToFileURL(join(dirname(require.resolve('katex/package.json')), 'dist', 'fonts')).href}/`);

const files = execFileSync('git', ['ls-files', '*.md'], {cwd: root, encoding: 'utf8'}).split('\n').filter(f => f && !f.startsWith('node_modules/'));
if (!files.length) throw new Error('Aucun fichier Markdown suivi par Git');
const names = new Set(files.map(f => basename(f)));
if (names.size !== files.length) throw new Error('Deux fichiers Markdown portent le même nom : ' + files.join(', '));

const md = new MarkdownIt({html: false, linkify: true, typographer: false}).use(katexPlugin);
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// Bloc ```mermaid → <pre class="mermaid"> (rendu par Mermaid dans la page)
const fence = md.renderer.rules.fence;
md.renderer.rules.fence = (tokens, i, o, env, self) => {
  const t = tokens[i];
  return t.info.trim() === 'mermaid' ? `<pre class="mermaid">${esc(t.content)}</pre>\n` : fence(tokens, i, o, env, self);
};
// Lien vers un autre .md du projet → son PDF ; l'ancre est conservée telle quelle (elle ne mène nulle part si le titre n'a pas d'identifiant)
md.core.ruler.push('md-links', state => {
  for (const b of state.tokens) for (const t of b.children || []) {
    if (t.type !== 'link_open') continue;
    const href = t.attrGet('href') || '';
    const m = /^(?!https?:|mailto:)([^#]*?)([^/#]+\.md)(#.*)?$/.exec(href);
    if (m && names.has(m[2])) t.attrSet('href', m[2].replace(/\.md$/, '.pdf') + (m[3] || ''));
  }
});

const CSS = `
  @page { size: A4; margin: 18mm 16mm; }
  body { font: 10.5pt/1.45 system-ui, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif; color: #1b1b1b; }
  h1, h2, h3, h4 { line-height: 1.2; break-after: avoid; }
  h1 { font-size: 21pt; border-bottom: 1px solid #bbb; padding-bottom: 4pt; }
  h2 { font-size: 15pt; margin-top: 20pt; border-bottom: 1px solid #ddd; padding-bottom: 2pt; }
  h3 { font-size: 12.5pt; } h4 { font-size: 11pt; }
  a { color: #0b57a4; text-decoration: none; }
  code, pre { font: 9pt/1.35 ui-monospace, "SF Mono", Consolas, "DejaVu Sans Mono", monospace; }
  code { background: #f1f1f1; padding: 0 2pt; border-radius: 2pt; overflow-wrap: anywhere; }
  pre { background: #f6f6f6; border: 1px solid #e2e2e2; padding: 6pt 8pt; white-space: pre-wrap; overflow-wrap: anywhere; break-inside: avoid; }
  pre code { background: none; padding: 0; }
  pre.mermaid { background: none; border: 0; text-align: center; white-space: normal; }
  table { border-collapse: collapse; width: 100%; margin: 8pt 0; font-size: 9pt; }
  th, td { border: 1px solid #ccc; padding: 3pt 5pt; vertical-align: top; overflow-wrap: anywhere; }
  th { background: #efefef; text-align: left; }
  tr { break-inside: avoid; }
  blockquote { margin: 8pt 0; padding: 2pt 10pt; border-left: 3px solid #bbb; color: #444; }
  img, svg { max-width: 100%; height: auto; }
  hr { border: 0; border-top: 1px solid #ccc; margin: 14pt 0; }
  ${katexCss}`;

mkdirSync(out, {recursive: true});
const browser = await chromium.launch(process.env.CMS_CHROMIUM ? {executablePath: process.env.CMS_CHROMIUM, args: ['--no-sandbox']} : {});
let failed = 0;
const done = [];   // {name, title, bytes} des PDF produits, pour la page d'index
try {
  for (const f of files) {
    const src = readFileSync(join(root, f), 'utf8');
    const title = (/^#\s+(.+)$/m.exec(src) || [, basename(f, '.md')])[1].replace(/[`*_]/g, '');
    const base = pathToFileURL(join(root, dirname(f)) + '/').href;
    const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><base href="${base}"><title>${esc(title)}</title><style>${CSS}</style></head><body>${md.render(src)}</body></html>`;
    const tmp = join(out, '.' + basename(f, '.md') + '.html');
    writeFileSync(tmp, html);   // page locale : Chromium lit ainsi les images relatives et les polices de KaTeX
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    try {
      await page.goto(pathToFileURL(tmp).href);
      if (await page.$('pre.mermaid')) {
        await page.addScriptTag({path: mermaidJs});
        await page.evaluate(async () => {
          // @ts-ignore
          mermaid.initialize({startOnLoad: false, theme: 'neutral', securityLevel: 'strict', flowchart: {htmlLabels: false}});
          // @ts-ignore
          await mermaid.run({querySelector: 'pre.mermaid'});
        });
        if (await page.$('pre.mermaid:not([data-processed])')) errors.push('diagramme Mermaid non rendu');
      }
      await page.evaluate(() => document.fonts.ready);
      if (errors.length) throw new Error(errors.join(' ; '));
      const pdf = join(out, basename(f, '.md') + '.pdf');
      await page.pdf({path: pdf, format: 'A4', printBackground: true, displayHeaderFooter: true,
        headerTemplate: '<span></span>',
        footerTemplate: `<div style="font:8px sans-serif;color:#777;width:100%;padding:0 16mm;display:flex;justify-content:space-between"><span>${esc(title)}</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>`,
        margin: {top: '18mm', bottom: '18mm', left: '16mm', right: '16mm'}});
      done.push({name: basename(pdf), title, bytes: statSync(pdf).size});
      console.log('✓', f, '→', pdf.replace(root + '/', ''));
    } catch (e) {
      failed++; console.error('✗', f, ':', e.message);
    } finally {
      await page.close();
      if (existsSync(tmp)) (await import('node:fs')).rmSync(tmp);
    }
  }
} finally { await browser.close(); }
// Archive ZIP (méthode « stockée » : les PDF sont déjà compressés) de tous les PDF, pour un seul téléchargement
const ZIP_NAME = 'city-map-studio-pdf.zip';
function zipOf(items) {
  const parts = [], central = [];
  let offset = 0;
  const u16 = n => { const b = Buffer.alloc(2); b.writeUInt16LE(n); return b; }, u32 = n => { const b = Buffer.alloc(4); b.writeUInt32LE(n >>> 0); return b; };
  for (const {name, data} of items) {
    const nm = Buffer.from(name, 'utf8'), crc = crc32(data);
    const common = [u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(crc), u32(data.length), u32(data.length), u16(nm.length), u16(0)];   // 0x0800 : noms en UTF-8 ; date 1980-01-01
    const local = Buffer.concat([u32(0x04034b50), ...common, nm]);
    central.push(Buffer.concat([u32(0x02014b50), u16(20), ...common, u16(0), u16(0), u16(0), u32(0), u32(offset), nm]));
    parts.push(local, data); offset += local.length + data.length;
  }
  const cd = Buffer.concat(central);
  return Buffer.concat([...parts, cd, u32(0x06054b50), u16(0), u16(0), u16(items.length), u16(items.length), u32(cd.length), u32(offset), u16(0)]);
}
// Page d'index : GitHub Pages n'affiche pas le contenu d'un dossier, cette page liste les PDF (pdf/index.html, servie sous /pdf/)
if (done.length) {
  writeFileSync(join(out, ZIP_NAME), zipOf(done.map(d => ({name: d.name, data: readFileSync(join(out, d.name))}))));
  const version = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version;
  const size = n => n >= 1e6 ? (n / 1e6).toFixed(1).replace('.', ',') + ' Mo' : Math.round(n / 1e3) + ' Ko';
  const rows = done.sort((a, b) => a.title.localeCompare(b.title, 'fr')).map(d => `<li><a href="${esc(d.name)}">${esc(d.title)}</a> <small>${esc(d.name)} · ${size(d.bytes)}</small></li>`).join('\n');
  writeFileSync(join(out, 'index.html'), `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>City Map Studio — documents PDF</title>
<style>body{font:16px/1.5 system-ui,sans-serif;max-width:40rem;margin:2rem auto;padding:0 1rem;color:#1b1b1b}li{margin:.6rem 0}small{color:#666;display:block}.all{display:inline-block;margin-top:.4rem;padding:.5rem .9rem;border-radius:.4rem;background:#0b57a4;color:#fff;text-decoration:none}a{color:#0b57a4}</style></head>
<body><h1>City Map Studio — documents PDF</h1><p>Version ${esc(version)}. <a class="all" href="${ZIP_NAME}" download>Tout télécharger (ZIP, ${size(done.reduce((n, d) => n + d.bytes, 0))})</a></p><ul>
${rows}
</ul><p><a href="../">Ouvrir l'application</a></p></body></html>
`);
}
if (failed) { console.error(`${failed} fichier(s) en échec`); process.exit(1); }
