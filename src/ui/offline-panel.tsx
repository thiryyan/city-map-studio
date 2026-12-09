/* City Map Studio — « Cartes hors ligne » (#203) : enregistrer la zone de la carte dans un fichier de l'appareil, la recharger sans réseau,
 * gérer les cartes gardées (utiliser, activer pour la carte GPU, télécharger, partager, renommer, supprimer). Morceau chargé à la demande (src/ui/offline-host.tsx). */
import {useEffect, useState} from 'preact/hooks';
import {closeDialog} from '../core/port.js';
import {sizeText} from '../core/offline/tiles.js';
import {bboxKm} from '../core/offline/tiles.js';
import {activeMapId, activatePack, canSave, canShareFiles, cancelSave, closeSave, deactivatePack, discardPartial, downloadMap, draft, initOfflineMaps, job, maps, openSave, patchDraft, persistent, remove, rename, runSave, shareMap, storageUse, useObjects} from '../features/offline-maps.js';
import type {MapKind, MapRecord} from '../storage/offline-maps.js';
import {setEngine} from './panel.js';
import {engineView} from '../core/ui-signals.js';
import {choosing, shownMode} from './mode.js';
import {activePack} from '../map/offline-source.js';
import {osmData} from '../map/map-state.js';
import {inBox} from '../core/offline/places.js';
import {coverageOf} from '../features/offline-search.js';
import {toast} from '../core/dom.js';

/** Points d'entrée chargés à la demande par le démarrage (une seule entrée dynamique : le morceau reste d'un seul tenant) */
export {deactivatePack, importAndKeep, initOfflineMaps, restoreLast} from '../features/offline-maps.js';

const date = (iso: string) => { try { return new Date(iso).toLocaleDateString('fr-FR', {day: 'numeric', month: 'short', year: 'numeric'}); } catch { return ''; } };

