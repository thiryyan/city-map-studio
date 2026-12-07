/* City Map Studio — Étape 2 · Le lieu : « Où cela s'est-il passé ? » (Horizon 2, lot 2, #126).
 * Essentiel : recherche, position, villes, lieu de rencontre, cadrage (zoom), style du repère.
 * Plus de réglages : lieux multiples, itinéraire (GPX, prompt IA), ciel du jour J.
 * Réactif (déduit du document, signals par partie) : lieu édité (Deux lieux), zoom, remplissage, taille et opacité du repère,
 * numérotation et liaison des lieux, légendes, ciel du jour J, affichage de l'itinéraire.
 * Hébergé (balisage posé une seule fois, rempli par les modules existants qui gardent leurs identifiants) : recherche et résultats,
 * villes, texte et pose du repère, cartes et couleurs du repère, liste des lieux, import de l'itinéraire et prompt IA. */
import {emit} from '../core/events.js';
import {render} from 'preact';
import {doc} from '../core/doc/state.js';
import {FRIEZE_STYLES, FRIEZE_STYLE_LABELS, LOUPE_POS, LOUPE_POS_LABELS} from '../content/enums.js';
import {parts, revision, update} from '../core/doc/store.js';
import {toast} from '../core/dom.js';
import {fitRoute} from '../features/gpx.js';
import {setLayout} from '../features/presets.js';
import {goTo} from '../features/places.js';
import {MARKERS, PRESETS} from '../content/config.js';
import {dms} from '../core/geo/geo.js';
import {setOsmData} from '../map/map-state.js';
import {nearestPlace, knownPlaces, type NearPlace} from './panel-coords.js';
import {saveState} from '../storage/documents.js';
import {changed, drawUnder, redrawAll, setActivePlace} from '../view/preview.js';
import {Fold} from './components/section.js';
import {Segmented} from './components/segmented.js';
import {Slider} from './components/slider.js';
import {Toggle} from './components/toggle.js';
import {setField} from './field.js';
import {setZoom} from './panel.js';
import {MarkerCards, MarkerColors} from './look-pickers.js';
import {MarkerCommands, PlaceSearch} from './place-search.js';
import {PlacesList, RouteImport} from './route-panel.js';
import {DEFAULT_LAYOUT, layoutName, needsFrieze, needsPlace2, needsSky} from '../content/layouts/index.js';

/** Balisage hébergé : rendu une seule fois ; les modules impératifs y écrivent par identifiant, sans que Preact y touche */

const TZ = [['auto', 'Celui de cet appareil'], ...Array.from({length: 53}, (_, i) => {
  const m = -720 + 30 * i, h = Math.trunc(Math.abs(m) / 60), mi = Math.abs(m) % 60;
  return [String(m), `UTC${m < 0 ? '−' : '+'}${h}${mi ? ':' + String(mi).padStart(2, '0') : ''}`];
})];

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
  return <Fold id="fold-cities" headId="h-cities" title="Villes et cadrage" current={city ? city.name : 'Autre lieu'} defaultOpen>
    <h3>Villes</h3>
    <Where id="city-text" pt={pl.center} sub={p => p.sub || 'Ville choisie'} />
    <div class="chips" id="presets">
      {PRESETS.map(p => <button type="button" class={'chip' + (city && city.preset === p ? ' on' : '')} aria-pressed={!!city && city.preset === p} key={p[0]}
        onClick={() => { const [, lat, lon, z, title, sub] = p;
          update(s => (s.places.marker = {lat, lon})); update(s => (s.texts.title = title)); update(s => (s.texts.subtitle = sub));
          emit('state:synced'); setOsmData(null); goTo(lat, lon, z); redrawAll(); }}>{p[0]}</button>)}
    </div>
    <h3 class="maponly">Cadrage</h3>
    <Slider class="maponly" id="zoom" outId="out-zoom" label="Zoom" min={10} max={18} step={0.1} value={pl.zoom} format={v => v.toFixed(1)} onInput={setZoom} />
  </Fold>;
}
/** Lieu de rencontre : ville la plus proche, puis pose du repère (repliable) */
function Meeting() {
  const pl = parts.places.value; knownPlaces.value;
  const city = nearestPlace(pl.center);
  return <Fold id="fold-meeting" headId="h-meeting" title="Lieu de rencontre" current={nearestPlace(pl.marker)?.name ?? 'Autre lieu'} defaultOpen>
    <Where id="marker-text" pt={pl.marker} sub={p => city && p.name === city.name ? 'Dans la ville affichée' : 'Hors de la ville affichée'} />
    <MarkerCommands />
  </Fold>;
}



