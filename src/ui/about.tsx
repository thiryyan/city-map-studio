/* City Map Studio — « À propos et dépannage » (fenêtre) : en tête la version (numéro et empreinte), l'appareil, l'écran et « Mettre à jour » quand
 * une version est disponible (c'est l'en-tête des rapports copiés), puis trois groupes repliés par défaut : Moteur cartographique (choix, fichier
 * de données, diagnostic de connexion, accord aux services tiers), Mesures de performance (mesures, « Lancer les essais », rapport et historique,
 * procédure à la main, liste de contrôle d'un relevé complet) et Taille de l'interface graphique (#126, #135). Tout se déduit de signals
 * (src/core/ui-signals.ts) ; les commandes appellent les modules concernés. */
import {effect} from '@preact/signals';
import {render} from 'preact';
import {useState} from 'preact/hooks';
import {consentOn, diagBusy, diagLines, diagNote, mlLibSignal, perfHistory, perfReport, perfRows, perfRun, uiScaleView, uiThemeView, updateReady, versionInfo} from '../core/ui-signals.js';
import {runDiagnostics, perfPanel} from '../features/export.js';
import {askScenario, cancelScenario, clearPerfHistory, copyReport, deviceInfo, DURATION_TEXT, dismissScenario, loadPerfHistory, runScenario} from '../features/perf-scenario.js';
import {compareEntries, markOf, PASSES, reportMarkdown, resultText} from '../core/perf-report.js';
import {needConsent, withdrawConsent} from '../services/consent.js';
import {pwa} from '../services/pwa.js';
import {closeDialog, openDialog, showTab} from '../core/port.js';
import {ui} from '../core/doc/state.js';
import {Segmented} from './components/segmented.js';
import {Fold} from './components/section.js';
import {chooseMode, shownMode} from './mode.js';
import {ModeDetails} from './offline-host.js';
import {applyUiTheme, stepUiScale, UI_THEMES} from './panel-coords.js';
import {setFraming} from './sheet.js';
import {chooseInspireTab} from './inspire-state.js';
import {CARDS, COURSE, LIMITS, type Shortcut} from './perf-guide.js';

/** Moteur cartographique (choix, fichier de données) : « Préférences » (#182, chantier H) */
export function Engine() {
  const fail = mlLibSignal.value === 'fail', mode = shownMode();
  const hint = mode === 'online'
    ? fail ? 'Librairie MapLibre impossible à charger (copie locale introuvable).' : 'Tuiles OpenFreeMap et recherche de lieux (Nominatim) par le réseau : instantané, idéal sur mobile.'
    : mode === 'pack' ? 'La carte « Vectoriel GPU » lit une carte gardée sur l\'appareil : aucune requête réseau. La recherche porte sur les lieux gardés ; la carte reste vide hors de sa zone.'
    : 'Aucun accès réseau requis : importez un fichier de données OSM ou rechargez une carte gardée. Tracé vectoriel au détail maximal, aperçu et export identiques.';
  return <>
    <Segmented id="engine-seg" label="Mode de la carte" value={mode} onChange={v => { void chooseMode(v); }}
      options={[{value: 'online', label: 'En ligne', disabled: fail, title: 'Carte et recherche par le réseau'}, {value: 'pack', label: 'Hors ligne · carte gardée', disabled: fail, title: 'Carte GPU lue sur une carte gardée'}, {value: 'file', label: 'Hors ligne · fichier', title: 'Moteur Fichier : objets importés'}]} />
    <p class="hint" id="engine-hint">{hint}</p>
    <ModeDetails />
    <div id="file-block" hidden={mode !== 'file'}>
      <ol>
        <li>Exportez la zone voulue depuis <a href="https://www.openstreetmap.org/export" target="_blank" rel="noopener">openstreetmap.org/export</a> (fichier .osm), ou utilisez un fichier OSM obtenu par un autre outil.</li>
        <li>Enregistrez le fichier, puis importez-le ici. Formats acceptés : .osm (XML), JSON OSM ou GeoJSON. La carte importée est gardée sur l'appareil (« Cartes hors ligne »).</li>
      </ol>
      <label class="btn wide">Importer un fichier de données<input type="file" id="file-in" accept=".json,.geojson,.osm,.xml,.pmtiles,application/json,application/geo+json,text/xml" hidden /></label>
    </div>
  </>;
}

/** Accord aux services cartographiques : « Préférences » (avec le moteur) */
export function Consent() {
  return <>
    <p class="hint" id="consent-info">{consentOn.value ? 'Services cartographiques autorisés (OpenFreeMap, Nominatim). ' : 'Aucun service tiers n\'est contacté sans votre accord. '}
      <button type="button" class="btn sm" onClick={() => { if (consentOn.value) withdrawConsent(); else needConsent(); }}>{consentOn.value ? 'Retirer l\'accord' : 'Autoriser la carte'}</button></p>
  </>;
}

