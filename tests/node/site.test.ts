// Site construit (dist/ : npm run build) : budgets de poids (#103), structure et CSP (#31), liste du service worker (#65), manifeste.
import {existsSync, readdirSync, readFileSync, statSync} from 'node:fs';
import {join, relative} from 'node:path';
import {gzipSync} from 'node:zlib';
import {describe, expect, test} from 'vitest';

const ROOT = process.env.CMS_ROOT || 'dist', KO = 1024;
const read = (f: string) => readFileSync(join(ROOT, f));
const walk = (d: string): string[] => readdirSync(join(ROOT, d), {withFileTypes: true}).flatMap(e => e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]);
/** Scripts du démarrage : le script d'entrée et, de proche en proche, les morceaux qu'il importe statiquement (import() dynamiques exclus : chargés à la demande, #139) */
const startupJs = (): string[] => {
  const seen = new Set<string>(), todo = [one('js', /^app\..+\.js$/)];
  for (let f = todo.pop(); f; f = todo.pop()) {
    if (seen.has(f)) continue; seen.add(f);
    for (const m of read(f).toString('utf8').matchAll(/(?:\bfrom|\bimport)\s*"\.\/(chunk\.[^"]+\.js)"/g)) todo.push(join('js', m[1]));
  }
  return [...seen];
};
const lazyJs = () => readdirSync(join(ROOT, 'js')).map(n => join('js', n)).filter(f => /^js\/chunk\./.test(f) && !startupJs().includes(f));
const one = (dir: string, re: RegExp) => { const f = readdirSync(join(ROOT, dir)).filter(n => re.test(n)); expect(f, `${dir}/${re} : un seul fichier`).toHaveLength(1); return join(dir, f[0]); };

test('site construit présent', () => expect(existsSync(join(ROOT, 'index.html')), `site construit introuvable dans ${ROOT} : npm run build`).toBe(true));

