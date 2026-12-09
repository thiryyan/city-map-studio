/* City Map Studio — Interface : historique, construction de l'interface, synchronisation des réglages, polices.
 * Module ES (#102), importé par src/app/main.ts ; réuni en un seul script par le build (scripts/build.mjs).
 * Découpage (#119) : taille du texte et coordonnées → panel-coords.ts, position et recherche → panel-search.ts. */
import {engineView} from '../core/ui-signals.js';
import {$, toast} from '../core/dom.js';
import {replaceState, update} from '../core/doc/store.js';
import {clamp} from '../core/geo/geo.js';
import {mlRestyle, mlZoom} from '../map/engines.js';
import {changed, drawTexture, layoutPreview, openMockup, redrawAll, renderMap, scheduleOver, setActivePlace} from '../view/preview.js';
import {applySnap, commitHistory, hist, recordHistory} from '../core/doc/history.js';
import {setPlacing, showBanner} from './shell.js';
import {loadFonts} from '../render/fonts.js';
import {goTo} from '../features/places.js';
import {compareBefore, initCompare, updateCompare} from '../features/compare.js';
import {GOLD} from '../content/config.js';
import {updateLayoutUI} from '../features/presets.js';
import {closeDialog, onUi, openDialog} from '../core/port.js';
import {isStep, step} from './state.js';
import {mountSteps} from './step-bar.js';
import {initMoreSections} from './more-sections.js';
import {mountConflictBadges} from './conflict-badges.js';
import {initPalette} from './palette-host.js';
import {initSnapGuides} from './snap-guides.js';
import {installSliderGuard} from './slider-guard.js';
import {markerDraft} from './panel-coords.js';
import {openSaves} from '../features/saves.js';
import {emit, on} from '../core/events.js';
import {layer, recenter, zoomBy} from './illustration.js';
import {viewZoom} from './view-zoom.js';
import {mlLib, mlMap, osmData, setMlFailMsg} from '../map/map-state.js';
import {cancelSave, saveState} from '../storage/documents.js';
import {doc, setEngineValue, type Engine, ui} from '../core/doc/state.js';
import {defaultDoc} from '../core/doc/schema.js';
export function setZoom(z: number){ update(_s=>(_s.places.zoom=clamp(z,10,18))); if(mlMap&&ui.engine==='maplibre'&&doc.kind!=='illustration'){ mlMap.easeTo({zoom:mlZoom(),duration:250}); } else renderMap(); saveState(); }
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
export function updateHistUI(){ $('btn-undo').disabled=!hist.past.length; $('btn-redo').disabled=!hist.future.length; }
on('history:changed', updateHistUI);
   // piles modifiées (src/core/doc/history.ts)
