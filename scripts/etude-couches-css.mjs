// Étude #173 : pour chaque élément du DOM, dans plusieurs états, compare le gagnant de chaque propriété
//  (a) modèle « à plat » = cascade actuelle (importance, spécificité, ordre) et
//  (b) modèle « en couches » (importance, couche — inversée pour !important —, spécificité, ordre).
// Lit la feuille de la version construite avec @layer (CSSOM) ; écrit un JSON de résultats.
// Outil d'étude, pas un test de CI. Usage : npm run build && node scripts/etude-couches-css.mjs <sortie.json>   (CHROME=<chemin> si besoin)
import {chromium} from 'playwright';
import {readFileSync, writeFileSync} from 'node:fs';
import {spawn} from 'node:child_process';

const ROOT = process.cwd();
const PORT = 4311;
const OUT = process.argv[2];
const srv = spawn('node', ['scripts/serve.mjs', 'dist', String(PORT)], {cwd: ROOT, stdio: 'ignore'});
await new Promise(r => setTimeout(r, 1500));
const OSM = readFileSync(`${ROOT}/tests/fixtures/osm.json`, 'utf8');

const browser = await chromium.launch({executablePath: process.env.CHROME || undefined, args: ['--no-sandbox']});

const analyse = () => {
  let LAYERS = []; for (const ss of document.styleSheets) { try { for (const r of ss.cssRules) if (r.constructor.name === 'CSSLayerStatementRule') { LAYERS = [...r.nameList]; break; } } catch (e) {} if (LAYERS.length) break; }
  // spécificité (a, b, c) en entier
  const spec = sel => {
    let a = 0, b = 0, c = 0;
    const walk = s => {
      s = s.replace(/:where\([^)]*\)/g, '');
      s = s.replace(/:(is|not|has|matches)\(([^)]*)\)/g, (_, _n, args) => { let m = [0, 0, 0]; for (const x of args.split(',')) { const r = spec(x); if (r > m[0] * 1e6 + m[1] * 1e3 + m[2]) m = [Math.floor(r / 1e6), Math.floor(r / 1e3) % 1e3, r % 1e3]; } a += m[0]; b += m[1]; c += m[2]; return ''; });
      s = s.replace(/\[[^\]]*\]/g, () => { b++; return ''; });
      s = s.replace(/#[\w-]+/g, () => { a++; return ''; });
      s = s.replace(/\.[\w-]+/g, () => { b++; return ''; });
      s = s.replace(/::[\w-]+/g, () => { c++; return ''; });
      s = s.replace(/:[\w-]+(\([^)]*\))?/g, () => { b++; return ''; });
      s = s.replace(/[A-Za-z][\w-]*/g, () => { c++; return ''; });
    };
    walk(sel);
    return a * 1e6 + b * 1e3 + c;
  };
  const rules = []; let order = 0;
  const visit = (list, layer) => {
    for (const r of list) {
      const t = r.constructor.name;
      if (t === 'CSSLayerBlockRule') visit(r.cssRules, LAYERS.indexOf(r.name));
      else if (t === 'CSSMediaRule') { if (matchMedia(r.conditionText).matches) visit(r.cssRules, layer); }
      else if (t === 'CSSSupportsRule') { if (CSS.supports(r.conditionText)) visit(r.cssRules, layer); }
      else if (t === 'CSSStyleRule') rules.push({r, layer, order: order++});
      else order++;
    }
  };
  for (const ss of document.styleSheets) { try { visit(ss.cssRules, -1); } catch (e) {} }
  const matched = new Set();
  const diverge = [];
  const stat = {elements: 0, props: 0, multi: 0, cross: 0};
  const path = el => { let s = el.tagName.toLowerCase(); if (el.id) s += '#' + el.id; else if (el.className && typeof el.className === 'string') s += '.' + el.className.trim().split(/\s+/).join('.'); return s; };
  const info = x => `${x.r.selectorText} {${x.p}: ${x.r.style.getPropertyValue(x.p)}${x.imp ? ' !important' : ''}} [${LAYERS[x.layer]}]`;
  // pré-calcul des déclarations
  const decls = rules.map(x => {
    const d = []; const st = x.r.style;
    for (let i = 0; i < st.length; i++) { const p = st.item(i); d.push([p, st.getPropertyPriority(p) === 'important']); }
    return {...x, d, sp: x.r.selectorText.split(',').map(s => s.trim())};
  });
  for (const el of document.querySelectorAll('*')) {
    stat.elements++;
    const per = new Map();
    decls.forEach((x, idx) => {
      let m = -1;
      for (const s of x.sp) { try { if (el.matches(s)) m = Math.max(m, spec(s)); } catch (e) {} }
      if (m < 0) return;
      matched.add(idx);
      for (const [p, imp] of x.d) { if (!per.has(p)) per.set(p, []); per.get(p).push({r: x.r, layer: x.layer, order: x.order, sp: m, imp, p}); }
    });
    for (const [p, c] of per) {
      stat.props++;
      if (c.length < 2) continue;
      stat.multi++;
      // à plat : importance, spécificité, ordre
      const flat = [...c].sort((a, b) => (b.imp - a.imp) || (b.sp - a.sp) || (b.order - a.order))[0];
      // en couches : importance, couche (inversée si important), spécificité, ordre
      const lay = [...c].sort((a, b) => (b.imp - a.imp) || ((a.imp ? (a.layer - b.layer) : (b.layer - a.layer))) || (b.sp - a.sp) || (b.order - a.order))[0];
      if (new Set(c.map(x => x.layer)).size > 1) stat.cross++;
      if (flat !== lay) diverge.push({el: path(el), p, flat: info(flat), lay: info(lay), same: flat.r.style.getPropertyValue(p) === lay.r.style.getPropertyValue(p)});
    }
  }
  return {diverge, stat, rules: decls.length, unmatched: decls.map((x, i) => matched.has(i) ? null : x.r.selectorText).filter(Boolean)};
};

