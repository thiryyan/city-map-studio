// Tendance de performance en CI (#150) : comparaison à la référence, alerte au-delà de +30 %, informative (scripts/perf-trend.mjs).
import {execFileSync} from 'node:child_process';
import {mkdtempSync, readFileSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {describe, expect, test} from 'vitest';
// @ts-expect-error script Node sans types
import {MIN_DELTA_MS, THRESHOLD, compare, summary} from '../../scripts/perf-trend.mjs';

const rep = (rows: [string, number | null][], version = '2.3.0-alpha.2') => ({version, at: '2026-12-01', rows: rows.map(([k, median]) => ({k, label: k.toUpperCase(), median}))});
const status = (cur: [string, number | null][], base: [string, number | null][]) => (compare(rep(cur), rep(base)) as {status: string}[]).map(r => r.status);

describe('compare', () => {
  test('seuil : +30 %', () => expect(THRESHOLD).toBe(0.3));
  test('au-delà de +30 % : alerte ; à +30 % pile ou en dessous : stable', () => {
    expect(status([['a', 1301]], [['a', 1000]])).toEqual(['alerte']);
    expect(status([['a', 1300]], [['a', 1000]])).toEqual(['stable']);
    expect(status([['a', 1100]], [['a', 1000]])).toEqual(['stable']);
  });
  test('amélioration de plus de 30 % : « mieux », jamais une alerte', () => expect(status([['a', 600]], [['a', 1000]])).toEqual(['mieux']));
  test(`bruit : sous ${MIN_DELTA_MS} ms d'écart, pas d'alerte même au-delà de +30 %`, () => {
    expect(status([['a', 40]], [['a', 20]])).toEqual(['stable']);          // +100 % mais 20 ms
    expect(status([['a', 71]], [['a', 20]])).toEqual(['alerte']);          // +255 % et 51 ms
  });
  test('mesure absente de la référence : nouveau ; essai non joué : non joué ; référence absente : tout nouveau', () => {
    expect(status([['a', 100], ['b', 5000]], [['a', 100]])).toEqual(['stable', 'nouveau']);
    expect(status([['a', null]], [['a', 100]])).toEqual(['non joué']);
    expect((compare(rep([['a', 100]]), null) as {status: string}[])[0].status).toBe('nouveau');
  });
  test('référence nulle : jamais de division par zéro', () => expect(status([['a', 100]], [['a', 0]])).toEqual(['nouveau']));
});

describe('résumé et script', () => {
  test('résumé : alertes comptées, tableau, mention de la machine de CI', () => {
    const cur = rep([['a', 2000], ['b', 100]]), bas = rep([['a', 1000], ['b', 100]]), md = summary(compare(cur, bas), cur, bas) as string;
    expect(md).toContain('**1 alerte**'); expect(md).toContain('| A | 2,0 s | 1,0 s | +100 % | ⚠ |'); expect(md).toContain('| B | 100 ms | 100 ms | ±0 % | · |');
    expect(md).toContain('machine de CI');
  });
  test('sans référence : relevé publié sans comparaison', () => expect(summary(compare(rep([['a', 1]]), null), rep([['a', 1]]), null)).toContain('Aucune référence versionnée'));
  test('le script ne fait jamais échouer la CI, même avec une alerte, émet l\'annotation et écrit tendance.md ; --adopt copie la référence', () => {
    const d = mkdtempSync(path.join(tmpdir(), 'tendance-')), r = path.join(d, 'essais.json'), b = path.join(d, 'base.json');
    writeFileSync(r, JSON.stringify(rep([['a', 5000]]))); writeFileSync(b, JSON.stringify(rep([['a', 1000]])));
    const out = execFileSync('node', ['scripts/perf-trend.mjs', r, b], {encoding: 'utf8'});          // code de sortie 0 : sinon execFileSync lève
    expect(out).toContain('::warning title=Tendance de performance::A'); expect(readFileSync(path.join(d, 'tendance.md'), 'utf8')).toContain('**1 alerte**');
    execFileSync('node', ['scripts/perf-trend.mjs', '--adopt', r, b]); expect(JSON.parse(readFileSync(b, 'utf8')).rows[0].median).toBe(5000);
    expect(execFileSync('node', ['scripts/perf-trend.mjs', path.join(d, 'absent.json'), b], {encoding: 'utf8'})).toContain('tendance ignorée');
  });
});
