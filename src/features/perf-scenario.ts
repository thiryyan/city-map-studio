/* City Map Studio — Scénario d'essais de performance (#135) : un bouton enchaîne les essais réalisables par le code et rend un rapport.
 *   - affiches de démonstration (un document, une Série de 6 villes), en mémoire : l'affiche en cours, Mes affiches et les Séries
 *     enregistrées ne sont pas touchées (document prêté sans révision, enregistrement bloqué, rétabli à l'identique à la fin) ;
 *   - PASSES passages par essai : médiane (jugée au budget) et pire cas (src/core/perf-report.ts) ;
 *   - essais : grille de 9 vignettes (temps, première vignette, cartes créées / réutilisées), Série de 6 vignettes, exports A4 et
 *     10 × 15, réglage visible, geste simulé (événements de pointeur envoyés par le scénario, intervalle entre images mesuré) ;
 *   - ce qui demande un geste réel (ouverture, doigt, mémoire et chaleur de l'appareil) reste dans la procédure guidée (src/ui/about.tsx) ;
 *   - rien n'est envoyé : le rapport se copie, et les derniers rapports se gardent sur l'appareil (cms:perf:reports). */
import {$, toast} from '../core/dom.js';
import {THEMES} from '../content/config.js';
import {exportSpec} from '../core/geo/geo.js';
import {perf} from '../core/perf.js';
import {build} from '../core/build.js';
import {on} from '../core/events.js';
import {lendDoc, lendState, replaceState, update} from '../core/doc/store.js';
import {defaultDoc, type PosterDoc} from '../core/doc/schema.js';
import {doc, ui} from '../core/doc/state.js';
import {hist} from '../core/doc/history.js';
import {emit} from '../core/events.js';
import {perfHistory, perfReport, perfRun} from '../core/ui-signals.js';
import {deviceLabel, HISTORY_KEY, historyEntry, median, parseHistory, PASSES, pushHistory, reportMarkdown, screenLabel, type HistoryEntry, type Report, type TrialRow} from '../core/perf-report.js';
import {mlMap, osmData} from '../map/map-state.js';
import {needConsent} from '../services/consent.js';
import {changed, renderMap} from '../view/preview.js';
import {exportInWorker, workerAvailable} from '../view/export-worker.js';
import {exportOnPage} from './export.js';
import {withoutSync} from './series-session.js';
import {generateVariants} from './variants.js';
import {startGrid, startThumbs, THUMB_W, warmVariants, type GridRun} from './variants-grid.js';

/** Villes de l'affiche de démonstration (la première) et de la Série de 6 affiches */
const CITIES: [string, number, number][] = [['Blois', 47.5861, 1.3359], ['Paris', 48.8566, 2.3522], ['Lyon', 45.764, 4.8357], ['Marseille', 43.2965, 5.3698], ['Bordeaux', 44.8378, -0.5792], ['Nantes', 47.2184, -1.5536]];
/** Durée annoncée avant le lancement */
export const DURATION_TEXT = 'environ une minute';
const REGLAGE_TIMEOUT = 8000;
const pause = (ms: number) => new Promise<void>(r => setTimeout(r, ms));

/** Affiche de démonstration : type Carte, A4 portrait, style par défaut, centrée sur la ville `i` */
export function demoPoster(i = 0): PosterDoc {
  const d = defaultDoc(), [name, lat, lon] = CITIES[i % CITIES.length];
  d.kind = 'map'; d.places.center = {lat, lon}; d.places.marker = {lat, lon}; d.places.zoom = 13; d.texts.title = name;
  d.output.format = 'a4'; d.output.orientation = 'portrait'; d.output.fileType = 'png';
  return d;
}

// ---------- Historique local ----------
const readHistory = (): HistoryEntry[] => { try { return parseHistory(localStorage.getItem(HISTORY_KEY)); } catch { return []; } };
const writeHistory = (l: HistoryEntry[]) => { try { if (l.length) localStorage.setItem(HISTORY_KEY, JSON.stringify(l)); else localStorage.removeItem(HISTORY_KEY); } catch { /* sans localStorage */ } };
/** Relit l'historique local (ouverture de la fenêtre) */
export const loadPerfHistory = () => { perfHistory.value = readHistory(); };
/** Efface l'historique local (bouton « Effacer l'historique ») */
export const clearPerfHistory = () => { writeHistory([]); perfHistory.value = []; };

