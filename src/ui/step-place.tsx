/* City Map Studio — Étape 2 · Le lieu : « Où cela s'est-il passé ? » (Horizon 2, lot 2, #126).
 * Essentiel : recherche, position, villes, lieu de rencontre, cadrage (zoom), style du repère.
 * Plus de réglages : lieux multiples, itinéraire (GPX, prompt IA), ciel du jour J.
 * Réactif (déduit du document, signals par partie) : lieu édité (Deux lieux), zoom, remplissage, taille et opacité du repère,
 * numérotation et liaison des lieux, légendes, ciel du jour J, affichage de l'itinéraire.
 * Hébergé (balisage posé une seule fois, rempli par les modules existants qui gardent leurs identifiants) : recherche et résultats,
 * villes, texte et pose du repère, cartes et couleurs du repère, liste des lieux, import de l'itinéraire et prompt IA. */
import {Component, render, type ComponentChildren} from 'preact';
import {doc} from '../core/doc/state.js';
import {parts, revision, update} from '../core/doc/store.js';
import {toast} from '../core/dom.js';
import {fitRoute} from '../features/gpx.js';
import {setLayout} from '../features/presets.js';
import {goTo} from '../features/places.js';
import {PRESETS} from '../content/config.js';
import {dms} from '../core/geo/geo.js';
import {setOsmData} from '../map/map-state.js';
import {nearestPlace, knownPlaces, type NearPlace} from './panel-coords.js';
import {saveState} from '../storage/documents.js';
import {changed, drawUnder, redrawAll, setActivePlace} from '../view/preview.js';
import {MoreSettings} from './components/section.js';
import {Segmented} from './components/segmented.js';
import {Slider} from './components/slider.js';
import {Toggle} from './components/toggle.js';
import {setField} from './field.js';
import {moreActive} from './more-sections.js';
import {setZoom, syncInputs} from './panel.js';

/** Balisage hébergé : rendu une seule fois ; les modules impératifs y écrivent par identifiant, sans que Preact y touche */
class Once extends Component<{children?: ComponentChildren}> { shouldComponentUpdate() { return false; } render() { return this.props.children; } }
const hosted = (jsx: ComponentChildren) => () => <Once>{jsx}</Once>;

const TZ = [['auto', 'Celui de cet appareil'], ...Array.from({length: 53}, (_, i) => {
  const m = -720 + 30 * i, h = Math.trunc(Math.abs(m) / 60), mi = Math.abs(m) % 60;
  return [String(m), `UTC${m < 0 ? '−' : '+'}${h}${mi ? ':' + String(mi).padStart(2, '0') : ''}`];
})];
const GPS = <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="6" fill="none" stroke="currentColor" stroke-width="1.8" /><circle cx="10" cy="10" r="2.2" fill="currentColor" /><path d="M10 1.5v3M10 15.5v3M1.5 10h3M15.5 10h3" stroke="currentColor" stroke-width="1.8" /></svg>;
const CLIP = <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="3" width="10" height="11.5" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.6" /><path d="M6 3V2h4v1" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" /></svg>;
const COPY = <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><rect x="5" y="5" width="9" height="9" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.6" /><path d="M11 5V3.5A1.5 1.5 0 0 0 9.5 2h-6A1.5 1.5 0 0 0 2 3.5v6A1.5 1.5 0 0 0 3.5 11H5" fill="none" stroke="currentColor" stroke-width="1.6" /></svg>;

