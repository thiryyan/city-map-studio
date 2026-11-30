// Rapport des essais de performance (#135) : médiane, pire cas, verdict au budget, Markdown, historique borné, comparaison, appareil.
import {describe, expect, test} from 'vitest';
import {compareEntries, deviceLabel, fmtMs, HISTORY_MAX, historyEntry, markOf, median, parseHistory, pushHistory, reportMarkdown, resultText, tally, verdict, worst, type Report, type TrialRow} from '../../src/core/perf-report.js';

const row = (k: string, passes: number[], budgetMs: number | null = 2500, extra: Partial<TrialRow> = {}): TrialRow => ({k, label: k, budgetMs, budget: budgetMs === null ? 'sans budget' : `≤ ${budgetMs} ms`, passes, ...extra});
const report = (rows: TrialRow[], at = '30/11/2026 10:00'): Report => ({head: {version: '2.1.0 (abc)', device: 'Android 14 · SM-S911B · Chrome 140', screen: '412 × 892, densité 3,5 · fenêtre 412 × 780', engine: 'Fichier (hors ligne)', at}, rows, seconds: 48});

describe('médiane et pire cas', () => {
  test('médiane de 3 passages = la valeur du milieu ; de 2 = moyenne arrondie ; vide = 0', () => {
    expect(median([2400, 900, 1800])).toBe(1800); expect(median([1000, 2001])).toBe(1501); expect(median([])).toBe(0);
  });
  test('un passage isolé et lent ne fait pas échouer l\'essai, mais reste dans le pire cas', () => {
    const r = row('variantes-grille', [900, 3900, 1000]);
    expect(verdict(r)).toBe('ok'); expect(worst(r.passes)).toBe(3900); expect(resultText(r)).toBe('médiane 1 s · pire 3,9 s (3 passages)');
  });
  test('la médiane au-dessus du budget donne ✗, à égalité ✓', () => {
    expect(markOf(row('a', [3000, 2600, 2900]))).toBe('✗'); expect(markOf(row('a', [2500, 2500, 100]))).toBe('✓');
  });
  test('essai non joué : ni ✓ ni ✗ ; sans budget : joué, sans verdict', () => {
    expect(verdict(row('a', [], 100, {skipped: 'annulé'}))).toBe('skip'); expect(resultText(row('a', [], 100, {skipped: 'annulé'}))).toBe('annulé');
    expect(verdict(row('a', [10, 20, 30], null))).toBe('info');
    expect(tally([row('a', [1], 5), row('b', [9], 5), row('c', [], 5, {skipped: 'x'}), row('d', [1], null)])).toEqual({ok: 1, ko: 1, skip: 1});
  });
  test('temps lisibles', () => { expect(fmtMs(840)).toBe('840 ms'); expect(fmtMs(2450)).toBe('2,5 s'); });
});

describe('rapport Markdown', () => {
  const rep = report([row('variantes-grille', [1200, 1500, 1300], 2500, {info: '3 carte(s) créée(s)'}), row('export-a4', [7000, 6500, 8000], 6000), row('geste', [], 20, {skipped: 'la carte n\'a pas suivi'})]);
  const md = reportMarkdown(rep);
  test('en-tête : version, appareil, écran, moteur, durée et décompte', () => {
    expect(md).toContain('### Essais de performance — City Map Studio 2.1.0 (abc)');
    expect(md).toContain('- Appareil : Android 14 · SM-S911B · Chrome 140'); expect(md).toContain('- Écran : 412 × 892, densité 3,5');
    expect(md).toContain('- Durée : 48 s · 1 ✓ · 1 ✗ · 1 non joué');
  });
  test('tableau mesure / résultat / budget / ✓✗, lisible une fois collé dans une issue', () => {
    expect(md).toContain('| Mesure | Résultat | Budget | |');
    expect(md).toContain('| variantes-grille | médiane 1,3 s · pire 1,5 s (3 passages) · 3 carte(s) créée(s) | ≤ 2500 ms | ✓ |');
    expect(md).toContain('| export-a4 | médiane 7 s · pire 8 s (3 passages) | ≤ 6000 ms | ✗ |');
    expect(md).toContain('| geste | la carte n\'a pas suivi | ≤ 20 ms | – |');
  });
  test('une barre verticale dans un libellé ne casse pas le tableau ; un rapport annulé le dit', () => {
    expect(reportMarkdown({...report([row('a|b', [1])]), cancelled: true})).toContain('| a\\|b |'); expect(reportMarkdown({...report([]), cancelled: true})).toContain('annulé : essais partiels');
  });
});

describe('historique local', () => {
  const e = (id: string, ms: number) => historyEntry(report([row('variantes-grille', [ms, ms, ms])], `jour ${id}`), id);
  test('les derniers rapports seulement, le plus récent en tête', () => {
    let l = [] as ReturnType<typeof pushHistory>;
    for (let i = 1; i <= HISTORY_MAX + 3; i++) l = pushHistory(l, e(String(i), 1000 + i));
    expect(l).toHaveLength(HISTORY_MAX); expect(l[0].id).toBe(String(HISTORY_MAX + 3)); expect(l.at(-1)!.id).toBe('4');
  });
  test('un rapport rejoué sous le même identifiant remplace l\'ancien', () => { expect(pushHistory(pushHistory([], e('1', 1)), e('1', 2))).toHaveLength(1); });
  test('taille bornée : des rapports énormes poussent les plus anciens dehors, jamais le plus récent', () => {
    const big = (id: string) => ({...e(id, 1), text: 'x'.repeat(14000)});
    const l = pushHistory(pushHistory(pushHistory([], big('1')), big('2')), big('3'));
    expect(l.map(x => x.id)).toEqual(['3', '2']);
  });
  test('relecture : tout ce qui n\'a pas la forme attendue est écarté, sans erreur', () => {
    expect(parseHistory(null)).toEqual([]); expect(parseHistory('{pas du json')).toEqual([]); expect(parseHistory('{"a":1}')).toEqual([]);
    expect(parseHistory(JSON.stringify([e('1', 1), {id: 2}, null, 'x']))).toHaveLength(1);
  });
  test('comparaison de deux rapports : écart des médianes, mieux ou moins bien', () => {
    expect(compareEntries(e('2', 1800), e('1', 2000))).toEqual([{label: 'variantes-grille', delta: '−200 ms', better: true}]);
    expect(compareEntries(e('2', 3000), e('1', 2000))).toEqual([{label: 'variantes-grille', delta: '+1 s', better: false}]);
    expect(compareEntries(e('2', 2000), e('1', 2000))[0].better).toBeNull();
  });
});

describe('appareil', () => {
  test('agent utilisateur d\'un téléphone Android : modèle et navigateur, sans le bruit', () => {
    expect(deviceLabel('Mozilla/5.0 (Linux; Android 14; SM-S911B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36')).toBe('Android 14 · SM-S911B · Chrome 140');
  });
  test('agent inconnu : repli tronqué', () => { expect(deviceLabel('')).toBe('appareil inconnu'); });
});
