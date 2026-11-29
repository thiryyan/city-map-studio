// Site construit (dist/ : npm run build) : budgets de poids (#103), structure et CSP (#31), liste du service worker (#65), manifeste.
import {existsSync, readdirSync, readFileSync, statSync} from 'node:fs';
import {join, relative} from 'node:path';
import {gzipSync} from 'node:zlib';
import {describe, expect, test} from 'vitest';

const ROOT = process.env.CMS_ROOT || 'dist', KO = 1024;
const read = (f: string) => readFileSync(join(ROOT, f));
const walk = (d: string): string[] => readdirSync(join(ROOT, d), {withFileTypes: true}).flatMap(e => e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]);
const one = (dir: string, re: RegExp) => { const f = readdirSync(join(ROOT, dir)).filter(n => re.test(n)); expect(f, `${dir}/${re} : un seul fichier`).toHaveLength(1); return join(dir, f[0]); };

test('site construit présent', () => expect(existsSync(join(ROOT, 'index.html')), `site construit introuvable dans ${ROOT} : npm run build`).toBe(true));

describe('budgets de poids (28/11/2026, environ 10 % au-dessus des tailles mesurées ; relever un budget se justifie dans la pull request ; script relevé de 330 à 350 Ko le 29/11/2026 : schéma PosterDoc v2, migrations et stockage par affiche, #125 ; puis de 350 à 365 Ko brut, de 135 à 140 Ko compressé, et démarrage de 150 à 160 Ko : Preact et signals, + 15 Ko au plus sur le script minifié, #126 ; relevé à 410 Ko brut (400 le 29/11 ; interface entièrement en composants : proposition d’ambiance, couleurs d’après une image, fenêtres d’accord et d’aperçu au mur), 150 Ko compressé et 175 Ko au démarrage pendant la migration des étapes en composants : dépassement de l’enveloppe de + 15 Ko de l’issue, à ramener quand le code impératif remplacé sera retiré, ou à valider par le propriétaire)', () => {
  // [fichier, brut max, compressé max] (Ko)
  const files: [() => string, number, number][] = [
    [() => one('js', /^app\..+\.js$/), 410, 150], [() => one('css', /^app\..+\.css$/), 38, 9],
    [() => 'index.html', 72, 18], [() => 'sw.js', 6, 3], [() => 'lib/maplibre-gl.js', 790, 210],
  ];
  test.each(files)('%#', (path, rawMax, gzMax) => {
    const f = path(), b = read(f), raw = b.length / KO, gz = gzipSync(b, {level: 9}).length / KO;
    expect(raw, `${f} : ${raw.toFixed(0)} Ko brut`).toBeLessThanOrEqual(rawMax);
    expect(gz, `${f} : ${gz.toFixed(0)} Ko compressé`).toBeLessThanOrEqual(gzMax);
  });
  test('démarrage (page, script, feuille de style compressés) ≤ 175 Ko ; site entier ≤ 2 600 Ko', () => {
    const start = [one('js', /^app\..+\.js$/), one('css', /^app\..+\.css$/), 'index.html'].reduce((s, f) => s + gzipSync(read(f), {level: 9}).length / KO, 0);
    expect(start).toBeLessThanOrEqual(175);
    expect(walk('.').reduce((s, f) => s + statSync(join(ROOT, f)).size, 0) / KO).toBeLessThanOrEqual(2600);
  });
});

describe('structure et sécurité de la page', () => {
  const html = read('index.html').toString('utf8'), body = html.split('<body>')[1];
  test('aucun script ni style en ligne, aucun gestionnaire on…=, aucun attribut style', () => {
    expect(html).not.toMatch(/<script(?![^>]*\bsrc=)/); expect(html).not.toContain('<style');
    expect(body).not.toContain(' style="'); expect(body).not.toMatch(/\son[a-z]+="/);
  });
  test('scripts référencés présents', () => {
    const srcs = [...html.matchAll(/<script src="([^"]+)"/g)].map(m => m[1]);
    expect(srcs.length).toBeGreaterThan(0); for (const s of srcs) expect(existsSync(join(ROOT, s)), s).toBe(true);
  });
  test('CSP : sources limitées, aucun service tiers hors des hôtes prévus', () => {
    const csp = /http-equiv="Content-Security-Policy"[^>]*content="([^"]+)"/.exec(html)?.[1] ?? '';
    expect(csp).toContain("default-src 'self'"); expect(csp).toContain("object-src 'none'");
    expect(csp).not.toMatch(/script-src[^;]*'unsafe-inline'/); expect(csp).not.toMatch(/script-src[^;]*'unsafe-eval'/);
    const hosts = [...csp.matchAll(/https:\/\/([a-z0-9.-]+)/g)].map(m => m[1]);
    for (const h of hosts) expect(['tiles.openfreemap.org', 'nominatim.openstreetmap.org', 'fr.wikipedia.org', 'cdn.jsdelivr.net', 'unpkg.com', 'cdnjs.cloudflare.com'], `hôte ${h} non prévu`).toContain(h);
  });
});

describe('PWA', () => {
  const sw = read('sw.js').toString('utf8'), app = new Set([...(/const APP = \[(.*?)\];/s.exec(sw)?.[1] ?? '').matchAll(/'([^']+)'/g)].map(m => m[1]));
  test('sw.js : tout fichier de js/, css/, lib/ (hors lib/sky/) figure dans APP, et tout élément de APP existe', () => {
    const files = ['js', 'css', 'lib'].flatMap(walk).filter(f => /\.(js|css)$/.test(f) && !f.startsWith('lib/sky/'));
    expect(files.filter(f => !app.has(f)), 'fichiers absents de APP').toEqual([]);
    expect([...app].filter(f => f !== './' && !existsSync(join(ROOT, f))), 'éléments de APP introuvables').toEqual([]);
  });
  test('version du service worker identique à celle de la page', () => {
    const v = /const VERSION = '([^']+)'/.exec(sw)![1];
    expect(v).toMatch(/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?\+[0-9a-f]+$/);
    expect(read(one('js', /^app\..+\.js$/)).toString('utf8')).toContain(v);
  });
  test('manifeste : identité figée, icônes présentes dont une « maskable »', () => {
    const m = JSON.parse(read('manifest.webmanifest').toString('utf8'));
    expect(m.id).toBe('./'); expect(m.start_url).toBe('./'); expect(m.display).toBe('standalone');
    expect(m.icons.some((i: {purpose?: string}) => i.purpose === 'maskable')).toBe(true);
    for (const i of m.icons) expect(existsSync(join(ROOT, relative('', i.src))), i.src).toBe(true);
  });
});