/** Appareil et écran (en-tête de la fenêtre et des rapports) */
export const deviceInfo = () => ({
  device: deviceLabel(navigator.userAgent),
  screen: screenLabel(screen.width, screen.height, devicePixelRatio, innerWidth, innerHeight),
});

// ---------- Déroulement ----------
let cancelled = false, current: GridRun | null = null;
/** Demande d'annulation : le passage en cours se termine, les suivants ne sont pas joués */
export function cancelScenario(): void { cancelled = true; current?.cancel(); }
/** Demande de confirmation avant le lancement (message et durée annoncée) */
export const askScenario = () => { if (perfRun.value.phase === 'idle') perfRun.value = {phase: 'confirm', text: '', done: 0, total: 0}; };
export const dismissScenario = () => { if (perfRun.value.phase === 'confirm') perfRun.value = {phase: 'idle', text: '', done: 0, total: 0}; };

/** Prochaine mesure « k » du journal des mesures (réglage visible), ou `null` au bout de `ms` */
const nextMeasure = (k: string, ms: number) => new Promise<number | null>(res => {
  const t = setTimeout(() => { off(); res(null); }, ms), off = on('perf:mesure', m => { if (m.k === k) { clearTimeout(t); off(); res(m.ms); } });
});

/** Gesture : glissement simulé sur la carte pendant ~0,7 s ; renvoie le 95e centile de l'intervalle entre deux images, ou `null` si la carte n'a pas bougé */
async function simulatedGesture(): Promise<number | null> {
  const gpu = ui.engine === 'maplibre', target = gpu ? ($('ml-map').querySelector('canvas') as HTMLElement | null) : $('vec-canvas');
  if (!target || $('poster').offsetWidth === 0) return null;
  const r = target.getBoundingClientRect(), x0 = r.left + r.width / 2, y0 = r.top + r.height / 2;
  const before = gpu ? mlMap?.getCenter() : {lat: doc.places.center.lat, lng: doc.places.center.lon};
  const send = (type: string, x: number, y: number, tgt: EventTarget = target) => {
    const o = {bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, button: 0, buttons: type === 'up' ? 0 : 1};
    if (gpu) tgt.dispatchEvent(new MouseEvent(type === 'down' ? 'mousedown' : type === 'move' ? 'mousemove' : 'mouseup', o));   // MapLibre écoute la souris et le toucher
    else tgt.dispatchEvent(new PointerEvent(type === 'down' ? 'pointerdown' : type === 'move' ? 'pointermove' : 'pointerup', {...o, pointerId: 41, pointerType: 'touch', isPrimary: true}));
  };
  const gaps: number[] = []; let last = 0, x = x0;
  send('down', x, y0);
  await new Promise<void>(res => {
    let n = 0;
    const loop = (t: number) => {
      if (last) gaps.push(t - last); last = t;
      x += 4; send('move', x, y0, gpu ? document : target); if (++n < 42) requestAnimationFrame(loop); else res();
    };
    requestAnimationFrame(loop);
  });
  send('up', x, y0, gpu ? document : target);
  const after = gpu ? mlMap?.getCenter() : {lat: doc.places.center.lat, lng: doc.places.center.lon};
  const moved = !!before && !!after && (Math.abs(before.lng - after.lng) > 1e-9 || Math.abs(before.lat - after.lat) > 1e-9);
  if (!moved || gaps.length < 10) return null;
  const s = gaps.sort((a, b) => a - b); return Math.round(s[Math.min(s.length - 1, Math.floor(s.length * 0.95))] * 10) / 10;
}