/** Lieu édité (gabarit Deux lieux) */
function EditedPlace() {
  const active = parts.places.value.active || 0;
  return <div id="place-box" hidden={!needsPlace2(parts.style.value.layout)}>
    <h3>Lieu édité</h3>
    <Segmented id="place-seg" label="Lieu édité" value={String(active) as '0' | '1'} onChange={v => setActivePlace(+v)} options={[{value: '0', label: 'Lieu 1'}, {value: '1', label: 'Lieu 2'}]} />
    <p class="hint">Gabarit « Deux lieux » : la recherche, le repère et le cadrage s'appliquent au lieu choisi. Touchez aussi l'autre carte de l'affiche pour passer d'un lieu à l'autre.</p>
  </div>;
}

/** Note « Sans effet… » avec son bouton (règle des réglages dépendants, § 6.1 du dossier technique) */
function DepNote({text, label, onClick}: {text: string; label: string; onClick: () => void}) {
  return <p class="depnote"><span>{text} </span><button type="button" class="lnk" onClick={onClick}>{label}</button></p>;
}

/** Ondes de distance (#187, lot 17) : cercles autour du repère principal ; nombre, distances et pointillés une fois les ondes affichées */
function Rings() {
  revision.value;
  const o = doc.style.rings, set = (f: (r: typeof o) => void) => { update(s => f(s.style.rings)); changed(); };
  return <Fold id="fold-rings" headId="h-rings" title="Ondes de distance" current={o.on ? o.count + ' ondes' : 'aucune'}>
    <Toggle id="rings-on" dataK="style.rings.on" label={'Cercles de distance autour du repère (500\u00a0m, 1\u00a0km…)'} checked={o.on} onChange={v => set(r => (r.on = v))} />
    {o.on && <>
      <Slider id="slider-rings" outId="out-rings" dataK="style.rings.count" label="Nombre d'ondes" min={1} max={6} step={1} value={o.count} format={v => String(v)} onInput={v => setField('style.rings.count', v)} />
      <Toggle id="rings-labels" dataK="style.rings.labels" label="Écrire les distances" checked={o.labels} onChange={v => set(r => (r.labels = v))} />
      <Toggle id="rings-dash" dataK="style.rings.dash" label="Pointillés" checked={o.dash} onChange={v => set(r => (r.dash = v))} />
      <p class="hint" id="rings-hint">Le pas est un nombre rond choisi pour que la dernière onde tienne dans la carte : zoomer change les distances.</p>
    </>}
  </Fold>;
}
/** Loupe (#187, lot 18) : médaillon agrandi relié au repère ; agrandissement, taille et place une fois la loupe affichée */
function Loupe() {
  revision.value;
  const o = doc.style.loupe;
  return <Fold id="fold-loupe" headId="h-loupe" title="Loupe" current={o.on ? '× ' + String(o.zoom).replace('.', ',') : 'aucune'}>
    <Toggle id="loupe-on" dataK="style.loupe.on" label="Médaillon agrandi autour du repère, relié par un filet" checked={o.on} onChange={v => setField('style.loupe.on', v)} />
    {o.on && <>
      <Slider id="slider-loupe-zoom" dataK="style.loupe.zoom" label="Agrandissement" min={1.5} max={6} step={0.5} value={o.zoom} format={v => '× ' + String(v).replace('.', ',')} onInput={v => setField('style.loupe.zoom', v)} />
      <Slider id="slider-loupe-size" dataK="style.loupe.size" label="Taille du médaillon" min={18} max={45} step={1} value={o.size} format={v => v + ' %'} onInput={v => setField('style.loupe.size', v)} />
      <Segmented id="loupe-pos" wrap label="Place du médaillon" value={o.pos} onChange={v => v === 'free' ? void import('./loupe-hit.js').then(m => m.freeLoupe()) : setField('style.loupe.pos', v)}
        options={LOUPE_POS.map(k => ({value: k, label: LOUPE_POS_LABELS[k]!}))} />
      <button class="btn wide mb8" type="button" id="btn-loupe-move" onClick={() => { void import('./edit-intent.js').then(m => m.editIntent.open('loupe')); }}>Déplacer la loupe sur l'affiche…</button>
      <p class="hint" id="loupe-hint">Automatique : dans le coin le plus éloigné du repère. « Libre » : glissez le médaillon où vous voulez (mode Modifier) ; le filet reste relié au repère. Le petit cercle autour du repère montre la zone agrandie.</p>
    </>}
  </Fold>;
}
/** Itinéraire importé : affichage, style du tracé, cadrage, retrait */
function RouteBox() {
  const route = parts.places.value.route, rs = parts.style.value.routeStyle, shown = route?.show !== false;
  const note = needsPlace2(parts.style.value.layout) && !!route?.pts?.length && shown;
  return <div id="route-box" hidden={!route}>
    <p class="hint" id="route-info">{route ? `${route.name || 'Itinéraire'} · ${route.pts.length} points` : ''}</p>
    <Toggle id="route-show" label="Afficher l'itinéraire" checked={shown}
      onChange={v => { if (doc.places.route) { update(s => (s.places.route!.show = v)); changed(); } }} />
    {note && <DepNote text="Le gabarit « Deux lieux » n'affiche pas l'itinéraire." label={`Passer au gabarit ${layoutName(DEFAULT_LAYOUT)}`} onClick={() => setLayout(DEFAULT_LAYOUT)} />}
    {shown && <>
      <Segmented id="routeColor" label="Couleur de l'itinéraire" value={rs.color} onChange={v => { update(s => (s.style.routeStyle.color = v)); changed(); }}
        options={[{value: 'marker', label: 'Couleur du repère'}, {value: 'road-major', label: 'Rues'}, {value: 'frame', label: 'Filets'}]} />
      <Slider id="route-w" outId="out-route-w" label="Épaisseur" min={0.5} max={3} step={0.25} value={rs.width} format={v => '× ' + v}
        onInput={v => { update(s => (s.style.routeStyle.width = v)); changed(); }} />
      <Toggle id="route-dash" label="Pointillés" checked={!!rs.dash} onChange={v => { update(s => (s.style.routeStyle.dash = v)); changed(); }} />
    </>}
    <div class="row mt8"><button class="btn grow" type="button" id="btn-fit-route" onClick={fitRoute}>Cadrer sur l'itinéraire</button>
      <button class="btn" type="button" id="btn-del-route" onClick={() => { update(s => (s.places.route = null)); changed(); toast('Itinéraire retiré · « Annuler » pour le retrouver'); }}>Retirer</button></div>
  </div>;
}