const SearchBlock = hosted(<>
  <div class="warn" id="envWarn" hidden></div>
  <h3>Rechercher une adresse ou une ville</h3>
  <form class="row" id="searchForm" autocomplete="off">
    <input class="grow" type="search" id="q" placeholder="Ex. : Château de Blois" enterkeyhint="search" aria-label="Adresse ou ville" />
    <button class="btn" type="submit">Chercher</button>
  </form>
  <button class="btn wide mt8" id="bGeo" type="button" hidden>{GPS}Ma position actuelle</button>
  <ul class="results" id="results" aria-label="Résultats de la recherche"></ul>
  <p class="sr-only" id="resultsStatus" role="status" aria-live="polite"></p>
</>);
const MarkerCommands = hosted(<>
  <p class="hint pureillus">Affiche illustrée : le lieu donne le titre, les coordonnées inscrites et les pistes du prompt (aucune carte n'est affichée).</p>
  <div class="row mt8 maponly">
    <button class="btn grow" id="bPlace2" type="button">Placer le repère sur la carte</button>
    <button class="btn" id="bMarkerCenter" type="button">Au centre</button>
  </div>
  <form class="row mt8" id="markerForm" autocomplete="off">
    <input class="grow" type="text" id="markerIn" inputmode="text" enterkeyhint="done" aria-label="Coordonnées du lieu de rencontre" placeholder="Coordonnées : 47.5861, 1.3359" />
    <button class="btn" type="submit">Placer</button>
  </form>
  <p class="hint">Décimal (47.5861, 1.3359 · 47,5861 ; 1,3359), DMS (47° 35′ 10″ N, 1° 20′ 09″ E) ou lien Google Maps / OpenStreetMap. La carte se recentre si le point sort du cadre.</p>
</>);

/** Ville affichée ou lieu de rencontre : nom de la ville connue la plus proche, puis les coordonnées */
function Where({id, pt, sub}: {id: string; pt: {lat: number; lon: number}; sub: (p: NearPlace) => string}) {
  const p = nearestPlace(pt);
  return <div class="cur" id={id}><b>{p ? p.name : 'Autre lieu'}</b><span class="sr-only">, </span><small>{p ? sub(p) : 'Hors des villes proposées'}</small>
    <span class="mono">{`${dms(pt.lat, 'N', 'S')}  ·  ${dms(pt.lon, 'E', 'W')}`}</span></div>;
}
/** Villes proposées (un toucher pose le repère, remplit titre et sous-titre et recadre la carte) et lieu de rencontre */
function Cities() {
  const pl = parts.places.value; knownPlaces.value;
  const city = nearestPlace(pl.center);
  return <>
    <h3>Villes</h3>
    <Where id="cityTxt" pt={pl.center} sub={p => p.sub || 'Ville choisie'} />
    <div class="chips" id="presets">
      {PRESETS.map(p => <button type="button" class={'chip' + (city && city.preset === p ? ' on' : '')} aria-pressed={!!city && city.preset === p} key={p[0]}
        onClick={() => { const [, lat, lon, z, title, sub] = p;
          update(s => (s.places.marker = {lat, lon})); update(s => (s.texts.title = title)); update(s => (s.texts.subtitle = sub));
          syncInputs(); setOsmData(null); goTo(lat, lon, z); redrawAll(); }}>{p[0]}</button>)}
    </div>
    <h3>Lieu de rencontre</h3>
    <Where id="markerTxt" pt={pl.marker} sub={p => city && p.name === city.name ? 'Dans la ville affichée' : 'Hors de la ville affichée'} />
  </>;
}

const MarkerCards = hosted(<>
  <div class="marks cards" id="marks" role="group" aria-label="Styles de repère"></div>
</>);
const MarkerColors = hosted(<>
  <h3>Couleur</h3>
  <div class="row">
    <div class="chips grow" id="mColors"></div>
    <input type="color" id="mColor" aria-label="Couleur personnalisée du repère" />
  </div>
</>);
const PlacesList = hosted(<>
  <div id="mList" class="plist"></div>
  <button class="btn wide mt6" type="button" id="bAddPlace">+ Ajouter un lieu</button>
</>);

const RouteImport = hosted(<>
  <h3 id="hRoute">Itinéraire</h3>
  <label class="btn wide">Importer un tracé GPX<input type="file" id="gpxIn" accept=".gpx,application/gpx+xml,application/xml,text/xml" hidden /></label>
  <div class="row mt8"><button class="btn grow" type="button" id="bGpxPaste" hidden>{CLIP}Coller le GPX</button></div>
  <textarea id="gpxText" class="prompt gpxtext mt8" rows={3} spellcheck={false} aria-label="GPX à coller (texte)" placeholder="… ou collez ici le GPX, ou toute la réponse de l'IA"></textarea>
  <button class="btn wide mt6" type="button" id="bGpxImport">Importer le GPX collé</button>
  <p class="hint" id="routeWarn" role="status" hidden></p>
  <details class="adv" id="routeAi">
    <summary><span>Préparer l'itinéraire avec une IA</span><small>pas de GPX ? décrivez les étapes</small></summary>
    <p class="hint">L'application rédige le prompt ; collez-le dans ChatGPT ou Gemini, validez les étapes, puis rapportez le GPX (Coller le GPX).</p>
    <h3>Type de parcours</h3>
    <div class="seg wrap" id="rpKind" role="group" aria-label="Type de parcours"></div>
    <h3>Étapes</h3>
    <div id="rpPlaces" class="plist" role="group" aria-label="Lieux de l'affiche à reprendre comme étapes"></div>
    <textarea id="rpExtra" class="prompt gpxtext plain mt8" rows={2} maxLength={400} aria-label="Autres étapes souhaitées" placeholder="Pont des Arts, puis le Marais, dîner rue…"></textarea>
    <h3>Parcours</h3>
    <div class="seg" id="rpLoop" role="group" aria-label="Boucle ou aller simple"><button data-v="0" type="button">Aller simple</button><button data-v="1" type="button">Boucle</button></div>
    <h3>Langue du prompt</h3>
    <div class="seg" id="rpLang" role="group" aria-label="Langue du prompt d'itinéraire"><button data-v="fr" type="button">Français</button><button data-v="en" type="button">English</button></div>
    <h3><label for="routePromptOut">Prompt</label></h3>
    <textarea id="routePromptOut" class="prompt" readonly rows={8}></textarea>
    <button class="btn pri wide mt8" id="bCopyRoute" type="button">{COPY}Copier le prompt</button>
    <p class="hint">Les tracés des IA restent approximatifs. Pour un tracé exact, préférez un calculateur d'itinéraire qui exporte un GPX (par exemple Komoot, Visorando, OpenRouteService, BRouter ou uMap), puis « Importer un tracé GPX ».</p>
  </details>
</>);

/** Lieu édité (gabarit Deux lieux) */
function EditedPlace() {
  const active = parts.places.value.active || 0;
  return <div id="placeBox" hidden={parts.style.value.layout !== 'diptych'}>
    <h3>Lieu édité</h3>
    <Segmented id="placeSeg" label="Lieu édité" value={String(active) as '0' | '1'} onChange={v => setActivePlace(+v)} options={[{value: '0', label: 'Lieu 1'}, {value: '1', label: 'Lieu 2'}]} />
    <p class="hint">Gabarit « Deux lieux » : la recherche, le repère et le cadrage s'appliquent au lieu choisi. Touchez aussi l'autre carte de l'affiche pour passer d'un lieu à l'autre.</p>
  </div>;
}

/** Note « Sans effet… » avec son bouton (règle des réglages dépendants, § 6.1 du dossier technique) */
function DepNote({text, label, onClick}: {text: string; label: string; onClick: () => void}) {
  return <p class="depnote"><span>{text} </span><button type="button" class="lnk" onClick={onClick}>{label}</button></p>;
}

/** Itinéraire importé : affichage, style du tracé, cadrage, retrait */
function RouteBox() {
  const route = parts.places.value.route, rs = parts.style.value.routeStyle, shown = route?.show !== false;
  const note = parts.style.value.layout === 'diptych' && !!route?.pts?.length && shown;
  return <div id="routeBox" hidden={!route}>
    <p class="hint" id="routeInfo">{route ? `${route.name || 'Itinéraire'} · ${route.pts.length} points` : ''}</p>
    <Toggle id="routeShow" label="Afficher l'itinéraire" checked={shown}
      onChange={v => { if (doc.places.route) { update(s => (s.places.route!.show = v)); changed(); } }} />
    {note && <DepNote text="Le gabarit « Deux lieux » n'affiche pas l'itinéraire." label="Passer au gabarit Souvenir" onClick={() => setLayout('souvenir')} />}
    {shown && <>
      <Segmented id="routeColor" label="Couleur de l'itinéraire" value={rs.color} onChange={v => { update(s => (s.style.routeStyle.color = v)); changed(); }}
        options={[{value: 'marker', label: 'Couleur du repère'}, {value: 'road-major', label: 'Rues'}, {value: 'frame', label: 'Filets'}]} />
      <Slider id="routeW" outId="oRouteW" label="Épaisseur" min={0.5} max={3} step={0.25} value={rs.width} format={v => '× ' + v}
        onInput={v => { update(s => (s.style.routeStyle.width = v)); changed(); }} />
      <Toggle id="routeDash" label="Pointillés" checked={!!rs.dash} onChange={v => { update(s => (s.style.routeStyle.dash = v)); changed(); }} />
    </>}
    <div class="row mt8"><button class="btn grow" type="button" id="bFitRoute" onClick={fitRoute}>Cadrer sur l'itinéraire</button>
      <button class="btn" type="button" id="bDelRoute" onClick={() => { update(s => (s.places.route = null)); changed(); toast('Itinéraire retiré · « Annuler » pour le retrouver'); }}>Retirer</button></div>
  </div>;
}

/** Ciel du jour J (gabarit Ciel) : date, heure, fuseau et options */
function SkyBox() {
  const sky = parts.places.value.sky, opt = parts.style.value.sky as Record<string, boolean>;
  const skyField = (k: string, v: boolean) => { update(s => { (s.style.sky as Record<string, boolean>)[k] = v; }); drawUnder(); saveState(); };
  return <div class="layoutonly"><div id="skyBox" hidden={parts.style.value.layout !== 'sky'}>
    <h3 id="hSky">Ciel du jour J</h3>
    <p class="hint">Les étoiles visibles au-dessus du repère, à la date et à l'heure choisies.</p>
    <label class="f" for="skyWhen">Date et heure (heure locale du lieu)</label>
    <input type="datetime-local" id="skyWhen" class="dt" value={sky.when} onChange={e => { update(s => (s.places.sky.when = (e.currentTarget as HTMLInputElement).value)); drawUnder(); saveState(); }} />
    <label class="f" for="skyTz">Fuseau horaire du lieu</label>
    <select id="skyTz" class="sel" value={String(sky.tz)}
      onChange={e => { const v = (e.currentTarget as HTMLSelectElement).value; update(s => (s.places.sky.tz = v === 'auto' ? 'auto' : +v)); drawUnder(); saveState(); }}>
      {TZ.map(([v, n]) => <option value={v} key={v}>{n}</option>)}
    </select>
    {([['lines', 'Constellations'], ['grid', 'Grille de repérage'], ['moon', 'Lune et sa phase'], ['planets', 'Planètes visibles'], ['milky', 'Voie lactée']] as const).map(([k, n]) =>
      <Toggle key={k} dataK={`style.sky.${k}`} label={n} checked={!!opt[k]} onChange={v => skyField(k, v)} />)}
  </div></div>;
}

/** Plusieurs lieux : numérotation et liaison, seulement avec au moins deux lieux sur une même carte */
function MultiToggles() {
  const pl = parts.places.value, extras = (pl.markers2 || []).length > 0 && parts.style.value.layout !== 'diptych';
  return <>
    <p class="hint" id="placesHint" hidden={parts.style.value.layout !== 'diptych'}>Le gabarit « Deux lieux » n'affiche qu'un repère par carte.</p>
    {extras && <>
      <Toggle dataK="places.numbered" label="Numéroter les lieux (légende sous la carte)" checked={!!pl.numbered} onChange={v => setField('places.numbered', v)} />
      <Toggle dataK="places.linkMarkers" label="Relier les lieux par un trait" checked={!!pl.linkMarkers} onChange={v => setField('places.linkMarkers', v)} />
    </>}
  </>;
}

export function StepPlace() {
  const pl = parts.places.value, st = parts.style.value;
  revision.value;
  return <>
    <h2 class="sec step-head" id="hPlace">Le lieu <small>Où cela s’est-il passé ?</small></h2>
    <EditedPlace />
    <SearchBlock />
    <Cities />
    <MarkerCommands />
    <h3 class="maponly">Cadrage</h3>
    <Slider class="maponly" id="zoom" outId="oZoom" label="Zoom" min={10} max={18} step={0.1} value={pl.zoom} format={v => v.toFixed(1)} onInput={setZoom} />
    <div class="maponly" id="markerSection">
      <h3 id="hMarker">Style du repère</h3>
      <MarkerCards />
      <Segmented id="fillSeg" label="Remplissage du repère" value={st.markerFill ? '1' : '0'} onChange={v => { update(s => (s.style.markerFill = v === '1')); changed({cards: true}); }}
        options={[{value: '1', label: 'Plein'}, {value: '0', label: 'Contour'}]} />
      <Slider id="sMSize" outId="oMSize" dataK="style.markerSize" label="Taille" min={10} max={300} step={5} value={st.markerSize} format={v => v + ' %'} onInput={v => setField('style.markerSize', v)} />
      <Slider id="sMOp" outId="oMOp" dataK="style.markerOpacity" label="Opacité" min={0.2} max={1} step={0.05} value={st.markerOpacity} format={v => Math.round(v * 100) + ' %'} onInput={v => setField('style.markerOpacity', v)} />
      <MarkerColors />
    </div>
    <MoreSettings step="place" detail="lieux multiples, itinéraire, ciel du jour J" forceOpen={moreActive('place')}>
      <div class="maponly" id="multiSection">
        <h3 id="hPlaces">Plusieurs lieux</h3>
        <p class="hint">Jusqu'à trois lieux sur la même carte : rencontre, mariage, maison…</p>
        <MultiToggles />
        <PlacesList />
      </div>
      <div id="labelsBox" hidden={st.layout !== 'diptych'}>
        <p class="sublbl">Deux lieux</p>
        <label class="f" for="label1In">Légende du lieu 1</label><input type="text" id="label1In" data-k="texts.label1" value={parts.texts.value.label1} onInput={e => setField('texts.label1', (e.currentTarget as HTMLInputElement).value)} />
        <label class="f" for="label2In">Légende du lieu 2</label><input type="text" id="label2In" data-k="texts.label2" value={parts.texts.value.label2} onInput={e => setField('texts.label2', (e.currentTarget as HTMLInputElement).value)} />
      </div>
      <div class="maponly" id="routeSection">
        <RouteImport />
        <RouteBox />
      </div>
      <SkyBox />
    </MoreSettings>
  </>;
}

/** Monte l'étape dans `#place-root` */
export function mountPlace(): void { render(<StepPlace />, document.getElementById('place-root')!); }
