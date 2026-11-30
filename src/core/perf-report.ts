/* City Map Studio — Rapport des essais de performance (#135) : fonctions pures (sans DOM, testées sous Node).
 * Un essai est joué plusieurs fois (PASSES) : le rapport donne la médiane (jugée au budget) et le pire cas. Le texte est du Markdown
 * prêt à coller dans une issue ; l'historique local garde les derniers rapports (HISTORY_MAX) pour comparer deux relevés. */

/** Passages par essai : la médiane écarte un passage isolé, le pire cas garde la trace du plus lent */
export const PASSES = 3;
/** Rapports gardés dans l'historique local ; au-delà, le plus ancien est retiré */
export const HISTORY_MAX = 5;
/** Taille maximale de l'historique sérialisé (caractères) : au-delà, les plus anciens rapports sont retirés */
export const HISTORY_MAX_CHARS = 30000;
/** Clé de stockage de l'historique (par appareil) */
export const HISTORY_KEY = 'cms:perf:reports';

/** Résultat d'un essai : un temps par passage, ou une raison de ne pas l'avoir joué */
export interface TrialRow {
  k: string; label: string;
  /** Budget en ms (null : sans budget) et sa phrase (« ≤ 2,5 s ») */
  budgetMs: number | null; budget: string;
  /** Une valeur par passage (ms) ; vide si l'essai n'a pas été joué */
  passes: number[];
  /** Détail libre : première vignette, cartes créées / réutilisées… */
  info?: string;
  /** Essai non joué : raison (ni ✓ ni ✗) */
  skipped?: string;
}
/** En-tête d'un rapport : version, appareil, écran, moteur */
export interface ReportHead { version: string; device: string; screen: string; engine: string; at: string }
export interface Report { head: ReportHead; rows: TrialRow[]; cancelled?: boolean; seconds: number }

export const median = (a: number[]): number => {
  const s = [...a].sort((x, y) => x - y), m = s.length >> 1;
  return s.length ? (s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2)) : 0;
};
export const worst = (a: number[]): number => (a.length ? Math.max(...a) : 0);
/** Temps lisible : « 840 ms », « 2,4 s » */
export const fmtMs = (ms: number): string => ms >= 1000 ? `${(ms / 1000).toLocaleString('fr-FR', {maximumFractionDigits: 1})} s` : `${Math.round(ms)} ms`;

export type Verdict = 'ok' | 'ko' | 'skip' | 'info';
/** ✓ si la médiane tient au budget, ✗ sinon ; « skip » : essai non joué ; « info » : joué, sans budget */
export function verdict(r: TrialRow): Verdict {
  if (r.skipped || !r.passes.length) return 'skip';
  if (r.budgetMs === null) return 'info';
  return median(r.passes) <= r.budgetMs ? 'ok' : 'ko';
}
const MARK: Record<Verdict, string> = {ok: '✓', ko: '✗', skip: '–', info: '·'};
export const markOf = (r: TrialRow): string => MARK[verdict(r)];

/** Texte d'un résultat : « médiane 1,2 s · pire 1,9 s (3 passages) » */
export function resultText(r: TrialRow): string {
  if (r.skipped || !r.passes.length) return r.skipped || 'non joué';
  return `médiane ${fmtMs(median(r.passes))} · pire ${fmtMs(worst(r.passes))} (${r.passes.length} passage${r.passes.length > 1 ? 's' : ''})`;
}
/** Verdict global d'un rapport : nombre d'essais ✓ et ✗ */
export function tally(rows: TrialRow[]): {ok: number; ko: number; skip: number} {
  const t = {ok: 0, ko: 0, skip: 0};
  for (const r of rows) { const v = verdict(r); if (v === 'ok') t.ok++; else if (v === 'ko') t.ko++; else if (v === 'skip') t.skip++; }
  return t;
}