describe('budgets de poids (28/11/2026 ; #139, décision Q2 du 30/11/2026 : budgets conservés, 185 Ko compressés au démarrage et 520 Ko bruts au total, la section Illustration étant chargée à la demande ; relever un budget se justifie dans la pull request ; lot 2 de l’Horizon 2, #126, décision du propriétaire du 29/11/2026 : le budget porte sur le démarrage et le total page + script + feuille, non sur le script seul, car le balisage est passé de index.html au script ; mesuré : 158,8 Ko compressés au démarrage, 453,2 Ko bruts au total, contre 147,4 et 435,6 avant le lot)', () => {
  // [fichier, brut max, compressé max] (Ko)
  const files: [() => string, number, number][] = [
    [() => one('css', /^app\..+\.css$/), 54, 12],   // 53 → 54 bruts (#207 : espacement uniforme des titres des Préférences ; 53,07 Ko mesurés) ; 52 → 53 bruts (« Mes ajouts » cumulé avec #193 : 52,3 Ko mesurés) ; 50 → 52 bruts, 11 → 12 compressés (#193, Mes affiches : affiche ouverte, actions, corbeille, import avec choix ; 51,0 Ko mesurés, aucune règle morte à retirer) ; 49 → 50 bruts (thèmes de l'interface, Préférences : 3 jeux de variables, 49,2 Ko mesurés) ; 46 → 49 bruts, 10 → 11 compressés (#169, lot 3 de l'Horizon 5 : fenêtre Lumière, palier CSS de repli, Présentoir ; 48 Ko mesurés ; la feuille reste unique, la CSP interdisant les styles en ligne) ; 41 → 46 bruts, 9 → 10 compressés (#166, lot 1 de l'Horizon 5 : badges, palette de commandes, barre d'écriture et guides ; la CSP interdit les styles en ligne et la feuille reste unique ; le démarrage reste sous 250 Ko compressés, D5) ; 42 → 41 (#132) : feuille découpée par composant, règles mortes retirées (40,7 Ko mesurés) ; l'historique : 40 → 42 par #135 (groupes repliés, cartes de la procédure, rapport des essais ; confirmé le 30/11/2026, #139)
    [() => 'index.html', 20, 6],   // coquille seulement : le balisage est dans les composants
    [() => 'sw.js', 7, 3],   // 6 → 7 (#206 : la liste des fichiers précachés grandit avec les morceaux chargés à la demande ; 6,1 Ko mesurés)
     [() => 'lib/maplibre-gl.js', 790, 210],
  ];
  test.each(files)('%#', (path, rawMax, gzMax) => {
    const f = path(), b = read(f), raw = b.length / KO, gz = gzipSync(b, {level: 9}).length / KO;
    expect(raw, `${f} : ${raw.toFixed(0)} Ko brut`).toBeLessThanOrEqual(rawMax);
    expect(gz, `${f} : ${gz.toFixed(0)} Ko compressé`).toBeLessThanOrEqual(gzMax);
  });
  test('démarrage (page, script, feuille de style compressés) ≤ 267 Ko ; page + script + feuille ≤ 722 Ko bruts ; site entier ≤ 4 140 Ko', () => {
    const start = [...startupJs(), one('css', /^app\..+\.css$/), 'index.html'];
    expect(start.reduce((s, f) => s + gzipSync(read(f), {level: 9}).length / KO, 0), 'démarrage compressé (Ko)').toBeLessThanOrEqual(267);   // 266 → 267 (#206 : hôte de la section « Données de l'appareil ») ; 263 → 266 (#205 : choix du mode, recherche hors ligne et état de disponibilité ; 264,0 Ko mesurés) ; 260 → 263 (#203 : cartes hors ligne ; l'hôte de la section des Préférences, la source des tuiles de la carte GPU, la lecture des points GeoJSON et les liens vers le morceau à la demande : 262,2 Ko mesurés contre 260,0 avant ; l'enregistrement, le téléchargement des tuiles, le format PMTiles, la bibliothèque et son panneau forment des morceaux chargés à la demande) ; 250 → 260 (#197 : typographie par texte, cadre de la carte, loupe déplaçable ; 255,4 Ko mesurés contre 249,7 avant ; le panneau de typographie est déjà chargé à la demande) ; 200 → 250 (#166, décision D5 de l'Horizon 5 : palette, onde, lumière, Présentoir et vidéo chargés à la demande, le démarrage ne gagne que le registre, les badges, la loupe et la mention de partage ; 187,8 Ko mesurés à la 2.3.0) ; 185 → 200 (#153, valeur relevée par le propriétaire, lot 3 : Histoires ; 184,99 Ko mesurés) ; 175 → 185 (#135) : scénario d'essais, rapport, procédure guidée et parcours complet (≈ +6 Ko compressés) ; confirmé par le propriétaire le 30/11/2026 (#139, Q2)
    expect(start.reduce((s, f) => s + read(f).length / KO, 0), 'page + script + feuille bruts (Ko)').toBeLessThanOrEqual(722);   // 718 → 722 (#206 : 718,5 Ko mesurés) ; 713 → 718 (#205 : mesure à reporter ci-dessous) ; 710 → 713 (#203 : 711,6 Ko mesurés contre 708,7 avant) ; 700 → 710 (#197 : 701,7 Ko mesurés) ; 600 → 700 (#166, D5) ; 520 → 600 (#153, valeur relevée par le propriétaire) ; lot 3 (#127) : Variantes, Express, Séries ; relevé à 460 au lot 2 (décision du 29/11), 520 confirmé le 30/11/2026 (#139, Q2)
    expect(walk('.').reduce((s, f) => s + statSync(join(ROOT, f)).size, 0) / KO).toBeLessThanOrEqual(4140);   // 4 110 → 4 140 (#206 : sauvegarde, restauration et gestion des données de l'appareil, chargées à la demande) ; 4 090 → 4 110 (#205 : index des noms de lieux et état de disponibilité, chargés à la demande) ; 4 050 → 4 090 (#203 : cartes hors ligne ; 4 082 Ko mesurés contre 4 044 avant, soit +39 Ko : l'enregistrement des cartes, le format PMTiles, le téléchargement des tuiles, la bibliothèque et son panneau sont des morceaux chargés à la demande, hors du démarrage) ; 3 050 → 4 050 (#197 : 26 familles de polices de plus, sous-ensemble latin seul, 37 fichiers woff2 ; 4 002 Ko mesurés, soit +985 Ko : elles ne se téléchargent qu'à l'usage, aucune n'est dans le démarrage) ; 3 000 → 3 050 (#193, Mes affiches et fichier d'affiche : corbeille, import avec choix ; 3 018 Ko mesurés, soit +20 Ko pour 15 Ko de sources) ; 2 680 → 3 000 (#166, D5 : morceaux à la demande des trois lots de l'Horizon 5 ; 2 676 Ko mesurés à la 2.3.0) ; 2 650 → 2 680 (#142) : « Décrire en mots » chargé à la demande (règles, prompt, lecture, panneau : un morceau de 22 Ko bruts, 9 Ko compressés) ; le démarrage ne gagne que l'hôte de la section. 2 600 → 2 650 (#141) : code QR chargé à la demande (encodeur, dessin, section) et copie de l'encodeur dans le Worker d'export (≈ +25 Ko) ; le démarrage ne bouge pas
  });
  test('palette de commandes chargée à la demande (#166, D4) : hors du démarrage, un morceau de 6 Ko compressés au plus', () => {
    const MARK = 'Commandes récentes', start = startupJs().map(f => read(f).toString('utf8')).join('\n');
    expect(start, 'démarrage').not.toContain(MARK);
    const chunk = lazyJs().filter(f => read(f).toString('utf8').includes(MARK));
    expect(chunk, 'morceau de la palette').toHaveLength(1);
    const gz = gzipSync(read(chunk[0]), {level: 9}).length / KO;
    expect(gz, `${chunk[0]} : ${gz.toFixed(1)} Ko compressés`).toBeLessThanOrEqual(6);
  });
  test('barre d’écriture chargée à la demande (#166, D4) : hors du démarrage', () => {
    const MARK = 'cmsWriter';
    expect(startupJs().map(f => read(f).toString('utf8')).join('\n'), 'démarrage').not.toContain(MARK);
    expect(lazyJs().filter(f => read(f).toString('utf8').includes(MARK)), 'morceau de la barre d’écriture').toHaveLength(1);
  });
  test('section Illustration chargée à la demande (#139) : hors du démarrage, présente dans un morceau séparé', () => {
    const text = (fs: string[]) => fs.map(f => read(f).toString('utf8')).join('\n'), MARK = 'Moment de la journée';
    expect(text(startupJs()), 'démarrage').not.toContain(MARK);
    expect(text(lazyJs()), 'morceau à la demande').toContain(MARK);
  });
});

