/* City Map Studio — Plusieurs lieux : ajout, choix, numérotation (#41) (#118, issu de features.ts). */
import {toast} from '../core/dom.js';
import {changed, redrawAll, renderMap} from '../view/preview.js';
import {onUi, setPlacing} from '../core/port.js';
import {mlRestyle, mlZoom} from '../map/engines.js';
import {update} from '../core/doc/store.js';
import {mlMap} from '../map/map-state.js';
import {saveState} from '../storage/documents.js';
import {doc, ui} from '../core/doc/state.js';
// ---------- Plusieurs lieux ----------
function placeAt(lat: number,lon: number){
  const i=ui.placeIdx||0;
  if(i && doc.places.markers2[i-1]){ update(_s=>(_s.places.markers2[i-1].lat=lat)); update(_s=>(_s.places.markers2[i-1].lon=lon)); setPlacing(false); changed(); toast(`Lieu ${i+1} placé`); }
  else setMarker(lat,lon);
}
function addPlace(){
  if((doc.places.markers2||[]).length>=2) return;
  update(_s=>{ _s.places.markers2.push({lat:doc.places.center.lat,lon:doc.places.center.lon,label:''}); }); changed();
  setPlacing(true,doc.places.markers2.length);
}

// Demandes du port (src/core/port.ts) réalisées ici
onUi('placeAt', placeAt);
function goTo(lat: number,lon: number,zoom?: number){
  update(_s=>(_s.places.center={lat,lon})); if(zoom!=null) update(_s=>(_s.places.zoom=zoom)); 
  if(mlMap&&ui.engine==='maplibre'&&doc.kind!=='illustration'){ mlMap.jumpTo({center:[lon,lat],zoom:mlZoom(ui.slotCss.w)}); mlRestyle(); }   // carte masquée : recadrée au retour en mode Carte
  renderMap(true); saveState(); 
}
function setMarker(lat: number,lon: number){ update(_s=>(_s.places.marker={lat,lon})); setPlacing(false); if(doc.style.effects.quarter){ ui.snap=null; redrawAll(true); } else changed(); }

export {addPlace, goTo, placeAt, setMarker};