const results = {};
const all = {diverge: new Map(), unmatched: null, rules: 0, stat: {}};
const CONFIGS = [
  ['mobile', {width: 412, height: 892}, {isMobile: true, hasTouch: true}],
  ['deux-colonnes', {width: 1100, height: 760}, {}],
];
const STATES = [
  ['defaut', async () => {}],
  ['tous-replis-ouverts', async p => p.evaluate(() => document.querySelectorAll('details').forEach(d => { d.open = true; }))],
  ['mode-illustration', async p => p.evaluate(() => { document.getElementById('app').dataset.mode = 'illustration'; })],
  ['mode-carte-illustration', async p => p.evaluate(() => { document.getElementById('app').dataset.mode = 'map-illustration'; })],
  ['apercu-seul', async p => p.evaluate(() => { document.getElementById('app').classList.add('clean'); })],
  ['modifier', async p => p.evaluate(() => { document.getElementById('app').classList.add('editing'); })],
  ['fenetres-ouvertes', async p => p.evaluate(() => document.querySelectorAll('dialog').forEach(d => d.setAttribute('open', '')))],
  ['tous-hidden-retires', async p => p.evaluate(() => document.querySelectorAll('[hidden]').forEach(e => e.removeAttribute('hidden')))],
];
let unmatchedAll = null;
for (const [vname, vp, extra] of CONFIGS) {
  for (const [sname, setup] of STATES) {
    const ctx = await browser.newContext({viewport: vp, deviceScaleFactor: 1, locale: 'fr-FR', timezoneId: 'Europe/Paris', ...extra});
    const page = await ctx.newPage();
    await page.addInitScript(() => { try { localStorage.setItem('cms-consent', '1'); } catch (e) {} });
    await page.route(u => !u.href.startsWith(`http://127.0.0.1:${PORT}`), r => r.abort());
    await page.goto(`http://127.0.0.1:${PORT}/index.html?test`);
    await page.waitForFunction(() => !!window.__cms?.doc && document.getElementById('poster'), null, {timeout: 20000});
    await page.evaluate(osm => { const c = window.__cms; c.setEngine('file', true); c.importText(osm, 'osm.json'); }, OSM);
    await page.waitForTimeout(800);
    await setup(page);
    // charge aussi la feuille MapLibre (injectée à la demande) : elle est déjà dans le document si la carte est prête
    const res = await page.evaluate(analyse);
    const key = `${vname}/${sname}`;
    results[key] = {elements: res.stat.elements, multi: res.stat.multi, cross: res.stat.cross, divergences: res.diverge.length, rules: res.rules};
    for (const d of res.diverge) all.diverge.set(`${d.el}|${d.p}|${d.flat}|${d.lay}`, {...d, states: [...(all.diverge.get(`${d.el}|${d.p}|${d.flat}|${d.lay}`)?.states || []), key]});
    unmatchedAll = unmatchedAll ? unmatchedAll.filter(s => res.unmatched.includes(s)) : res.unmatched;
    all.rules = res.rules;
    await ctx.close();
  }
}
await browser.close(); srv.kill();
writeFileSync(OUT, JSON.stringify({results, divergences: [...all.diverge.values()], rules: all.rules, unmatchedInAnyState: unmatchedAll}, null, 1));
console.log(JSON.stringify(results, null, 0).slice(0, 3000));
console.log('divergences uniques :', all.diverge.size, '· règles :', all.rules, '· jamais appariées :', unmatchedAll.length);
