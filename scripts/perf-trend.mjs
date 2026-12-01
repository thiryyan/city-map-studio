// City Map Studio — Tendance de performance en CI (#150). Compare les médianes du scénario « Lancer les essais » joué en CI
// (parcours 15 → perf-report/essais-ci.json) à une référence versionnée (tests/perf/baseline.json). INFORMATIF : n'échoue jamais ;
// signale (annotation GitHub et résumé du job) toute mesure dont la médiane dépasse la référence de plus de 30 %.
// Les temps de la machine de CI ne sont pas ceux de l'Appareil S2x : seule la tendance compte, jamais les budgets (docs/strategie-tests-ivv.md, § 10.1).
// Usage : node scripts/perf-trend.mjs [rapport.json] [baseline.json]       compare et écrit perf-report/tendance.md
//         node scripts/perf-trend.mjs --adopt [rapport.json] [baseline.json]   adopte le rapport comme nouvelle référence
import {copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync, appendFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

/** Seuil d'alerte : +30 % sur la médiane ; en dessous de MIN_DELTA_MS d'écart, le bruit de la machine l'emporte : pas d'alerte */
export const THRESHOLD = 0.3, MIN_DELTA_MS = 50;
const fmt = ms => ms >= 1000 ? `${(ms / 1000).toFixed(1).replace('.', ',')} s` : `${Math.round(ms)} ms`;

/** Compare deux rapports ({version, rows: [{k, label, median}]}) : une ligne par mesure du rapport courant */
export function compare(current, baseline, threshold = THRESHOLD, minDelta = MIN_DELTA_MS) {
  const by = new Map((baseline?.rows || []).map(r => [r.k, r]));
  return (current?.rows || []).map(r => {
    const b = by.get(r.k);
    if (r.median == null) return {k: r.k, label: r.label, median: null, base: b?.median ?? null, status: 'non joué', pct: null, delta: null};
    if (!b || b.median == null || b.median <= 0) return {k: r.k, label: r.label, median: r.median, base: null, status: 'nouveau', pct: null, delta: null};
    const delta = r.median - b.median, pct = delta / b.median;
    return {k: r.k, label: r.label, median: r.median, base: b.median, delta, pct, status: pct > threshold && delta >= minDelta ? 'alerte' : pct < -threshold && -delta >= minDelta ? 'mieux' : 'stable'};
  });
}

/** Résumé Markdown (résumé du job GitHub, artefact) */
export function summary(rows, current, baseline) {
  const alerts = rows.filter(r => r.status === 'alerte');
  const L = [`### Tendance de performance (informative) — City Map Studio ${current?.version ?? ''}`, '',
    baseline ? `Référence : ${baseline.version ?? '?'} (${baseline.at ?? '?'}) · alerte au-delà de +${Math.round(THRESHOLD * 100)} % (et ${MIN_DELTA_MS} ms) · ${alerts.length ? `**${alerts.length} alerte${alerts.length > 1 ? 's' : ''}**` : 'aucune alerte'}`
      : 'Aucune référence versionnée (`tests/perf/baseline.json`) : relevé publié sans comparaison.', '',
    '| Mesure | Médiane | Référence | Écart | |', '|---|---|---|---|---|',
    ...rows.map(r => `| ${r.label} | ${r.median == null ? '–' : fmt(r.median)} | ${r.base == null ? '–' : fmt(r.base)} | ${r.pct == null ? '–' : `${r.pct > 0 ? '+' : r.pct < 0 ? '−' : '±'}${Math.abs(Math.round(r.pct * 100))} %`} | ${({alerte: '⚠', mieux: '↓', stable: '·', nouveau: 'nouveau', 'non joué': '–'})[r.status]} |`),
    '', 'Temps de la machine de CI, sur affiches de démonstration : ils ne sont pas ceux de l\'Appareil S2x (les budgets se jugent à la porte). Seule la tendance compte.'];
  return L.join('\n');
}

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), adopt = args[0] === '--adopt', [rep = 'perf-report/essais-ci.json', base = 'tests/perf/baseline.json'] = args.filter(a => !a.startsWith('--')).map(a => path.resolve(ROOT, a));
  if (!existsSync(rep)) { console.log(`Aucun rapport (${path.relative(ROOT, rep)}) : tendance ignorée.`); process.exit(0); }
  if (adopt) { mkdirSync(path.dirname(base), {recursive: true}); copyFileSync(rep, base); console.log(`✓ référence adoptée : ${path.relative(ROOT, base)}`); process.exit(0); }
  const cur = JSON.parse(readFileSync(rep, 'utf8')), bas = existsSync(base) ? JSON.parse(readFileSync(base, 'utf8')) : null, rows = compare(cur, bas), md = summary(rows, cur, bas);
  writeFileSync(path.join(path.dirname(rep), 'tendance.md'), md + '\n');
  console.log(md);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + '\n');
  for (const r of rows.filter(x => x.status === 'alerte')) console.log(`::warning title=Tendance de performance::${r.label} : médiane ${fmt(r.median)} contre ${fmt(r.base)} en référence (+${Math.round(r.pct * 100)} %)`);
  process.exit(0);   // informatif : jamais bloquant
}