/** Résumé de « Plusieurs lieux » sur la ligne du groupe replié */
function multiCurrent(pl: {markers2: unknown[]; numbered: boolean; linkMarkers: boolean}, two: boolean): string {
  if (two) return 'Deux lieux : un repère par carte';
  const n = (pl.markers2 || []).length + 1;
  return n === 1 ? 'Un seul lieu' : `${n} lieux${pl.numbered ? ' · numérotés' : ''}${pl.linkMarkers ? ' · reliés' : ''}`;
}

/** Ciel du jour J (gabarit Ciel) : date, heure, fuseau et options */
function SkyBox() {
  const sky = parts.places.value.sky, opt = parts.style.value.sky as Record<string, boolean>;
  const skyField = (k: string, v: boolean) => { update(s => { (s.style.sky as Record<string, boolean>)[k] = v; }); drawUnder(); saveState(); };
  return <div class="layoutonly"><div id="sky-box" hidden={!needsSky(parts.style.value.layout)}><Fold id="fold-sky" headId="h-sky" title="Ciel du jour J" current={sky.when ? sky.when.replace('T', ' ') : 'Date du jour'}>
    <p class="hint">Les étoiles visibles au-dessus du repère, à la date et à l'heure choisies.</p>
    <label class="f" for="sky-when">Date et heure (heure locale du lieu)</label>
    <input type="datetime-local" id="sky-when" class="dt" value={sky.when} onChange={e => { update(s => (s.places.sky.when = (e.currentTarget as HTMLInputElement).value)); drawUnder(); saveState(); }} />
    <label class="f" for="sky-tz">Fuseau horaire du lieu</label>
    <select id="sky-tz" class="sel" value={String(sky.tz)}
      onChange={e => { const v = (e.currentTarget as HTMLSelectElement).value; update(s => (s.places.sky.tz = v === 'auto' ? 'auto' : +v)); drawUnder(); saveState(); }}>
      {TZ.map(([v, n]) => <option value={v} key={v}>{n}</option>)}
    </select>
    {([['lines', 'Constellations'], ['grid', 'Grille de repérage'], ['moon', 'Lune et sa phase'], ['planets', 'Planètes visibles'], ['milky', 'Voie lactée']] as const).map(([k, n]) =>
      <Toggle key={k} dataK={`style.sky.${k}`} label={n} checked={!!opt[k]} onChange={v => skyField(k, v)} />)}
  </Fold></div></div>;
}

