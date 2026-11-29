/* City Map Studio — Interface : historique, construction de l'interface, synchronisation des réglages, polices.
 * Module ES (#102), importé par src/app/main.ts ; réuni en un seul script par le build (scripts/build.mjs).
 * Découpage (#119) : taille du texte et coordonnées → panel-coords.ts, position et recherche → panel-search.ts. */
import {$, setSeg, toast} from '../core/dom.js';
import {replaceState, update} from '../core/doc/store.js';
import {clamp} from '../core/geo/geo.js';
import {mlRestyle, mlZoom} from '../map/engines.js';
import {changed, downloadMockup, drawMockup, drawTexture, FRAMES, layoutPreview, mock, openMockup, redrawAll, renderMap, scheduleOver, setActivePlace, WALLS} from '../view/preview.js';
import {applySnap, commitHistory, hist, recordHistory} from '../core/doc/history.js';
import {setPlacing, showBanner} from './shell.js';
import {loadFonts} from '../render/fonts.js';
import {addPlace, goTo, setMarker} from '../features/places.js';
import {compareBefore, initCompare, updateCompare} from '../features/compare.js';
import {GOLD} from '../content/config.js';
import {updateLayoutUI} from '../features/presets.js';
import {importGpx} from '../features/gpx.js';
import {shareLink} from '../features/share.js';
import {closeWelcome} from './welcome.js';
import {exportPoster, importFile, runDiagnostics} from '../features/export.js';
import {closeDialog, onUi, openDialog} from '../core/port.js';
import {isStep, step} from './state.js';
import {mountSteps} from './step-bar.js';
import {initMoreSections} from './more-sections.js';
import {installSliderGuard} from './slider-guard.js';
import {placeMarkerFromInput, stepUiScale} from './panel-coords.js';
import {closeResults, locateMe, search} from './panel-search.js';
import {emit, on} from '../core/events.js';
import {geocoder} from '../services/geocoder.js';
import {palette} from '../features/palette.js';
import {layer, recenter, zoomBy} from './illustration.js';
import {getPath} from '../core/path.js';
import {mlLib, mlMap, osmData, setMlFailMsg} from '../map/map-state.js';
import {cancelSave, saveState} from '../storage/documents.js';
import {doc, setEngineValue, type Engine, ui} from '../core/doc/state.js';
import {defaultDoc} from '../core/doc/schema.js';
export function setZoom(z: number){ update(_s=>(_s.places.zoom=clamp(z,10,18))); if(mlMap&&ui.engine==='maplibre'&&doc.kind!=='illustration'){ mlMap.easeTo({zoom:mlZoom(ui.slotCss.w),duration:250}); } else renderMap(); saveState(); }
/** Affiche une étape (signal `step`, focus clavier). Le panneau coulissant n'est pas modifié. */
export function showTab(name: string, focus?: boolean){
  const id=isStep(name) ? name : 'story'; name=id;
  step.value=id;
  document.querySelectorAll<HTMLElement>('.tab').forEach(t=>t.classList.toggle('on',t.id==='tab-'+name));
  if(focus) document.getElementById('tb-'+name)?.focus();
  ui.tab=name;
  if(name==='object') emit('tab:export');   // Mes affiches : nom proposé, liste à jour (features.ts)
  emit('tab:shown',name);   // barre d'actions : étape suivante ou export
}
/** « À propos et dépannage » (moteur, connexion, diagnostic…) : ouvert à la demande */
export function openAdvanced(scroll?: boolean){ if(scroll) openDialog('about'); }
// ---------- Historique : annuler / rétablir ----------
on('state:saved',()=>{ recordHistory(); });
   // émis par saveState (state.ts)
export function updateHistUI(){ $('bUndo').disabled=!hist.past.length; $('bRedo').disabled=!hist.future.length; }
on('history:changed', updateHistUI);
   // piles modifiées (src/core/doc/history.ts)