function Diagnostic() {
  return <>
    <button class="btn wide mt10" id="btn-diag" type="button" disabled={diagBusy.value} onClick={() => { void runDiagnostics(); }}>Diagnostiquer la connexion</button>
    <div class="diag" id="diag">
      {diagLines.value.map((l, i) => <div key={i}><span class={l.ok === null ? 'wt' : l.ok ? 'ok' : 'ko'}>{l.ok === null ? '…' : l.ok ? '✓' : '✗'}</span><span>{l.label}</span><small>{l.info}</small></div>)}
      {diagNote.value && <div class="note">{diagNote.value}</div>}
    </div>
  </>;
}

/** Apparence de l'interface : choix du thème (« Préférences ») */
export function UiTheme() {
  const cur = uiThemeView.value;
  return <div class="seg" role="radiogroup" aria-label="Apparence de l'interface" id="ui-theme-seg">
    {UI_THEMES.map(t => <button type="button" role="radio" key={t.id} id={`ui-theme-${t.id}`} aria-checked={cur === t.id} class={cur === t.id ? 'on' : ''}
      onClick={() => applyUiTheme(t.id)}>{t.label}</button>)}
  </div>;
}

/** Taille du texte de l'interface : « Préférences » (#182, chantier H) */
export function UiSize() {
  const v = uiScaleView.value;
  return <>
    <div class="row"><span class="uisz" role="group" aria-label="Taille du texte de l'interface">
      <button type="button" id="btn-ui-smaller" aria-label="Réduire le texte de l'interface" disabled={v.atMin} onClick={() => stepUiScale(-1)}>A−</button>
      <button type="button" id="btn-ui-larger" aria-label="Agrandir le texte de l'interface" disabled={v.atMax} onClick={() => stepUiScale(1)}>A+</button></span>
      <span class="hint grow" id="ui-scale-text">{v.pct} %</span></div>
    <p class="hint">Propre à cet appareil ; « Réinitialiser » n'y touche pas.</p>
  </>;
}

// ---------- Mesures de performance ----------
const COURSE_KEY = 'cms:perf:parcours';
const readCourse = (): string[] => { try { const a = JSON.parse(localStorage.getItem(COURSE_KEY) || '[]'); return Array.isArray(a) ? a.filter(x => typeof x === 'string') : []; } catch { return []; } };
const writeCourse = (a: string[]) => { try { if (a.length) localStorage.setItem(COURSE_KEY, JSON.stringify(a)); else localStorage.removeItem(COURSE_KEY); } catch { /* sans localStorage */ } };

/** Raccourci d'une carte : ferme la fenêtre, puis ouvre l'étape, déplie et fait défiler jusqu'à la section utile */
function goTo(g: Shortcut): void {
  if (g.reload) { location.reload(); return; }
  closeDialog('about');
  if (g.step) showTab(g.step);
  if (g.edit) setFraming(true);
  if (g.tab) chooseInspireTab(g.tab);
  if (g.target) setTimeout(() => {
    const el = document.querySelector<HTMLElement>(g.target!); if (!el) return;
    if (el instanceof HTMLDetailsElement) el.open = true;
    el.scrollIntoView({block: 'start', behavior: 'smooth'});
  }, 250);
}

/** Dernier état ✓/✗ d'une mesure (rien tant qu'elle n'a pas été relevée) */
function Last({keys}: {keys: string[]}) {
  const rows = perfRows.value.filter(r => keys.includes(r.k));
  if (!rows.length) return <span class="perf-last none">pas encore relevé</span>;
  return <>{rows.map(r => <span key={r.k} class={'perf-last ' + (r.ok ? 'ok' : 'ko')}>{r.ok ? '✓' : '✗'} {r.label}</span>)}</>;
}

/** Une carte de la procédure : repliée, avec son budget et le dernier état ✓/✗ sur la ligne */
function Card({c}: {c: typeof CARDS[number]}) {
  const rows = perfRows.value.filter(r => c.keys.includes(r.k)), bad = rows.some(r => !r.ok);
  return <details class="perf-card" id={`perf-card-${c.id}`}>
    <summary><span>{c.title}</span><small>{c.budget}</small>
      <b class={'perf-state ' + (!rows.length ? 'none' : bad ? 'ko' : 'ok')}>{!rows.length ? 'à relever' : bad ? '✗' : '✓'}</b></summary>
    <p class="hint">{c.goal}</p>
    <ol>{c.steps.map((t, i) => <li key={i}>{t}</li>)}</ol>
    <p class="hint perf-auto"><b>Automatique ?</b> {c.auto}</p>
    <Last keys={c.keys} />
    <button type="button" class="btn sm mt8" data-go={c.id} onClick={() => goTo(c.go)}>{c.go.reload ? c.go.label : `Aller à : ${c.go.label}`}</button>
  </details>;
}
function Guide() {
  return <div id="perf-guide">
    <div class="perf-cards" id="perf-manual">{CARDS.filter(c => c.manual).map(c => <Card key={c.id} c={c} />)}</div>
    <details class="perf-more" id="perf-recoup"><summary>Recouper un essai automatique à la main</summary>
      <p class="hint">Facultatif : mêmes mesures, faites comme le ferait une personne, pour vérifier le résultat des essais automatiques.</p>
      <div class="perf-cards">{CARDS.filter(c => !c.manual).map(c => <Card key={c.id} c={c} />)}</div></details>
  </div>;
}

