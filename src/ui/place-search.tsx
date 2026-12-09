/* City Map Studio — Recherche d'un lieu, position et pose du repère (étape Le lieu, #126) : champ de recherche, résultats (état dans
 * `searchView`, src/ui/panel-search.ts), « Ma position actuelle », « Placer le repère sur la carte », « Au centre », coordonnées. */
import {useEffect, useMemo, useRef, useState} from 'preact/hooks';
import {doc} from '../core/doc/state.js';
import {envWarning} from '../core/ui-signals.js';
import {geocoder} from '../services/geocoder.js';
import {setMarker} from '../features/places.js';
import {openDialog, setPlacing} from '../core/port.js';
import {ui} from '../core/doc/state.js';
import {GPS} from './icons.js';
import {closeResults, geoBusy, isOffline, locateMe, pickMarkerOnly, pickWithCity, search, searchOnline, searchView, type Found} from './panel-search.js';
import {on} from '../core/events.js';
import {engineView, mapsRev, packView} from '../core/ui-signals.js';
import {signal} from '@preact/signals';
import {markerDraft, placeMarkerFromInput} from './panel-coords.js';

function Result({it, id}: {it: Found; id: string}) {
  const {name: nm, display} = it, q = () => document.getElementById('q')?.focus({preventScroll: true});
  const rest = nm && display.startsWith(nm) ? display.slice(nm.length).replace(/^,\s*/, '') : display;
  const act = (fn: () => void) => (e: MouseEvent) => { fn(); if (e.detail === 0) q(); };   // activé au clavier : le focus revient au champ
  return <li class="res">
    <div class="t" id={id}>{nm && rest !== display ? <><b>{nm}</b><span class="sr-only">, </span><small>{rest}</small></> : display}</div>
    {it.maps && <div class={'hint' + (it.maps.length ? ' ok' : '')} data-cover>{it.maps.length ? `Carte gardée : ${it.maps.join(', ')}` : 'Pas de carte gardée pour ce lieu'}</div>}
    <div class="row">
      <button type="button" class="btn sm" aria-describedby={id} onClick={act(() => pickWithCity(it))}>Carte + repère</button>
      <button type="button" class="btn sm" aria-describedby={id} onClick={act(() => pickMarkerOnly(it))}>Repère seul</button></div>
  </li>;
}

/** Cartes gardées qui couvrent le centre de la vue : mise à jour au déplacement de la carte, au changement de mode et à l'enregistrement d'une carte */
const coverView = signal<{names: string[]; pack: boolean; objects: boolean; ready: boolean}>({names: [], pack: false, objects: false, ready: false});
let coverKey = '';
async function refreshCover() {
  const c = doc.places.center, key = c.lat.toFixed(4) + '/' + c.lon.toFixed(4) + '/' + (packView.value || '') + engineView.value + mapsRev.value;
  if (key === coverKey && coverView.peek().ready) return; coverKey = key;
  try {
    const [m] = await (await import('../features/offline-search.js')).coverageOf([{lat: c.lat, lon: c.lon}]);
    coverView.value = {names: m!.map(x => x.name), pack: m!.some(x => x.tiles), objects: m!.some(x => x.objects), ready: true};
  } catch { /* sans stockage : pas d'indication */ }
}
/** « Ce lieu est-il gardé hors ligne ? » : une ligne sous la recherche */
function OfflineCoverage() {
  useEffect(() => { void refreshCover(); const off = [on('state:saved', () => { void refreshCover(); }), on('state:synced', () => { void refreshCover(); })]; return () => off.forEach(f => f()); }, []);
  useEffect(() => { void refreshCover(); }, [engineView.value, packView.value, mapsRev.value]);
  const v = coverView.value; if (!v.ready) return null;
  const off = isOffline();
  return <p class={'hint' + ''} id="offline-cover" role="status">
    {v.names.length ? <><b>Gardé hors ligne</b> : {v.names.join(', ')} ({[v.pack && 'tuiles', v.objects && 'objets'].filter(Boolean).join(' + ')}).</>
      : off ? <><b>Aucune carte gardée pour ce lieu.</b> La carte restera vide : cherchez un autre lieu gardé, ou repassez en ligne. <button type="button" class="lnk" id="btn-cover-prefs" onClick={() => openDialog('prefs')}>Ouvrir les Préférences</button></>
      : <>Aucune carte gardée pour ce lieu. Enregistrez-la pour la retrouver sans réseau. <button type="button" class="lnk" id="btn-cover-prefs" onClick={() => openDialog('prefs')}>Ouvrir les Préférences</button></>}</p>;
}