/** Rapport en Markdown : en-tête (version, appareil, écran), tableau mesure / résultat / budget / ✓✗ */
export function reportMarkdown(rep: Report): string {
  const h = rep.head, t = tally(rep.rows), esc = (s: string) => s.replace(/\|/g, '\\|');
  const lines = [
    `### Essais de performance — City Map Studio ${h.version}`,
    '',
    `- Date : ${h.at}`,
    `- Appareil : ${h.device}`,
    `- Écran : ${h.screen}`,
    `- Moteur : ${h.engine}`,
    `- Durée : ${rep.seconds} s${rep.cancelled ? ' (annulé : essais partiels)' : ''} · ${t.ok} ✓ · ${t.ko} ✗${t.skip ? ` · ${t.skip} non joué${t.skip > 1 ? 's' : ''}` : ''}`,
    '',
    '| Mesure | Résultat | Budget | |',
    '|---|---|---|---|',
    ...rep.rows.map(r => `| ${esc(r.label)} | ${esc(resultText(r))}${r.info ? ' · ' + esc(r.info) : ''} | ${esc(r.budget)} | ${markOf(r)} |`),
    '',
    `Médiane de ${PASSES} passages jugée au budget ; temps mesurés sur affiches de démonstration (l'affiche de l'utilisateur n'est pas touchée).`,
  ];
  return lines.join('\n');
}

// ---------- Historique local ----------
export interface HistoryEntry { id: string; text: string; at: string; version: string; ok: number; ko: number; rows: {k: string; label: string; median: number | null; worst: number | null; v: Verdict}[] }
/** Entrée d'historique d'un rapport (texte Markdown complet et résumé par essai pour la comparaison) */
export function historyEntry(rep: Report, id: string): HistoryEntry {
  const t = tally(rep.rows);
  return {id, text: reportMarkdown(rep), at: rep.head.at, version: rep.head.version, ok: t.ok, ko: t.ko,
    rows: rep.rows.map(r => ({k: r.k, label: r.label, median: r.passes.length ? median(r.passes) : null, worst: r.passes.length ? worst(r.passes) : null, v: verdict(r)}))};
}
/** Ajoute un rapport en tête de l'historique ; borné en nombre (HISTORY_MAX) et en taille (HISTORY_MAX_CHARS) */
export function pushHistory(list: HistoryEntry[], e: HistoryEntry): HistoryEntry[] {
  const out = [e, ...list.filter(x => x.id !== e.id)].slice(0, HISTORY_MAX);
  while (out.length > 1 && JSON.stringify(out).length > HISTORY_MAX_CHARS) out.pop();
  return out;
}
/** Relit l'historique sérialisé : tout ce qui n'a pas la forme attendue est écarté (jamais d'erreur) */
export function parseHistory(raw: string | null): HistoryEntry[] {
  try {
    const a = JSON.parse(raw || '[]');
    return Array.isArray(a) ? a.filter(x => x && typeof x.id === 'string' && typeof x.text === 'string' && Array.isArray(x.rows)).slice(0, HISTORY_MAX) : [];
  } catch { return []; }
}
/** Écart entre deux rapports (le plus récent d'abord) : une ligne par essai présent dans les deux, « +120 ms » ou « −0,3 s » */
export function compareEntries(a: HistoryEntry, b: HistoryEntry): {label: string; delta: string; better: boolean | null}[] {
  const by = new Map(b.rows.map(r => [r.k, r]));
  const out: {label: string; delta: string; better: boolean | null}[] = [];
  for (const r of a.rows) {
    const o = by.get(r.k); if (!o || r.median === null || o.median === null) continue;
    const d = r.median - o.median, sign = d > 0 ? '+' : d < 0 ? '−' : '±';
    out.push({label: r.label, delta: `${sign}${fmtMs(Math.abs(d))}`, better: d === 0 ? null : d < 0});
  }
  return out;
}

// ---------- Appareil et écran (en-tête des rapports) ----------
/** Appareil lisible d'après l'agent utilisateur : « Android 14 · SM-S911B · Chrome 140 » (repli : l'agent tel quel, tronqué) */
export function deviceLabel(ua: string): string {
  const par = /\(([^)]*)\)/.exec(ua)?.[1] ?? '', parts = par.split(';').map(s => s.trim()).filter(s => s && !/^(Linux|U|wv|X11|Mobile)$/i.test(s));
  const br = /(Edg|Firefox|Chrome|Version)\/([\d.]+)/.exec(ua), name = br ? ({Edg: 'Edge', Version: 'Safari'} as Record<string, string>)[br[1]] ?? br[1] : '';
  const out = [...parts.slice(0, 2), br ? `${name} ${br[2].split('.')[0]}` : ''].filter(Boolean).join(' · ');
  return out || ua.slice(0, 80) || 'appareil inconnu';
}
/** Écran : « 412 × 892, densité 3,5 · fenêtre 412 × 780 » */
export const screenLabel = (w: number, h: number, dpr: number, iw: number, ih: number): string =>
  `${w} × ${h}, densité ${dpr.toLocaleString('fr-FR')} · fenêtre ${iw} × ${ih}`;