function Course() {
  const [done, setDone] = useState<string[]>(readCourse);
  const flip = (id: string) => { const n = done.includes(id) ? done.filter(x => x !== id) : [...done, id]; setDone(n); writeCourse(n); };
  return <details class="perf-more" id="perf-course"><summary>Liste de contrôle d'un relevé complet <small>{done.length} / {COURSE.length}</small></summary>
    <p class="hint">Les étapes d'un relevé sur téléphone, dans l'ordre. Les cases sont gardées sur cet appareil.</p>
    <ul class="perf-checks">{COURSE.map(it => <li key={it.id}><label><input type="checkbox" checked={done.includes(it.id)} onChange={() => flip(it.id)} /><span>{it.text}</span></label></li>)}</ul>
    <button type="button" class="btn sm" id="perf-course-reset" disabled={!done.length} onClick={() => { setDone([]); writeCourse([]); }}>Tout décocher</button>
  </details>;
}

function Scenario() {
  const run = perfRun.value, rep = perfReport.value, hist = perfHistory.value;
  const [open, setOpen] = useState('');
  const gpu = ui.engine === 'maplibre', consent = consentOn.value;
  const net = gpu ? (consent ? 'Le moteur Vectoriel GPU charge de vraies tuiles : le réseau est utilisé.' : 'Le moteur Vectoriel GPU demande votre accord aux services de carte, demandé au lancement.') : 'Moteur Fichier : aucune requête réseau.';
  return <div id="perf-scenario">
    {run.phase === 'idle' && <button class="btn pri wide" id="btn-perf-run" type="button" onClick={askScenario}>Lancer les essais</button>}
    {run.phase === 'confirm' && <div class="perf-confirm" id="perf-confirm" role="group" aria-label="Confirmer le lancement des essais">
      <p>Les essais durent {DURATION_TEXT} ({PASSES} passages par essai). Ils travaillent sur des affiches de démonstration, en mémoire : votre affiche, Mes affiches et vos Séries ne sont pas touchées, et rien n'est envoyé. {net} Gardez l'écran allumé et ne touchez à rien.</p>
      <div class="row"><button class="btn pri grow" id="btn-perf-go" type="button" onClick={() => { void runScenario(); }}>Commencer</button>
        <button class="btn grow" id="btn-perf-nogo" type="button" onClick={dismissScenario}>Annuler</button></div></div>}
    {run.phase === 'running' && <div class="perf-run" id="perf-running" role="status" aria-live="polite">
      <p>{run.text || 'Essais en cours…'}</p><progress max={run.total} value={run.done} aria-label="Avancement des essais" />
      <button class="btn wide mt8" id="btn-perf-cancel" type="button" onClick={cancelScenario}>Annuler</button></div>}
    {rep && <div id="perf-report">
      <h4>Dernier rapport{rep.cancelled ? ' (partiel)' : ''}</h4>
      <p class="hint">{rep.head.at} · {rep.head.version} · {rep.seconds} s · médiane de {PASSES} passages jugée au budget, pire cas indiqué.</p>
      <div class="diag" id="perf-report-rows">{rep.rows.map(r => <div key={r.k}><span class={markOf(r) === '✓' ? 'ok' : markOf(r) === '✗' ? 'ko' : 'wt'}>{markOf(r)}</span><span>{r.label} : {resultText(r)}</span><small>{[r.budget, r.info].filter(Boolean).join(' · ')}</small></div>)}</div>
      <button class="btn wide mt10" id="btn-perf-report-copy" type="button" onClick={() => { void copyReport(reportMarkdown(rep)); }}>Copier le rapport (Markdown)</button>
    </div>}
    {hist.length > 0 && <div id="perf-history">
      <h4>Derniers rapports <small>{hist.length} gardé{hist.length > 1 ? 's' : ''} sur cet appareil</small></h4>
      <ul class="perf-hist">{hist.map((e, i) => <li key={e.id}>
        <div class="row"><span class="grow"><b>{e.at}</b> · {e.version} · <span class="ok">{e.ok} ✓</span> <span class="ko">{e.ko} ✗</span></span>
          <button class="btn sm" type="button" data-copy={i} onClick={() => { void copyReport(e.text); }}>Copier</button></div>
        {i + 1 < hist.length && <button class="lnk" type="button" aria-expanded={open === e.id} onClick={() => setOpen(open === e.id ? '' : e.id)}>Comparer au précédent</button>}
        {open === e.id && i + 1 < hist.length && <div class="diag">{compareEntries(e, hist[i + 1]).map(d => <div key={d.label}><span class={d.better === null ? 'wt' : d.better ? 'ok' : 'ko'}>{d.delta}</span><span>{d.label}</span></div>)}</div>}
      </li>)}</ul>
      <button class="btn sm" id="btn-perf-clear" type="button" onClick={clearPerfHistory}>Effacer l'historique</button>
    </div>}
  </div>;
}

