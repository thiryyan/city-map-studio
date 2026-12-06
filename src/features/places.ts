/* City Map Studio — Plusieurs lieux : ajout, choix, numérotation (#41) (#118, issu de features.ts). */
import {toast} from '../core/dom.js';
import {changed, redrawAll, renderMap} from '../view/preview.js';
import {onUi, setPlacing} from '../core/port.js';
import {mlRestyle, mlZoom} from '../map/engines.js';
import {update} from '../core/doc/store.js';
import {mlMap} from '../map/map-state.js';
import {saveState} from '../storage/documents.js';
import {doc, ui} from '../core/doc/state.js';
import {MAX_EXTRA_PLACES} from '../core/doc/schema.js';
import {fitPlacesView, swapPlaces} from '../core/chrono.js';
// ---------- Plusieurs lieux ----------
function placeAt(lat: number,lon: number){
  const i=ui.placeIdx||0;
  if(i && doc.places.markers2[i-1]){ update(_s=>(_s.places.markers2[i-1].lat=lat)); update(_s=>(_s.places.markers2[i-1].lon=lon)); setPlacing(false); changed(); toast(`Lieu ${i+1} placé`); }
  else setMarker(lat,lon);
}
function addPlace(){
  if((doc.places.markers2||[]).length>=MAX_EXTRA_PLACES) return;
  update(_s=>{ _s.places.markers2.push({lat:doc.places.center.lat,lon:doc.places.center.lon,label:'',date:''}); }); changed();
  setPlacing(true,doc.places.markers2.length);
}

// Demandes du port (src/core/port.ts) réalisées ici
onUi('placeAt', placeAt);
function goTo(lat: number,lon: number,zoom?: number){
  update(_s=>(_s.places.center={lat,lon})); if(zoom!=null) update(_s=>(_s.places.zoom=zoom)); 
  if(mlMap&&ui.engine==='maplibre'&&doc.kind!=='illustration'){ mlMap.jumpTo({center:[lon,lat],zoom:mlZoom()}); mlRestyle(); }   // carte masquée : recadrée au retour en mode Carte
  renderMap(true); saveState(); 
}
function setMarker(lat: number,lon: number){ update(_s=>(_s.places.marker={lat,lon})); setPlacing(false); if(doc.style.effects.quarter || doc.style.effects.gradient){ ui.snap=null; redrawAll(true); } else changed(); }

/** Chronologie (#152) : recadre la carte sur tous les lieux (une étape d'historique, annulable) */
function fitPlaces(){
  const v=fitPlacesView(doc.places.marker,doc.places.markers2||[],ui.slotCss); if(!v) return;
  goTo(v.lat,v.lon,v.zoom); changed();
}
/** Chronologie : échange le lieu n (0 = principal) avec le suivant ; nom, date et position suivent le lieu */
function movePlace(n: number, dir: -1|1){
  const m=n+dir; if(m<0 || m>(doc.places.markers2||[]).length || n<0) return;
  update(s=>{ const p=s.places, all=swapPlaces({marker:p.marker,label:p.markerLabel,date:p.markerDate},p.markers2,n,m);
    p.marker={lat:all[0].lat,lon:all[0].lon}; p.markerLabel=all[0].label; p.markerDate=all[0].date; p.markers2=all.slice(1).map(a=>({lat:a.lat,lon:a.lon,label:a.label,date:a.date})); });
  changed();
}
export {addPlace, fitPlaces, movePlace, goTo, placeAt, setMarker};