describe('structure et sécurité de la page', () => {
  const html = read('index.html').toString('utf8'), body = html.split('<body>')[1];
  test('aucun script ni style en ligne, aucun gestionnaire on…=, aucun attribut style', () => {
    expect(html).not.toMatch(/<script(?![^>]*\bsrc=)/); expect(html).not.toContain('<style');
    expect(body).not.toContain(' style="'); expect(body).not.toMatch(/\son[a-z]+="/);
  });
  test('scripts référencés présents', () => {
    const srcs = [...html.matchAll(/<script type="module" src="([^"]+)"/g)].map(m => m[1]);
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
    expect(startupJs().map(f => read(f).toString('utf8')).join('\n')).toContain(v);   // script d'entrée ou morceau statique du démarrage (esbuild peut y déplacer le module de la version, #166)
  });
  test('manifeste : identité figée, icônes présentes dont une « maskable »', () => {
    const m = JSON.parse(read('manifest.webmanifest').toString('utf8'));
    expect(m.id).toBe('./'); expect(m.start_url).toBe('./'); expect(m.display).toBe('standalone');
    expect(m.icons.some((i: {purpose?: string}) => i.purpose === 'maskable')).toBe(true);
    for (const i of m.icons) expect(existsSync(join(ROOT, relative('', i.src))), i.src).toBe(true);
  });
});