// Instantané appliqué (annuler, rétablir, relecture des réglages) : interface, aperçu et vue resynchronisés
on('history:applied', (d: {viewChanged: boolean})=>{
  setPlacing(false); emit('state:synced'); layoutPreview();
  loadFonts().then(()=>scheduleOver());
  if(d.viewChanged) goTo(doc.places.center.lat,doc.places.center.lon,doc.places.zoom); else redrawAll(true);
});
export function undo(){ compareBefore(false); if(!hist.past.length) return; cancelSave(); recordHistory(); if(!hist.past.length) return; hist.future.push(hist.cur!); applySnap(hist.past.pop()!); toast('Modification annulée'); }
export function redo(){ compareBefore(false); if(!hist.future.length) return; hist.past.push(hist.cur!); applySnap(hist.future.pop()!); toast('Modification rétablie'); }
export function buildUI(){
  installSliderGuard(undo);
  mountSteps(showTab); initMoreSections(); mountConflictBadges(); initPalette(); initSnapGuides();
  $('btn-saves').onclick=()=>openSaves(); $('btn-prefs').onclick=()=>openDialog('prefs'); $('btn-about').onclick=()=>openDialog('about'); $('about-close').onclick=()=>closeDialog('about');
  // ma position (géolocalisation de l'appareil, demandée par le navigateur)
  // annuler / rétablir
  $('btn-undo').onclick=undo; $('btn-redo').onclick=redo;
  addEventListener('keydown',e=>{
    if(!(e.ctrlKey||e.metaKey) || e.altKey) return;
    if((e.target as HTMLInputElement).matches?.('input[type=text],input[type=search],textarea')) return;   // laisser l'annulation native des champs
    const k=e.key.toLowerCase();
    if(k==='z' && !e.shiftKey){ e.preventDefault(); undo(); }
    else if((k==='z' && e.shiftKey) || k==='y'){ e.preventDefault(); redo(); }
  });
  // orientation
  // deux lieux
  $('place-switch').onclick=()=>setActivePlace(1-(doc.places.active||0));
  // plusieurs lieux, itinéraire, aperçu au mur, lien
  $('btn-mockup').onclick=openMockup;
  $('btn-light').onclick=()=>{ import('../view/light-stage.js').then(m=>m.openLight()).catch(e=>toast('Lumière indisponible : '+((e as Error).message||e),true)); };   // lumière sur l'affiche (#169) : chargée à la demande
  initCompare();
  document.querySelectorAll<HTMLElement>('[data-gold]').forEach(b=>b.onclick=()=>{ update(_s=>(_s.style.colors[b.dataset.gold!]=GOLD)); drawTexture(); emit('colors:changed'); changed({all:true,cards:true}); toast('Touche d\'or appliquée'); });
  // segments
  // Boutons flottants : ils agissent sur le calque cadré, carte ou illustration (#77)
  const onIllus=()=>layer()==='illus';
  $('btn-zoom-in').onclick=()=>ui.framing ? viewZoom.step(1) : onIllus() ? zoomBy(10) : setZoom(doc.places.zoom+0.5); $('btn-zoom-out').onclick=()=>ui.framing ? viewZoom.step(-1) : onIllus() ? zoomBy(-10) : setZoom(doc.places.zoom-0.5);
  viewZoom.init();
  $('btn-to-marker').onclick=()=>onIllus() ? recenter() : goTo(doc.places.marker.lat,doc.places.marker.lon);
  $('file-in').onchange=e=>{ const f=(e.target as HTMLInputElement).files![0]; if(f) void import('./offline-panel.js').then(m=>m.importAndKeep(f)); (e.target as HTMLInputElement).value=''; };
}
/** Rétablit tous les réglages par défaut (lieu, cadrage, gabarit, thème, couleurs, repère, textes, calques).
 *  Sont conservés : l'accord aux services tiers et les données déjà importées. */
export function resetAll(keepTexts?: Record<string,string>){
  cancelSave(); recordHistory();   // modification en attente : étape distincte
  const fresh=defaultDoc();
  if(keepTexts) for(const k in keepTexts){ fresh.texts[k]=keepTexts[k]; fresh.style.typography.show[k]=true; }   // « Mes textes seuls » : vos textes, toutes les lignes affichées
  replaceState(fresh);
  setPlacing(false); markerDraft.value='';
  emit('state:synced'); layoutPreview();
  loadFonts().then(()=>scheduleOver());
  setEngine(ui.engine); goTo(doc.places.center.lat,doc.places.center.lon,doc.places.zoom);
  collapseGroups();
  commitHistory(); toast(keepTexts ? 'Mes textes seuls : réglages par défaut rétablis, vos textes conservés · « Annuler » pour revenir en arrière' : 'Réglages par défaut rétablis · « Annuler » pour revenir en arrière');
}
/** Replie tous les groupes du panneau (Variantes, Ambiances, Villes et cadrage, Plus de réglages, Rendu, Mes affiches, Séries…) : la mémoire
 *  de chaque groupe suit (événement « toggle » de chacun : repli mémorisé par appareil) */
function collapseGroups(){
  document.querySelectorAll<HTMLDetailsElement>('#panel details[open]').forEach(d=>{ d.open=false; });
}
/** Après un remplacement de l'état (annuler, restaurer, partage) : liste des lieux, papier et couleurs relus, auditeurs prévenus */
on('state:synced',()=>{ updateLayoutUI(); drawTexture(); emit('colors:changed'); });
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
  setEngineValue(v as Engine); engineView.value=v; setPlacing(false); showBanner(false);
  if(v!=='maplibre') openAdvanced();
  hist.quietUntil=Date.now()+1500;   // le moteur n'entre pas dans l'historique ; ses recentrages non plus
  if(v==='file'){ renderMap(true); if(!osmData) void import('./offline-panel.js').then(m=>m.restoreLast()).catch(()=>false).then(ok=>{ if(!ok && !quiet) toast('Importez un fichier de données ou rechargez une carte de « Cartes hors ligne » (Préférences).'); }); }
  else { setMlFailMsg(''); renderMap(true); mlRestyle(); }
  saveState();
}
// Commandes du port de l'interface (src/core/port.ts) réalisées ici
onUi('showTab', showTab);
onUi('openAdvanced', openAdvanced);

// Façade : les importeurs gardent leur chemin d'import (#119)
export {applyUiScale, parseCoords} from './panel-coords.js';