/** Joue les essais et publie le rapport ; renvoie `null` si rien n'a été lancé (accord refusé, essais déjà en cours) */
export async function runScenario(): Promise<Report | null> {
  if (perfRun.value.phase === 'running') return null;
  if (ui.engine === 'maplibre' && !needConsent(() => { void runScenario(); })) { perfRun.value = {phase: 'idle', text: '', done: 0, total: 0}; return null; }
  cancelled = false;
  const gpu = ui.engine === 'maplibre', rows: TrialRow[] = [];
  const total = 9 * PASSES; let done = 0;
  const say = (text: string) => { perfRun.value = {phase: 'running', text, done, total}; };
  const tick = (text: string) => { done++; say(text); };
  const t0 = performance.now(), prevComparing = ui.comparing, keep = {past: [...hist.past], future: [...hist.future], cur: hist.cur}, back = JSON.parse(JSON.stringify(doc)) as PosterDoc;
  const row = (k: string, label: string, budgetText: string, info?: string): TrialRow => {
    const r: TrialRow = {k, label, budgetMs: k in perf.BUDGET ? perf.BUDGET[k] : null, budget: budgetText, passes: [], info}; rows.push(r); return r;
  };
  const skip = (r: TrialRow, why: string) => { r.skipped = why; };
  say('Préparation…');
  ui.comparing = true;   // bloque l'enregistrement différé et l'historique : l'affiche de démonstration n'est jamais enregistrée
  const lent: {undo: (() => void) | null} = {undo: null};
  try {
    await withoutSync(async () => {
      const demo = demoPoster(0), variants = generateVariants(demo, 0);
      lent.undo = lendDoc(demo);
      await warmVariants(demo, variants);   // polices du Worker chargées, comme à l'ouverture de l'étape L'allure

      // 1. Grille de 9 vignettes : durée totale, première vignette, cartes créées / réutilisées
      const grille = row('variantes-grille', 'Variantes, grille de 9 vignettes', '≤ 2,5 s'), premiere = row('variantes-premiere', 'Variantes, première vignette', '≤ 0,5 s');
      let created = 0, reused = 0;
      for (let p = 0; p < PASSES && !cancelled; p++) {
        say(`Grille de Variantes, passage ${p + 1} / ${PASSES}…`);
        current = startGrid(demo, variants, (_i, bm) => bm.close());
        const s = await current.done; current = null;
        if (s.cancelled || cancelled) break;
        grille.passes.push(s.totalMs); premiere.passes.push(s.firstMs); created = s.mapsCreated; reused = s.mapsReused; tick('');
      }
      if (grille.passes.length) { grille.info = `${created} carte(s) créée(s), ${reused} réutilisée(s)`; perf.add('variantes-grille', median(grille.passes), `médiane de ${grille.passes.length} (essais) · ${grille.info}`); perf.add('variantes-premiere', median(premiere.passes), 'médiane (essais)'); }

      // 2. Série de 6 vignettes (une carte par affiche)
      const serie = row('serie-vignettes', 'Série de 6 vignettes', '≤ 3 s');
      const posters = CITIES.map((_, i) => demoPoster(i));
      for (let p = 0; p < PASSES && !cancelled; p++) {
        say(`Série de 6 vignettes, passage ${p + 1} / ${PASSES}…`);
        current = startThumbs(posters, posters.map(() => true), null, (_i, bm) => bm.close(), THUMB_W, 'serie-vignettes');
        const s = await current.done; current = null;
        if (s.cancelled || cancelled) break;
        serie.passes.push(s.totalMs); serie.info = `${s.mapsCreated} carte(s) créée(s), ${s.mapsReused} réutilisée(s)`; tick('');
      }
      if (serie.passes.length) perf.add('serie-vignettes', median(serie.passes), `médiane de ${serie.passes.length} (essais) · ${serie.info}`);

      // 3. Exports A4 et 10 × 15 (même chemin que « Exporter » : composition et encodage dans le Worker)
      for (const [key, fmt, label, budget] of [['export-a4', 'a4', 'Export A4', '≤ 6 s'], ['export-10x15', '10x15', 'Export 10 × 15', '≤ 3 s']] as const) {
        const r = row(key, label, budget);
        for (let p = 0; p < PASSES && !cancelled; p++) {
          say(`${label}, passage ${p + 1} / ${PASSES}…`);
          const back2 = lendState({'output.format': fmt, 'output.fileType': 'png', 'output.orientation': 'portrait'}), t = performance.now();
          try { if (workerAvailable()) await exportInWorker(() => {}); else await exportOnPage(exportSpec(), false, () => {}); }
          finally { back2(); }
          r.passes.push(Math.round(performance.now() - t)); tick('');
        }
        if (r.passes.length) { const sp = exportSpec({format: fmt, orientation: 'portrait'}); r.info = `PNG ${sp.W} × ${sp.H} px`; perf.add(key, median(r.passes), `médiane de ${r.passes.length} (essais) · ${r.info}`); }
      }

      // 4. Réglage visible : changement de thème jusqu'à l'aperçu (ou la carte GPU) redessiné
      const reglage = row('reglage', 'Réglage visible', '≤ 400 ms'), themes = Object.keys(THEMES).filter(k => k !== demo.style.theme);
      for (let p = 0; p < PASSES && !cancelled; p++) {
        say(`Réglage visible, passage ${p + 1} / ${PASSES}…`);
        await pause(300);
        const k = themes[p % themes.length], wait = nextMeasure('reglage', REGLAGE_TIMEOUT);
        lendState({'style.theme': k, 'style.colors': {...THEMES[k].c}}); changed({all: true});
        const ms = await wait;
        reglage.passes.push(ms ?? REGLAGE_TIMEOUT); if (ms === null) reglage.info = 'délai dépassé (carte non redessinée)'; tick('');
      }

      // 5. Geste simulé : glissement par événements de pointeur
      const geste = row('geste', 'Geste sur la carte (simulé)', '≤ 20 ms entre deux images', 'recouper au doigt (procédure)');
      for (let p = 0; p < PASSES && !cancelled; p++) {
        say(`Geste simulé, passage ${p + 1} / ${PASSES}…`);
        const g = await simulatedGesture();
        if (g === null) { skip(geste, 'la carte n\'a pas suivi le geste simulé : à mesurer au doigt'); done += PASSES - p; break; }
        geste.passes.push(g); tick(''); await pause(150);
      }
      if (geste.passes.length) perf.add('geste', median(geste.passes), 'médiane (essais, simulé)');

      // 6 et 7. Code QR visible après la saisie, « Décrire en mots » adopté : modules chargés à la demande (hors du démarrage)
      await (await import('./perf-scenario-more.js')).moreTrials({row, say, tick, skip, cancelled: () => cancelled, nextMeasure, pause, skipPasses: n => { done += n; }, timeout: REGLAGE_TIMEOUT});
    });
    for (const r of rows) if (!r.passes.length && !r.skipped) skip(r, cancelled ? 'annulé' : 'non joué');
  } catch (e) {
    console.error(e); toast('Essais interrompus : ' + ((e as Error).message || e), true);
    for (const r of rows) if (!r.passes.length && !r.skipped) skip(r, 'interrompu');
  } finally {
    current = null;
    try { lent.undo?.(); } catch { replaceState(back); }
    await withoutSync(async () => { update(() => {}); });   // signaux de l'interface relus d'après l'affiche de l'utilisateur
    hist.past = keep.past; hist.future = keep.future; hist.cur = keep.cur; hist.quietUntil = Date.now() + 2500;
    ui.comparing = prevComparing;
    perf.forget('reglage');
    emit('history:applied', {viewChanged: true}); emit('history:changed'); renderMap(true);
  }
  const d = deviceInfo(), osmNote = ui.engine === 'file' && !osmData ? ' (aucune donnée importée : cartes vides)' : '';
  const head = {version: build.label(build.version), device: d.device, screen: d.screen, at: new Date().toLocaleString('fr-FR'), engine: (gpu ? 'Vectoriel GPU' : 'Fichier (hors ligne)') + osmNote};
  const rep: Report = {head, rows, cancelled, seconds: Math.round((performance.now() - t0) / 1000)};
  perfReport.value = rep;
  perfHistory.value = (() => { const l = pushHistory(readHistory(), historyEntry(rep, String(Date.now()))); writeHistory(l); return l; })();
  perfRun.value = {phase: 'idle', text: '', done: 0, total: 0};
  toast(cancelled ? 'Essais annulés : rapport partiel.' : 'Essais terminés : rapport prêt.');
  return rep;
}

/** Copie le texte Markdown d'un rapport (dernier rapport par défaut) */
export function copyReport(text?: string): Promise<void> {
  const t = text ?? (perfReport.value ? reportMarkdown(perfReport.value) : '');
  return (navigator.clipboard && t ? navigator.clipboard.writeText(t) : Promise.reject())
    .then(() => toast('Rapport copié.'), () => toast('Copie impossible sur cet appareil.', true));
}