function SaveForm() {
  const d = draft.value, j = job.value; if (!d) return null;
  const running = j.phase === 'running', est = d.tileBytes;
  return <div class="perf-confirm" id="offline-form" role="group" aria-label="Enregistrer la zone de la carte">
    <label class="hint" for="offline-name">Nom de la carte</label>
    <input type="text" id="offline-name" class="grow" maxLength={80} value={d.name} disabled={running} autocomplete="off" onInput={e => patchDraft({name: (e.currentTarget as HTMLInputElement).value})} />
    <p class="hint mt8">Zone : environ {d.km.w.toFixed(1).replace('.', ',')} × {d.km.h.toFixed(1).replace('.', ',')} km (le cadre de l'affiche et 15 % de marge ; recadrez la carte pour la changer).</p>
    <label class="tog">Objets de la carte (GeoJSON, léger)<input type="checkbox" id="offline-objects" checked={d.objects && d.windows > 0} disabled={running || d.windows === 0} onChange={e => patchDraft({objects: (e.currentTarget as HTMLInputElement).checked})} /></label>
    <p class="hint">{d.windows === 0 ? 'Zone trop grande pour lire les objets : rapprochez la carte.' : 'Routes, eau, parcs, bâtiments et noms, relus par le moteur « Fichier ». Géométries simplifiées (tuiles vectorielles).'}</p>
    <label class="tog">Paquet de tuiles (PMTiles, rendu GPU)<input type="checkbox" id="offline-tiles" checked={d.tiles && d.level !== 'refuse'} disabled={running || d.level === 'refuse'} onChange={e => patchDraft({tiles: (e.currentTarget as HTMLInputElement).checked})} /></label>
    <p class="hint" id="offline-tiles-hint">{d.level === 'refuse' ? d.why : `${d.tileCount.toLocaleString('fr-FR')} tuiles, environ ${sizeText(est)}. Lues par le moteur « Vectoriel GPU » sans réseau, rendu identique à l'écran.`}
      {d.level === 'warn' && <b> Téléchargement important : préférez le Wi‑Fi.</b>}</p>
    <p class="hint">Le téléchargement des tuiles sollicite les serveurs gratuits d'OpenFreeMap (quatre requêtes à la fois) et demande l'accord aux services de carte.</p>
    {running && <div role="status" aria-live="polite"><p>{j.text}</p><progress max={j.total || 1} value={j.done} aria-label="Avancement de l'enregistrement" /></div>}
    {j.phase === 'failed' && <p class="hint err" role="alert">{j.text}</p>}
    {d.resume && !running && <p class="hint">Une partie des tuiles est déjà reçue : « Reprendre » ne retélécharge que le reste. <button type="button" class="lnk" onClick={discardPartial}>Repartir de zéro</button></p>}
    <div class="row">
      {!running && <button class="btn pri grow" id="offline-go" type="button" disabled={!canSave(d) || !d.name.trim()} onClick={() => { void runSave(); }}>{d.resume || j.phase === 'failed' ? 'Reprendre' : 'Enregistrer'}</button>}
      {running && <button class="btn grow" id="offline-cancel" type="button" onClick={cancelSave}>Annuler le téléchargement</button>}
      {!running && <button class="btn grow" id="offline-close" type="button" onClick={closeSave}>Fermer</button>}
    </div>
  </div>;
}

function Item({m}: {m: MapRecord}) {
  const [mode, setMode] = useState<'' | 'rename' | 'delete'>(''), [name, setName] = useState(m.name);
  const active = activeMapId.value === m.id, km = bboxKm({w: m.bbox[0], s: m.bbox[1], e: m.bbox[2], n: m.bbox[3]});
  const dl = (k: MapKind, label: string) => <span class="row"><button class="btn sm" type="button" data-dl={k} aria-label={`Télécharger ${label} de « ${m.name} »`} onClick={() => { void downloadMap(m.id, k); }}>⤓ {label}</button>
    {canShareFiles() && <button class="btn sm" type="button" data-share={k} aria-label={`Partager ${label} de « ${m.name} »`} onClick={() => { void shareMap(m.id, k); }}>Partager</button>}</span>;
  return <li data-map={m.id}>
    <div class="row"><span class="grow"><b>{m.name}</b>{active && <span class="ok"> · carte GPU active</span>}<br />
      <small>{date(m.savedAt)} · {km.w.toFixed(1).replace('.', ',')} × {km.h.toFixed(1).replace('.', ',')} km{m.objects ? ` · objets ${sizeText(m.objects.bytes)}` : ''}{m.tiles ? ` · tuiles ${sizeText(m.tiles.bytes)}` : ''}</small></span></div>
    {mode === '' && <div class="row">
      {m.objects && <button class="btn sm" type="button" data-use={m.id} onClick={async () => { if (await useObjects(m.id)) closeDialog('prefs'); }}>Utiliser (moteur Fichier)</button>}
      {m.tiles && (active
        ? <button class="btn sm" type="button" data-pack-off={m.id} onClick={deactivatePack}>Désactiver la carte GPU hors ligne</button>
        : <button class="btn sm" type="button" data-pack-on={m.id} onClick={async () => { if (await activatePack(m.id)) { setEngine('maplibre', true); closeDialog('prefs'); } }}>Activer pour la carte GPU</button>)}
      {m.objects && dl('objects', m.objects.format === 'osm' ? 'le fichier OSM' : 'les objets')}{m.tiles && dl('tiles', 'les tuiles')}
      <button class="btn sm" type="button" data-rename={m.id} onClick={() => { setName(m.name); setMode('rename'); }}>Renommer</button>
      <button class="btn sm" type="button" data-delete={m.id} onClick={() => setMode('delete')}>Supprimer</button></div>}
    {mode === 'rename' && <div class="row"><input type="text" class="grow" maxLength={80} value={name} aria-label={`Nouveau nom de « ${m.name} »`} onInput={e => setName((e.currentTarget as HTMLInputElement).value)} />
      <button class="btn sm pri" type="button" onClick={async () => { await rename(m.id, name); setMode(''); }}>Valider</button><button class="btn sm" type="button" onClick={() => setMode('')}>Annuler</button></div>}
    {mode === 'delete' && <div class="row"><span class="grow">Supprimer « {m.name} » de cet appareil ?</span>
      <button class="btn sm pri" type="button" data-delete-yes={m.id} onClick={() => { void remove(m.id); }}>Supprimer</button><button class="btn sm" type="button" onClick={() => setMode('')}>Garder</button></div>}
  </li>;
}

/** Contenu de la section « Cartes hors ligne » des Préférences */
export function OfflinePanel() {
  useEffect(() => { void initOfflineMaps(); }, []);
  const list = maps.value, use = storageUse.value, d = draft.value;
  return <div id="offline-maps">
    <p class="hint">Gardez une zone sur l'appareil pour travailler sans réseau, et rechargez-la quand vous voulez : <b>objets</b> (fichier léger pour le moteur « Fichier ») et/ou <b>tuiles</b> (carte « Vectoriel GPU » sans réseau). Les fichiers se téléchargent aussi sur l'appareil.</p>
    {!d && <button class="btn pri wide" id="btn-offline-save" type="button" onClick={openSave}>Enregistrer la zone de la carte…</button>}
    <SaveForm />
    {activeMapId.value && <p class="hint" id="offline-active">La carte GPU lit une carte hors ligne : aucune requête réseau, et la carte reste vide hors de sa zone. <button type="button" class="lnk" onClick={deactivatePack}>Revenir à OpenFreeMap</button></p>}
    {list.length > 0 ? <ul class="perf-hist" id="offline-list" aria-label="Cartes gardées sur cet appareil">{list.map(m => <Item key={m.id} m={m} />)}</ul>
      : <p class="hint" id="offline-empty">Aucune carte gardée. Une carte importée dans le moteur « Fichier » est gardée ici automatiquement.</p>}
    {!persistent.value && <p class="hint err" role="status">Stockage du navigateur indisponible : les cartes ne sont gardées que pendant cette visite. Téléchargez les fichiers pour les conserver.</p>}
    {use && <p class="hint" id="offline-usage">Espace du navigateur : {sizeText(use.used)} utilisés sur {sizeText(use.quota)} disponibles.</p>}
    <p class="hint">Pour ajouter une carte reçue d'ailleurs : « Importer un fichier de données » (moteur « Fichier » : .osm, JSON OSM, GeoJSON ; archive de tuiles : .pmtiles). Données © contributeurs OpenStreetMap (ODbL), tuiles OpenFreeMap © OpenMapTiles.</p>
  </div>;
}

/** Sous le sélecteur de mode des Préférences : les cartes gardées utilisables dans le mode hors ligne choisi */
export function ModeList() {
  useEffect(() => { void initOfflineMaps(); }, []);
  const file = shownMode() === 'file', list = maps.value.filter(m => file ? m.objects : m.tiles), act = activeMapId.value;
  const none = file
    ? 'Aucune carte à objets gardée : importez un fichier ci-dessous, ou enregistrez la zone de la carte en ligne (« Cartes hors ligne »).'
    : 'Aucune carte à tuiles gardée : enregistrez la zone de la carte en ligne (« Cartes hors ligne »), ou importez une archive .pmtiles.';
  return <div id="mode-list">
    {choosing.value && list.length > 0 && <p class="hint" role="status">Choisissez la carte gardée à utiliser :</p>}
    {list.length === 0 ? <p class="hint" id="mode-none">{none}</p> : <ul class="perf-hist" id="mode-maps" aria-label={file ? 'Cartes à objets gardées' : 'Cartes à tuiles gardées'}>
      {list.map(m => <li key={m.id} data-mode-map={m.id}><div class="row"><span class="grow"><b>{m.name}</b><br /><small>{date(m.savedAt)}{file ? ` · ${m.objects!.count.toLocaleString('fr-FR')} objets` : ` · ${sizeText(m.tiles!.bytes)}`}</small></span>
        {!file && act === m.id ? <span class="ok">Utilisée</span>
          : <button class="btn sm" type="button" data-mode-use={m.id} onClick={async () => { if (file ? await useObjects(m.id) : await activatePack(m.id)) { choosing.value = false; if (!file) setEngine('maplibre', true); } }}>Utiliser</button>}</div></li>)}
    </ul>}
  </div>;
}

/** Hors ligne, un lieu choisi qui n'est pas couvert par la carte chargée : la carte gardée qui le contient est chargée (tuiles pour la carte GPU, objets pour le moteur Fichier ;
 *  à défaut l'autre sorte, et le mode suit). Sans carte gardée pour ce lieu, rien ne change : la ligne de disponibilité du lieu le dit. */
export async function ensureMapFor(lat: number, lon: number): Promise<void> {
  const file = engineView.value === 'file', pack = activePack(), e = osmData?.extent;
  if (file ? !!e && inBox([e.w, e.s, e.e, e.n], lat, lon) : !!pack && inBox(pack.bounds, lat, lon)) return;
  const [cov] = await coverageOf([{lat, lon}]); if (!cov?.length) return;
  const m = (file ? cov.find(x => x.objects) ?? cov.find(x => x.tiles) : cov.find(x => x.tiles) ?? cov.find(x => x.objects))!;
  const useTiles = file ? !m.objects : !!m.tiles;
  if (useTiles ? await activatePack(m.id) : await useObjects(m.id)) { choosing.value = false; setEngine(useTiles ? 'maplibre' : 'file', true); toast(`Carte « ${m.name} » chargée pour ce lieu`); }
}