export function PlaceSearch() {
  const v = searchView.value, [text, setText] = useState(''), list = useRef<HTMLUListElement>(null);
  const submit = useMemo(() => geocoder.debounceSubmit((x: string) => { void search(x); }, 300), []);
  useEffect(() => { if (v.focus) list.current?.querySelector('button')?.focus(); }, [v.focus]);
  const warn = envWarning.value;
  return <>
    <div class="warn" id="env-warn" hidden={!warn}>{warn && <><b>{warn[0]}</b>{' ' + warn[1]}</>}</div>
    <h3>Rechercher une adresse ou une ville</h3>
    <form class="row" id="search-form" autocomplete="off" onSubmit={e => { e.preventDefault(); if (!text.trim()) { document.getElementById('q')?.focus(); return; } submit(text); }}>
      <input class="grow" type="search" id="q" placeholder="Ex. : Château de Blois" enterkeyhint="search" aria-label="Adresse ou ville" value={text} onInput={e => setText((e.currentTarget as HTMLInputElement).value)} />
      <button class="btn" type="submit" disabled={v.busy}>Chercher</button>
    </form>
    {isOffline() && <p class="hint" id="search-offline-hint">Hors ligne : la recherche porte sur les lieux des cartes gardées, ou sur des coordonnées.</p>}
    <OfflineCoverage />
    {'geolocation' in navigator && <button class="btn wide mt8" id="btn-geo" type="button" disabled={geoBusy.value} onClick={locateMe}>{GPS}Ma position actuelle</button>}
    <ul class="results" id="results" aria-label="Résultats de la recherche" aria-busy={v.busy ? 'true' : undefined} ref={list}
      onKeyDown={e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeResults(); document.getElementById('q')?.focus(); } }}>
      {v.msg && <li class="msg">{v.msg}</li>}
      {v.items.map((it, i) => <Result key={it.key + i} it={it} id={`res-${i}`} />)}
      {v.offlineQ && !v.busy && <li class="msg"><button type="button" class="btn sm" id="btn-search-online" onClick={() => { void searchOnline(v.offlineQ); }}>Chercher « {v.offlineQ} » en ligne</button></li>}
    </ul>
    <p class="sr-only" id="results-status" role="status" aria-live="polite">{v.status}</p>
  </>;
}

/** Lieu de rencontre : poser le repère sur la carte, au centre, ou par ses coordonnées */
export function MarkerCommands() {
  const on = ui.placing, draft = markerDraft.value;
  return <>
    <p class="hint pureillus">Affiche illustrée : le lieu donne le titre, les coordonnées inscrites et les pistes du prompt (aucune carte n'est affichée).</p>
    <div class="row mt8 maponly">
      <button class={'btn grow' + (on ? ' on' : '')} id="btn-place2" type="button" onClick={() => setPlacing(!ui.placing)}>Placer le repère sur la carte</button>
      <button class="btn" id="btn-marker-center" type="button" onClick={() => setMarker(doc.places.center.lat, doc.places.center.lon)}>Au centre</button>
    </div>
    <form class="row mt8" id="marker-form" autocomplete="off" onSubmit={e => { e.preventDefault(); placeMarkerFromInput(draft); }}>
      <input class="grow" type="text" id="marker-in" inputmode="text" enterkeyhint="done" aria-label="Coordonnées du lieu de rencontre" placeholder="Coordonnées : 47.5861, 1.3359"
        value={draft} onInput={e => { markerDraft.value = (e.currentTarget as HTMLInputElement).value; }} />
      <button class="btn" type="submit">Placer</button>
    </form>
    <p class="hint">Décimal (47.5861, 1.3359 · 47,5861 ; 1,3359), DMS (47° 35′ 10″ N, 1° 20′ 09″ E) ou lien Google Maps / OpenStreetMap. La carte se recentre si le point sort du cadre.</p>
  </>;
}
