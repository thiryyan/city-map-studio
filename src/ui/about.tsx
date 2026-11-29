/* City Map Studio — « À propos et dépannage » (fenêtre) : moteur cartographique, connexion et diagnostic, accord, taille du texte de l'interface,
 * version, mesures de performance, crédits (#126). Tout se déduit de signals (src/core/ui-signals.ts) : moteur et librairie MapLibre,
 * lignes du diagnostic, mesures, version, accord, taille du texte. Les commandes appellent les modules concernés. */
import {effect} from '@preact/signals';
import {render} from 'preact';
import {useState} from 'preact/hooks';
import {consentOn, diagBusy, diagLines, diagNote, mlLibSignal, perfRows, uiScaleView, versionInfo} from '../core/ui-signals.js';
import {runDiagnostics, perfPanel} from '../features/export.js';
import {needConsent, withdrawConsent} from '../services/consent.js';
import {ui} from '../core/doc/state.js';
import {Segmented} from './components/segmented.js';
import {setEngine} from './panel.js';
import {stepUiScale} from './panel-coords.js';

function Engine() {
  const engine = ui.engine, fail = mlLibSignal.value === 'fail';
  const hint = engine === 'maplibre'
    ? fail ? 'Librairie MapLibre impossible à charger (copie locale introuvable).' : 'Tuiles vectorielles OpenFreeMap : instantané, mers et côtes correctes, idéal sur mobile.'
    : 'Aucun accès réseau requis : importez un fichier de données OSM. Tracé vectoriel au détail maximal, aperçu et export identiques.';
  return <>
    <h3>Moteur cartographique</h3>
    <Segmented id="engine-seg" label="Moteur cartographique" value={engine} onChange={v => setEngine(v)}
      options={[{value: 'maplibre', label: 'Vectoriel GPU', disabled: fail}, {value: 'file', label: 'Fichier (hors ligne)'}]} />
    <p class="hint" id="engine-hint">{hint}</p>
    <div id="file-block" hidden={engine !== 'file'}>
      <ol>
        <li>Exportez la zone voulue depuis <a href="https://www.openstreetmap.org/export" target="_blank" rel="noopener">openstreetmap.org/export</a> (fichier .osm), ou utilisez un fichier OSM obtenu par un autre outil.</li>
        <li>Enregistrez le fichier, puis importez-le ici. Formats acceptés : .osm (XML), JSON OSM ou GeoJSON.</li>
      </ol>
      <label class="btn wide">Importer un fichier de données<input type="file" id="file-in" accept=".json,.geojson,.osm,.xml,application/json,application/geo+json,text/xml" hidden /></label>
    </div>
  </>;
}


function Diagnostic() {
  return <>
    <button class="btn wide mt10" id="btn-diag" type="button" disabled={diagBusy.value} onClick={() => { void runDiagnostics(); }}>Diagnostiquer la connexion</button>
    <p class="hint" id="consent-info">{consentOn.value ? 'Services cartographiques autorisés (OpenFreeMap, Nominatim). ' : 'Aucun service tiers n\'est contacté sans votre accord. '}
      <button type="button" class="btn sm" onClick={() => { if (consentOn.value) withdrawConsent(); else needConsent(); }}>{consentOn.value ? 'Retirer l\'accord' : 'Autoriser la carte'}</button></p>
    <div class="diag" id="diag">
      {diagLines.value.map((l, i) => <div key={i}><span class={l.ok === null ? 'wt' : l.ok ? 'ok' : 'ko'}>{l.ok === null ? '…' : l.ok ? '✓' : '✗'}</span><span>{l.label}</span><small>{l.info}</small></div>)}
      {diagNote.value && <div class="note">{diagNote.value}</div>}
    </div>
  </>;
}

function UiSize() {
  const v = uiScaleView.value;
  return <>
    <h3>Taille du texte de l'interface</h3>
    <div class="row"><span class="uisz" role="group" aria-label="Taille du texte de l'interface">
      <button type="button" id="btn-ui-smaller" aria-label="Réduire le texte de l'interface" disabled={v.atMin} onClick={() => stepUiScale(-1)}>A−</button>
      <button type="button" id="btn-ui-larger" aria-label="Agrandir le texte de l'interface" disabled={v.atMax} onClick={() => stepUiScale(1)}>A+</button></span>
      <span class="hint grow" id="ui-scale-text">{v.pct} %</span></div>
    <p class="hint">Propre à cet appareil ; « Réinitialiser » n'y touche pas.</p>
  </>;
}

function Perf() {
  const rows = perfRows.value, [busy, setBusy] = useState(false);
  return <>
    <h3>Mesures de performance</h3>
    <p class="hint">Temps relevés sur cet appareil depuis l'ouverture de la page, comparés aux budgets de l'application. Rien n'est envoyé : copiez-les pour les partager.</p>
    <div class="diag" id="perf-out" aria-live="polite">
      {rows.length ? rows.map((m, i) => <div key={i}><span class={m.ok ? 'ok' : 'ko'}>{m.ok ? '✓' : '✗'}</span><span>{m.label}</span><small>{m.detail}</small></div>)
        : <div><small>Aucune mesure pour l'instant : ouvrez la page, changez un réglage, déplacez la carte, exportez.</small></div>}
    </div>
    <button class="btn wide mt10" id="btn-perf-variants" type="button" disabled={busy} onClick={async () => { setBusy(true); try { await perfPanel.trial(); } finally { setBusy(false); } }}>Essayer les Variantes (9 vignettes, deux fois)</button>
    <button class="btn wide mt10" id="btn-perf-copy" type="button" onClick={() => { void perfPanel.copy(); }}>Copier les mesures</button>
  </>;
}

function About() {
  const v = versionInfo.value;
  return <>
    <h2 id="about-title">À propos et dépannage</h2>
    <Engine />
    <Diagnostic />
    <UiSize />
    <p class="hint" id="app-version" data-version={v.version} data-sw={v.sw || undefined}>{v.text}</p>
    <Perf />
    <p class="credit">Données © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">contributeurs OpenStreetMap</a> (ODbL) · Tuiles <a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> © <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">OpenMapTiles</a> · Rendu MapLibre GL · Géocodage Nominatim</p>
    <button class="btn wide mt10" id="about-close" type="button">Fermer</button>
  </>;
}

/** Monte la fenêtre dans `#about-root` (le `<dialog id="about">` reste dans index.html) */
export function mountAbout(): void {
  render(<About />, document.getElementById('about-root')!);
  effect(() => { document.getElementById('mc-omt')!.hidden = ui.engine !== 'maplibre'; });
}
