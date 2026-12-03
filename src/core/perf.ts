/* City Map Studio — Mesures de performance (#97, lot 3 : #101).
 * Temps relevés sur l'appareil, gardés en mémoire seulement (rien n'est enregistré ni envoyé) et affichés dans
 * Lieu › Avancé › « Mesures de performance ». Budgets fixés le 27/11/2026 (réglage visible porté à 400 ms le 28/11/2026) ; un seul appareil de référence,
 * l'« Appareil S2x » (téléphone 412 × 892, densité 3,5 ; décision du 28/11/2026). */
import {emit} from './events.js';

export interface PerfMeasure { k: string; ms: number; info: string; at: number }

/** Budgets : durée maximale en ms ; « geste » : 95e centile de l'intervalle entre images (60 images/s, gigue de l'écran tolérée) */
const BUDGET: Record<string, number> = {ouverture: 3000, reglage: 400, 'export-a4': 6000, 'export-10x15': 3000, geste: 20,
  'variantes-grille': 2500, 'variantes-premiere': 500, 'serie-vignettes': 3000,   // grille et série : budgets du 30/11/2026 (#135)
  'decrire-adoption': 400,   // « Décrire en mots » : réponse collée appliquée en 0,4 s au plus sur l'Appareil S2x (#142, porte 4)
  'qr-visible': 400,
  'onde-prete': 2000,   // onde sonore : fichier MP3 de 3 min choisi → onde dessinée sur l'aperçu, 2 s au plus sur l'Appareil S2x (#167, D13)
  'video-prete': 15000};   // vidéo en boucle : du clic au fichier MP4, 15 s au plus sur l'Appareil S2x (#169, D16) ; code QR : voir 'qr-visible' (#141, #149)
const LABEL: Record<string, string> = {ouverture: 'Ouverture jusqu\'à l\'aperçu', reglage: 'Réglage visible', 'export-a4': 'Export A4',
  'export-10x15': 'Export 10 × 15', 'export-a3': 'Export A3', 'export-50x70': 'Export 50 × 70', geste: 'Geste sur la carte',
  'variantes-grille': 'Variantes, grille de 9 vignettes', 'variantes-premiere': 'Variantes, première vignette', 'serie-vignettes': 'Série de 6 vignettes', 'decrire-adoption': 'Décrire en mots, proposition adoptée', 'qr-visible': 'Code QR visible après la saisie', 'onde-prete': 'Onde prête après le choix du fichier', 'video-prete': 'Vidéo prête après le clic'};
const log: PerfMeasure[] = [], pending = new Map<string, {t0: number, waitFor: string}>();
let opened = false;
const now = () => performance.now();
/** Enregistre une mesure (ms) avec un détail facultatif */
const add = (k: string, ms: number, info = ''): PerfMeasure => {
  const m: PerfMeasure = {k, ms: Math.round(ms), info, at: Date.now()};
  log.push(m); if (log.length > 200) log.shift();
  emit('perf:mesure', m);
  return m;
};
/** Durée depuis t0 (performance.now()) */
const since = (k: string, t0: number, info?: string) => add(k, now() - t0, info);
/** Première fois que l'aperçu est prêt : temps depuis le début du chargement de la page */
const ready = (info?: string): PerfMeasure | null => { if (opened) return null; opened = true; return add('ouverture', now(), info); };
/** Mesure en attente : start au déclenchement ; end(k, source) la clôt si source correspond (ou si aucune n'est attendue) */
const start = (k: string, waitFor = ''): void => { const p = pending.get(k); if (p && now() - p.t0 < 10000) return; pending.set(k, {t0: now(), waitFor}); };
/** Abandonne une mesure en attente (redessin de remise en état après les essais, #135) */
const forget = (k: string): void => { pending.delete(k); };
const end = (k: string, source = ''): PerfMeasure | null => {
  const p = pending.get(k); if (!p) return null;
  if (now() - p.t0 >= 10000) { pending.delete(k); return null; }   // jamais abouti : abandonné
  if (p.waitFor && p.waitFor !== source) return null;
  pending.delete(k); return since(k, p.t0, source);
};
/** Images pendant un geste sur el (doigt ou souris enfoncé) : 95e centile de l'intervalle entre deux images */
const watchFrames = (el: EventTarget): void => {
  let raf = 0, last = 0, gaps: number[] = [];
  const loop = (t: number) => { if (last) gaps.push(t - last); last = t; raf = requestAnimationFrame(loop); };
  const stop = () => {
    if (!raf) return; cancelAnimationFrame(raf); raf = 0; last = 0;
    if (gaps.length >= 10) { const s = gaps.sort((a, b) => a - b), p95 = s[Math.min(s.length - 1, Math.floor(s.length * 0.95))];
      add('geste', p95, `${Math.round(1000 / p95)} images/s, ${s.length} images`); }
    gaps = [];
  };
  el.addEventListener('pointerdown', () => { if (!raf) raf = requestAnimationFrame(loop); }, {capture: true, passive: true});
  addEventListener('pointerup', stop, {passive: true}); addEventListener('pointercancel', stop, {passive: true});
};
/** Dernière mesure de chaque type, dans l'ordre des budgets puis des autres */
const latest = (): PerfMeasure[] => { const m = new Map<string, PerfMeasure>(); for (const x of log) m.set(x.k, x); return [...m.values()]; };
const ok = (m: PerfMeasure): boolean => !(m.k in BUDGET) || m.ms <= BUDGET[m.k];

export const perf = {BUDGET, LABEL, add, since, ready, start, end, forget, watchFrames, latest, ok, get log() { return log.slice(); }};
export type Perf = typeof perf;
