/* City Map Studio — Recherche d'un lieu, position et pose du repère (étape Le lieu, #126) : champ de recherche, résultats (état dans
 * `searchView`, src/ui/panel-search.ts), « Ma position actuelle », « Placer le repère sur la carte », « Au centre », coordonnées. */
import {useEffect, useMemo, useRef, useState} from 'preact/hooks';
import {doc} from '../core/doc/state.js';
import {envWarning} from '../core/ui-signals.js';
import {geocoder} from '../services/geocoder.js';
import {setMarker} from '../features/places.js';
import {setPlacing} from '../core/port.js';
import {ui} from '../core/doc/state.js';
import {GPS} from './icons.js';
import {closeResults, geoBusy, locateMe, pickMarkerOnly, pickWithCity, search, searchView, type Found} from './panel-search.js';
import {markerDraft, placeMarkerFromInput} from './panel-coords.js';
import {placing} from './state.js';

function Result({it, id}: {it: Found; id: string}) {
  const {name: nm, display} = it, q = () => document.getElementById('q')?.focus({preventScroll: true});
  const rest = nm && display.startsWith(nm) ? display.slice(nm.length).replace(/^,\s*/, '') : display;
  const act = (fn: () => void) => (e: MouseEvent) => { fn(); if (e.detail === 0) q(); };   // activé au clavier : le focus revient au champ
  return <li class="res">
    <div class="t" id={id}>{nm && rest !== display ? <><b>{nm}</b><span class="sr-only">, </span><small>{rest}</small></> : display}</div>
    <div class="row">
      <button type="button" class="btn sm" aria-describedby={id} onClick={act(() => pickWithCity(it))}>Carte + repère</button>
      <button type="button" class="btn sm" aria-describedby={id} onClick={act(() => pickMarkerOnly(it))}>Repère seul</button></div>
  </li>;
}

export function PlaceSearch() {
  const v = searchView.value, [text, setText] = useState(''), list = useRef<HTMLUListElement>(null);
  const submit = useMemo(() => geocoder.debounceSubmit((x: string) => { void search(x); }, 300), []);
  useEffect(() => { if (v.focus) list.current?.querySelector('button')?.focus(); }, [v.focus]);
  const warn = envWarning.value;
  return <>
    <div class="warn" id="envWarn" hidden={!warn}>{warn && <><b>{warn[0]}</b>{' ' + warn[1]}</>}</div>
    <h3>Rechercher une adresse ou une ville</h3>
    <form class="row" id="searchForm" autocomplete="off" onSubmit={e => { e.preventDefault(); if (!text.trim()) { document.getElementById('q')?.focus(); return; } submit(text); }}>
      <input class="grow" type="search" id="q" placeholder="Ex. : Château de Blois" enterkeyhint="search" aria-label="Adresse ou ville" value={text} onInput={e => setText((e.currentTarget as HTMLInputElement).value)} />
      <button class="btn" type="submit" disabled={v.busy}>Chercher</button>
    </form>
    {'geolocation' in navigator && <button class="btn wide mt8" id="bGeo" type="button" disabled={geoBusy.value} onClick={locateMe}>{GPS}Ma position actuelle</button>}
    <ul class="results" id="results" aria-label="Résultats de la recherche" aria-busy={v.busy ? 'true' : undefined} ref={list}
      onKeyDown={e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeResults(); document.getElementById('q')?.focus(); } }}>
      {v.msg && <li class="msg">{v.msg}</li>}
      {v.items.map((it, i) => <Result key={it.key + i} it={it} id={`res-${i}`} />)}
    </ul>
    <p class="sr-only" id="resultsStatus" role="status" aria-live="polite">{v.status}</p>
  </>;
}

/** Lieu de rencontre : poser le repère sur la carte, au centre, ou par ses coordonnées */
export function MarkerCommands() {
  const on = placing.value, draft = markerDraft.value;
  return <>
    <p class="hint pureillus">Affiche illustrée : le lieu donne le titre, les coordonnées inscrites et les pistes du prompt (aucune carte n'est affichée).</p>
    <div class="row mt8 maponly">
      <button class={'btn grow' + (on ? ' on' : '')} id="bPlace2" type="button" onClick={() => setPlacing(!ui.placing)}>Placer le repère sur la carte</button>
      <button class="btn" id="bMarkerCenter" type="button" onClick={() => setMarker(doc.places.center.lat, doc.places.center.lon)}>Au centre</button>
    </div>
    <form class="row mt8" id="markerForm" autocomplete="off" onSubmit={e => { e.preventDefault(); placeMarkerFromInput(draft); }}>
      <input class="grow" type="text" id="markerIn" inputmode="text" enterkeyhint="done" aria-label="Coordonnées du lieu de rencontre" placeholder="Coordonnées : 47.5861, 1.3359"
        value={draft} onInput={e => { markerDraft.value = (e.currentTarget as HTMLInputElement).value; }} />
      <button class="btn" type="submit">Placer</button>
    </form>
    <p class="hint">Décimal (47.5861, 1.3359 · 47,5861 ; 1,3359), DMS (47° 35′ 10″ N, 1° 20′ 09″ E) ou lien Google Maps / OpenStreetMap. La carte se recentre si le point sort du cadre.</p>
  </>;
}