/** Trait qui relie les lieux (Chronologie, #152) : forme, trait plein ou pointillé, couleur, épaisseur */
function LinkStyle() {
  const ls = parts.places.value.linkStyle, set = (k: string, v: unknown) => { update(s => { (s.places.linkStyle as Record<string, unknown>)[k] = v; }); changed(); };
  return <div id="link-style">
    <Segmented id="linkShape" label="Forme du trait" value={ls.shape} onChange={v => set('shape', v)} options={[{value: 'line', label: 'Droit'}, {value: 'arc', label: 'En arc'}]} />
    <Segmented id="linkDash" label="Style du trait" value={ls.dash ? '1' : '0'} onChange={v => set('dash', v === '1')} options={[{value: '1', label: 'Pointillés'}, {value: '0', label: 'Plein'}]} />
    <Segmented id="linkColor" label="Couleur du trait" value={ls.color} onChange={v => set('color', v)}
      options={[{value: 'marker', label: 'Couleur du repère'}, {value: 'road-major', label: 'Rues'}, {value: 'frame', label: 'Filets'}]} />
    <Slider id="link-w" outId="out-link-w" label="Épaisseur du trait" min={0.5} max={3} step={0.25} value={ls.width} format={v => '× ' + v} onInput={v => set('width', v)} />
  </div>;
}