// Instantané appliqué (annuler, rétablir, relecture des réglages) : interface, aperçu et vue resynchronisés
on('history:applied', (d: {viewChanged: boolean})=>{
  setPlacing(false); syncInputs(); layoutPreview();
  loadFonts().then(()=>scheduleOver());
  if(d.viewChanged) goTo(doc.places.center.lat,doc.places.center.lon,doc.places.zoom); else redrawAll(true);
});
export function undo(){ compareBefore(false); if(!hist.past.length) return; cancelSave(); recordHistory(); if(!hist.past.length) return; hist.future.push(hist.cur!); applySnap(hist.past.pop()!); toast('Modification annulée'); }
export function redo(){ compareBefore(false); if(!hist.future.length) return; hist.past.push(hist.cur!); applySnap(hist.future.pop()!); toast('Modification rétablie'); }
export function buildUI(){
  installSliderGuard(undo);
  mountSteps(showTab); initMoreSections();
  $('bAbout').onclick=()=>openDialog('about'); $('aboutClose').onclick=()=>closeDialog('about');
  // ma position (géolocalisation de l'appareil, demandée par le navigateur)
  if('geolocation' in navigator){ $('bGeo').hidden=false; $('bGeo').onclick=locateMe; }
  // annuler / rétablir
  $('bUndo').onclick=undo; $('bRedo').onclick=redo;
  addEventListener('keydown',e=>{
    if(!(e.ctrlKey||e.metaKey) || e.altKey) return;
    if((e.target as HTMLInputElement).matches?.('input[type=text],input[type=search],textarea')) return;   // laisser l'annulation native des champs
    const k=e.key.toLowerCase();
    if(k==='z' && !e.shiftKey){ e.preventDefault(); undo(); }
    else if((k==='z' && e.shiftKey) || k==='y'){ e.preventDefault(); redo(); }
  });
  // orientation
  // deux lieux
  $('placeSwitch').onclick=()=>setActivePlace(1-(doc.places.active||0));
  // plusieurs lieux, itinéraire, aperçu au mur, lien
  $('bAddPlace').onclick=addPlace;
  $('gpxIn').onchange=e=>{ const f=(e.target as HTMLInputElement).files![0]; if(f) importGpx(f); (e.target as HTMLInputElement).value=''; };
  $('bMockup').onclick=openMockup; $('mockClose').onclick=()=>closeDialog('mockup'); $('mockDl').onclick=downloadMockup;
  WALLS.forEach(([n],i)=>{ const b=document.createElement('button'); b.type='button'; b.className='chip'; b.textContent=n; b.onclick=()=>{ mock.wall=i; drawMockup(); }; $('mockWalls').appendChild(b); });
  FRAMES.forEach(([n],i)=>{ const b=document.createElement('button'); b.type='button'; b.className='chip'; b.textContent='Cadre '+n.toLowerCase(); b.onclick=()=>{ mock.frame=i; drawMockup(); }; $('mockFrames').appendChild(b); });
  $('mockMat').onchange=e=>{ mock.mat=(e.target as HTMLInputElement).checked; drawMockup(); };
  $('bShare').onclick=shareLink;
  $('welClose').onclick=()=>{ closeWelcome(); toast('Les ambiances restent proposées dans l\'étape L\'allure'); };
  initCompare();
  $('photoIn').onchange=e=>{ const f=(e.target as HTMLInputElement).files![0]; if(f) palette.fromFile(f); (e.target as HTMLInputElement).value=''; };
  $('bPalIllus').onclick=()=>palette.fromIllus();
  document.querySelectorAll<HTMLElement>('#photoSeg button').forEach(b=>b.onclick=()=>palette.apply(b.dataset.v!));
  document.querySelectorAll<HTMLElement>('[data-gold]').forEach(b=>b.onclick=()=>{ update(_s=>(_s.style.colors[b.dataset.gold!]=GOLD)); drawTexture(); emit('colors:changed'); changed({all:true,cards:true}); toast('Touche d\'or appliquée'); });
  // segments
  // Boutons flottants : ils agissent sur le calque cadré, carte ou illustration (#77)
  const onIllus=()=>layer()==='illus';
  $('bZoomIn').onclick=()=>onIllus() ? zoomBy(10) : setZoom(doc.places.zoom+0.5); $('bZoomOut').onclick=()=>onIllus() ? zoomBy(-10) : setZoom(doc.places.zoom-0.5);
  $('bPlace2').onclick=()=>setPlacing(!ui.placing);
  $('markerForm').onsubmit=e=>{ e.preventDefault(); placeMarkerFromInput(); };
  $('bMarkerCenter').onclick=()=>setMarker(doc.places.center.lat,doc.places.center.lon);
  $('bToMarker').onclick=()=>onIllus() ? recenter() : goTo(doc.places.marker.lat,doc.places.marker.lon);
  $('bDiag').onclick=runDiagnostics;
  $('bReset').onclick=askReset;
  $('bUiSmaller').onclick=()=>stepUiScale(-1); $('bUiLarger').onclick=()=>stepUiScale(1);
  $('fileIn').onchange=e=>{ const f=(e.target as HTMLInputElement).files![0]; if(f) importFile(f); (e.target as HTMLInputElement).value=''; };
  const submitSearch=geocoder.debounceSubmit((q: string)=>search(q),300);
  $('searchForm').onsubmit=e=>{ e.preventDefault(); submitSearch($('q').value); };
  $('results').addEventListener('keydown',e=>{ if(e.key==='Escape'){ e.preventDefault(); e.stopPropagation(); closeResults(); } });
  $('bExport').onclick=exportPoster;
  $('resClose').onclick=()=>{ $('result').hidden=true; $('bExport').focus(); };
}
/** Réinitialisation : un premier appui demande confirmation (pas de confirm(), bloqué dans les aperçus intégrés) */
let resetT=0;
function askReset(){
  const b=$('bReset');
  if(!b.classList.contains('confirm')){
    b.classList.add('confirm'); b.textContent='Confirmer ?';
    clearTimeout(resetT); resetT=setTimeout(()=>{ b.classList.remove('confirm'); b.textContent='Tout réinitialiser'; },4000);
    return;
  }
  clearTimeout(resetT); b.classList.remove('confirm'); b.textContent='Tout réinitialiser';
  resetAll();
}
/** Rétablit tous les réglages par défaut (lieu, cadrage, gabarit, thème, couleurs, repère, textes, calques).
 *  Sont conservés : l'accord aux services tiers et les données déjà importées. */
