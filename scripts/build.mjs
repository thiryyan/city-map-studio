// City Map Studio — construction du site publié (#97, lot 4 : #102)
//
// Les sources sont des modules ES en TypeScript (src/app/main.ts et ses imports, #103 ; src/ par domaine, #118) : le navigateur ne les lit pas telles
// quelles. Le build produit dist/, la version publiée :
//   - les modules réunis par esbuild en un script de démarrage js/app.<empreinte>.js (module ES, minifié) et en morceaux
//     js/chunk.<empreinte>.js chargés à la demande par import() (#139 : section Illustration) ; aucun nom global (en mode ?test
//     seulement : window.__cms et la façade de test de src/app/main.ts) ; le site est servi en http(s) (service worker, modules) :
//     l'ouverture en file:// n'est plus prise en charge ;
//   - css/app.css (des @import vers css/parts/*.css, un fichier par composant, #132) assemblée par esbuild puis minifiée en une seule feuille
//     css/app.<empreinte>.css : une requête et un fichier précaché, comme avant le découpage ;
//   - VERSION (sw.js) et la version de src/core/build.ts générées, au format SemVer : <version de package.json>+<empreinte> ;
//   - liste APP de sw.js générée à partir des fichiers réellement publiés ;
//   - lib/, icons/, manifeste et .nojekyll copiés.
//
// Usage : node scripts/build.mjs [dossier de sortie, dist par défaut] ; CMS_DEBUG_BUILD=1 : script non minifié (débogage)
import {readFile, writeFile, mkdir, rm, cp} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {build, transform} from 'esbuild';

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.resolve(SRC, process.argv[2] || 'dist');
const read = f => readFile(path.join(SRC, f), 'utf8');
const hash = s => createHash('sha256').update(s).digest('hex');
const fail = msg => { console.error('✗ ' + msg); process.exit(1); };

let html = await read('index.html');

// 1. Modules : point d'entrée src/app/main.ts (balise <script type="module"> de index.html)
const SCRIPT_RE = /<script type="module" src="src\/app\/main\.ts"><\/script>\n?/;
if (!SCRIPT_RE.test(html)) fail('<script type="module" src="src/app/main.ts"> introuvable dans index.html');
const MIN = !process.env.CMS_DEBUG_BUILD;   // CMS_DEBUG_BUILD=1 : noms lisibles dans les piles d'appel
// Worker d'export (#119) : src/render/worker.ts et ses imports (core, content, render seulement), en module ES ; son adresse est connue de la page
const workerCode = (await build({
  entryPoints: [path.join(SRC, 'src/render/worker.ts')], bundle: true, format: 'esm', write: false,
  minify: MIN, target: 'es2020', legalComments: 'none', charset: 'utf8'
})).outputFiles[0].text;
const workerName = `js/render.worker.${hash(workerCode).slice(0, 10)}.js`;
// Les morceaux (import() dynamiques) sont précachés avec l'application (hors ligne) mais ne comptent pas au démarrage
const bundle = async () => (await build({
  entryPoints: [path.join(SRC, 'src/app/main.ts')], bundle: true, format: 'esm', splitting: true, outdir: SRC, write: false,
  entryNames: 'js/app.[hash]', chunkNames: 'js/chunk.[hash]',
  minify: MIN, target: 'es2020', legalComments: 'none', charset: 'utf8',
  jsx: 'automatic', jsxImportSource: 'preact',
  define: {__RENDER_WORKER__: JSON.stringify(workerName)}
})).outputFiles.map(f => ({name: path.relative(SRC, f.path), code: f.text}));
let outs = await bundle();

// 2. CSS
// Les @import de css/app.css sont résolus dans l'ordre de la feuille (l'ordre porte la cascade) ; source assemblée, non minifiée
const cssSrc = (await build({entryPoints: [path.join(SRC, 'css/app.css')], bundle: true, write: false, loader: {'.css': 'css'}, logLevel: 'silent'})).outputFiles[0].text;