/** Plusieurs lieux : numérotation et liaison, seulement avec au moins deux lieux sur une même carte */
function MultiToggles() {
  const pl = parts.places.value, lay = parts.style.value.layout, frieze = needsFrieze(lay), extras = (pl.markers2 || []).length > 0 && !needsPlace2(lay);
  return <>
    <p class="hint" id="places-hint" hidden={!needsPlace2(lay)}>Le gabarit « Deux lieux » n'affiche qu'un repère par carte.</p>
    {frieze && <p class="hint" id="frieze-hint">{extras ? 'Le gabarit « Frise » numérote les lieux sur la carte et en dresse la frise (numéro, date, nom), dans l\u2019ordre de la liste.'
      : 'Le gabarit « Frise » dresse la frise des lieux : ajoutez au moins un deuxième lieu.'}</p>}
    {frieze && <Segmented id="frieze-style" wrap label="Style de la frise" value={parts.style.value.friezeStyle} onChange={v => { update(s => { s.style.friezeStyle = v as typeof s.style.friezeStyle; }); changed(); }}
      options={FRIEZE_STYLES.map(k => ({value: k, label: FRIEZE_STYLE_LABELS[k]}))} />}
    {frieze && <Slider id="frieze-w" outId="out-frieze-w" label="Largeur de la frise" min={30} max={100} step={5} value={Math.round(parts.style.value.friezeScale * 100)} format={v => v + ' %'}
      onInput={v => { update(s => { s.style.friezeScale = v / 100; }); changed(); }} />}
    {extras && <>
      {!frieze && <Toggle dataK="places.numbered" label="Numéroter les lieux (légende sous la carte)" checked={!!pl.numbered} onChange={v => setField('places.numbered', v)} />}
      <Toggle dataK="places.linkMarkers" label="Relier les lieux par un trait" checked={!!pl.linkMarkers} onChange={v => setField('places.linkMarkers', v)} />
      {pl.linkMarkers && <LinkStyle />}
    </>}
  </>;
}

export function StepPlace() {
  parts.places.value; const st = parts.style.value;
  revision.value;
  return <>
    <h2 class="sec step-head" id="h-place">Le lieu <small>Où cela s’est-il passé ?</small></h2>
    <EditedPlace />
    <PlaceSearch />
    <Cities />
    <Meeting />
    <div class="maponly" id="marker-section">
      <Fold id="fold-marker" headId="h-marker" title="Style du repère" current={(MARKERS.find(m => m[0] === st.markerStyle) || [, st.markerStyle])[1] as string}>
        <MarkerCards />
        <Segmented id="fill-seg" label="Remplissage du repère" value={st.markerFill ? '1' : '0'} onChange={v => { update(s => (s.style.markerFill = v === '1')); changed({cards: true}); }}
          options={[{value: '1', label: 'Plein'}, {value: '0', label: 'Contour'}]} />
        <Slider id="slider-msize" outId="out-msize" dataK="style.markerSize" label="Taille" min={10} max={300} step={5} value={st.markerSize} format={v => v + ' %'} onInput={v => setField('style.markerSize', v)} />
        <Slider id="slider-mop" outId="out-mop" dataK="style.markerOpacity" label="Opacité" min={0.2} max={1} step={0.05} value={st.markerOpacity} format={v => Math.round(v * 100) + ' %'} onInput={v => setField('style.markerOpacity', v)} />
        <MarkerColors />
      </Fold>
      <Rings />
      <Loupe />
    </div>
    <div class="maponly" id="multi-section">
      <Fold id="fold-places" headId="h-places" title="Plusieurs lieux" current={multiCurrent(parts.places.value, needsPlace2(st.layout))}>
        <p class="hint">Jusqu'à six lieux sur la même carte, datés, numérotés et reliés : rencontre, mariage, maison…</p>
        <MultiToggles />
        <PlacesList />
      </Fold>
    </div>
    <div id="labels-box" hidden={!needsPlace2(st.layout)}>
      <p class="sublbl">Deux lieux</p>
      <label class="f" for="label1-in">Légende du lieu 1</label><input type="text" id="label1-in" data-k="texts.label1" value={parts.texts.value.label1} onInput={e => setField('texts.label1', (e.currentTarget as HTMLInputElement).value)} />
      <label class="f" for="label2-in">Légende du lieu 2</label><input type="text" id="label2-in" data-k="texts.label2" value={parts.texts.value.label2} onInput={e => setField('texts.label2', (e.currentTarget as HTMLInputElement).value)} />
    </div>
    <div class="maponly" id="route-section">
      <Fold id="fold-route" headId="h-route" title="Itinéraire" current={parts.places.value.route ? 'GPX actif' : 'Aucun'}>
        <RouteImport />
        <RouteBox />
      </Fold>
    </div>
    <SkyBox />
  </>;
}

/** Monte l'étape dans `#place-root` */
export function mountPlace(): void { render(<StepPlace />, document.getElementById('place-root')!); }