export function resetAll(){
  cancelSave(); recordHistory();   // modification en attente : étape distincte
  const fresh=defaultDoc();
  replaceState(fresh);
  setPlacing(false); $('markerIn').value='';
  syncInputs(); layoutPreview();
  loadFonts().then(()=>scheduleOver());
  setEngine(ui.engine); goTo(doc.places.center.lat,doc.places.center.lon,doc.places.zoom);
  commitHistory(); toast('Réglages par défaut rétablis · « Annuler » pour revenir en arrière');
}
export function syncInputs(){
  document.querySelectorAll<HTMLInputElement>('[data-k]').forEach(el=>{ const v=getPath(doc,el.dataset.k!); if(el.type==='checkbox') el.checked=!!v; else el.value=String(v??''); });
  setSeg('engineSeg',ui.engine); setSeg('fillSeg',doc.style.markerFill?'1':'0'); 
  setSeg('orientSeg',doc.output.orientation); setSeg('formatSeg',doc.output.format); setSeg('fileSeg',doc.output.fileType);
  updateLayoutUI(); drawTexture(); emit('colors:changed');
  emit('state:synced');   // modes illustrés : sélecteur de mode, onglet Illustration, style du titre
}
/** Sélecteur de couleur : il émet un événement par mouvement du curseur ; le rendu complet (affiche, style MapLibre,
 *  vignettes) est regroupé en un seul passage par image. */
const colorQueue=new Set<string>();
let rafColor=0;
export function colorChanged(k: string){
  updateCompare();   // léger : immédiat
  colorQueue.add(k); if(rafColor) return;
  rafColor=requestAnimationFrame(()=>{ rafColor=0; const ks=[...colorQueue]; colorQueue.clear();
    redrawAll(true); if(ks.includes('paper')) drawTexture();
  });
}
export function setEngine(v: string,quiet?: boolean){
  if(v==='maplibre' && mlLib==='fail'){ toast('MapLibre n\'a pas pu être chargé : la copie locale (lib/) est introuvable.',true); return; }
  setEngineValue(v as Engine); setPlacing(false); showBanner(false);
  if(v!=='maplibre') openAdvanced();
  hist.quietUntil=Date.now()+1500;   // le moteur n'entre pas dans l'historique ; ses recentrages non plus
  if(v==='file'){ renderMap(true); if(!osmData && !quiet) toast('Importez un fichier de données (menu « À propos et dépannage »).'); }
  else { setMlFailMsg(''); renderMap(true); mlRestyle(); }
  saveState();
}
// Commandes du port de l'interface (src/core/port.ts) réalisées ici
onUi('syncInputs', syncInputs);
onUi('showTab', showTab);
onUi('openAdvanced', openAdvanced);

// Façade : les importeurs gardent leur chemin d'import (#119)
export {applyUiScale, parseCoords} from './panel-coords.js';