// 3. Version (SemVer, #118) : version de package.json + empreinte du contenu publié en métadonnée de build
const pkg = JSON.parse(await read('package.json'));
if (!/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(pkg.version || '')) fail(`package.json : version « ${pkg.version} » non conforme à SemVer`);
// La version de src/core/build.ts vaut '0.0.0-dev' dans les sources : remplacé dans le script construit
if (outs.reduce((n, o) => n + (o.code.match(/"0\.0\.0-dev"/g) || []).length, 0) !== 1) fail('build.ts : version « 0.0.0-dev » introuvable (ou en double) dans le script construit');
const contentHash = hash(outs.map(o => o.code).join('') + cssSrc + html).slice(0, 7);
const version = `${pkg.version}+${contentHash}`;
outs = outs.map(o => ({...o, code: o.code.replace('"0.0.0-dev"', JSON.stringify(version))}));
const entry = outs.find(o => /^js\/app\./.test(o.name));
if (!entry) fail('script de démarrage js/app.<empreinte>.js introuvable');
const jsName = entry.name, chunkNames = outs.filter(o => o !== entry).map(o => o.name);
const css = await transform(cssSrc, {loader: 'css', minify: true, legalComments: 'none', charset: 'utf8'});
const cssName = `css/app.${hash(css.code).slice(0, 10)}.css`;

// 4. index.html : un seul script, la feuille minifiée
html = html.replace(SCRIPT_RE, `<script type="module" src="${jsName}"></script>\n`);
if (!html.includes('href="css/app.css"')) fail('feuille css/app.css introuvable dans index.html');
html = html.replace('href="css/app.css"', `href="${cssName}"`);

// 5. Écriture de dist/
await rm(OUT, {recursive: true, force: true});
await mkdir(path.join(OUT, 'js'), {recursive: true});
await mkdir(path.join(OUT, 'css'), {recursive: true});
await writeFile(path.join(OUT, 'index.html'), html);
for (const o of outs) await writeFile(path.join(OUT, o.name), o.code);
await writeFile(path.join(OUT, workerName), workerCode);
await writeFile(path.join(OUT, cssName), css.code);
for (const f of ['lib', 'icons', 'manifest.webmanifest', '.nojekyll'])
  await cp(path.join(SRC, f), path.join(OUT, f), {recursive: true});
// MapLibre injecte sa feuille après css/app.css (src/map/maplibre-loader.ts) : hors couche, elle l'emporterait sur toute règle couchée de
// l'application (ex. `.maplibregl-map{position:relative}` contre `#ml-map{position:absolute}`). Copie publiée enveloppée dans la couche `vendor`,
// déclarée la plus basse en tête de css/app.css ; la source de lib/ reste telle que livrée par MapLibre.
await writeFile(path.join(OUT, 'lib/maplibre-gl.css'), `@layer vendor{${await read('lib/maplibre-gl.css')}}`);

// 6. sw.js : VERSION et APP générés (mêmes règles qu'avant : application, MapLibre, polices déclarées ; lib/sky/,
//    woff2 et licences mis en cache à leur premier usage)
let sw = await read('sw.js');
const APP_RE = /const APP = \[[\s\S]*?\];/;
if (!/const VERSION = '[^']*';/.test(sw) || !APP_RE.test(sw)) fail('sw.js : VERSION ou APP introuvable');
const app = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', cssName, jsName, ...chunkNames, workerName,
  'lib/maplibre-gl.js', 'lib/maplibre-gl.css', 'lib/fonts/fonts.css'];
sw = sw.replace(/const VERSION = '[^']*';/, `const VERSION = '${version}';`)
  .replace(APP_RE, `const APP = [${app.map(f => `'${f}'`).join(', ')}];`);
await writeFile(path.join(OUT, 'sw.js'), sw);

const kb = n => (n / 1024).toFixed(0) + ' Ko';
console.log(`✓ ${path.relative(SRC, OUT) || '.'}/ · ${version}`);
console.log(`  ${jsName} : ${kb(entry.code.length)}${chunkNames.map(n => ` · ${n} : ${kb(outs.find(o => o.name === n).code.length)}`).join('')} · ${workerName} : ${kb(workerCode.length)} · ${cssName} : ${kb(css.code.length)} (source ${kb(cssSrc.length)})`);