function Perf() {
  const rows = perfRows.value;
  return <>
    <section class="perf-sec" aria-labelledby="perf-h-auto">
      <h3 id="perf-h-auto">1. Essais automatiques</h3>
      <p class="hint">Un seul bouton : l'application joue elle-même les essais qu'elle sait faire et rend un rapport à copier.</p>
      <Scenario />
    </section>
    <section class="perf-sec" aria-labelledby="perf-h-manual">
      <h3 id="perf-h-manual">2. À faire à la main</h3>
      <p class="hint">Ce que seul un geste réel peut mesurer. Chaque carte donne les étapes et un bouton qui ouvre l'endroit utile.</p>
      <Guide />
    </section>
    <section class="perf-sec" aria-labelledby="perf-h-last">
      <h3 id="perf-h-last">3. Mesures relevées</h3>
      <p class="hint">Les derniers temps relevés sur cet appareil depuis l'ouverture de la page, avec leur budget. Rien n'est envoyé.</p>
      <div class="diag" id="perf-out" aria-live="polite">
        {rows.length ? rows.map((m, i) => <div key={i}><span class={m.ok ? 'ok' : 'ko'}>{m.ok ? '✓' : '✗'}</span><span>{m.label}</span><small>{m.detail}</small></div>)
          : <div><small>Aucune mesure pour l'instant : lancez les essais automatiques.</small></div>}
      </div>
      <button class="btn wide mt10" id="btn-perf-copy" type="button" onClick={() => { void perfPanel.copy(); }}>Copier les mesures</button>
    </section>
    <Course />
    <details class="perf-more perf-limits" id="perf-limits"><summary>Pourquoi tout n'est pas automatique</summary>
      <ul>{LIMITS.map((t, i) => <li key={i}>{t}</li>)}</ul></details>
  </>;
}

function Header() {
  const v = versionInfo.value, d = deviceInfo();
  return <div class="about-head" id="about-head">
    <p class="about-ver" id="app-version" data-version={v.version} data-sw={v.sw || undefined}>{v.text}</p>
    <p class="hint" id="about-device">Appareil : {d.device}</p>
    <p class="hint" id="about-screen">Écran : {d.screen}</p>
    {updateReady.value && <button class="btn pri wide mt8" id="about-update" type="button" onClick={() => pwa.apply()}>Mettre à jour</button>}
  </div>;
}

function About() {
  const engine = ui.engine, fail = mlLibSignal.value === 'fail', pr = perfRows.value, ko = pr.filter(r => !r.ok).length;
  return <>
    <h2 id="about-title">À propos et dépannage</h2>
    <Header />
    <Fold id="fold-about-diag" title="Connexion et diagnostic" current={engine === 'maplibre' ? (fail ? 'Vectoriel GPU indisponible' : 'Vectoriel GPU') : 'Fichier (hors ligne)'}>
      <p class="hint">Le choix du moteur de carte et la taille du texte sont dans <button type="button" class="lnk" id="lnk-prefs" onClick={() => { closeDialog('about'); openDialog('prefs'); }}>Préférences</button>.</p>
      <Diagnostic />
    </Fold>
    <Fold id="fold-about-perf" title="Mesures de performance" current={pr.length ? `${pr.length - ko} ✓${ko ? ` · ${ko} ✗` : ''}` : 'aucune mesure'}>
      <Perf />
    </Fold>
    <p class="credit">Données © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">contributeurs OpenStreetMap</a> (ODbL) · Tuiles <a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> © <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">OpenMapTiles</a> · Rendu MapLibre GL · Géocodage Nominatim</p>
    <button class="btn wide mt10" id="about-close" type="button">Fermer</button>
  </>;
}

/** Monte la fenêtre dans `#about-root` (le `<dialog id="about">` reste dans index.html) */
export function mountAbout(): void {
  render(<About />, document.getElementById('about-root')!);
  loadPerfHistory();
  effect(() => { document.getElementById('mc-omt')!.hidden = ui.engine !== 'maplibre'; });
}
