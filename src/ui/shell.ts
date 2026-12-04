/* City Map Studio — Repère à placer et bandeau de la scène (#118, issu de features.ts). */
import {bannerSet, setBannerHook} from '../core/dom.js';
import {$} from '../core/dom.js';
import {applySheet, isSheet, setSheet, stageMode} from './sheet.js';
import {slot} from '../view/preview.js';
import {onUi} from '../core/port.js';
import {editIntent} from './edit-intent.js';
import {ui} from '../core/doc/state.js';
// ---------- Interface ----------
let engineTxt='';
/** Bandeau de la carte (source « engine » du bandeau unique, #182) : carte indisponible, aucun fichier importé */
function showBanner(show: boolean,txt?: string,label?: string,action?: (()=>void) | null){
  if(txt) engineTxt=txt;
  bannerSet('engine',show ? {txt:engineTxt,label,action} : null);
}
setBannerHook(()=>{ if(ui.sheet==='peek') applySheet(); });   // le bandeau compte dans la hauteur du panneau réduit
function setPlacing(on: boolean,idx=0){ ui.placing=on; ui.placeIdx=on?idx:0;
  $('place-hint').textContent = idx ? `Touchez la carte pour placer le lieu ${idx+1}` : 'Touchez la carte pour placer le repère';
  if(on && idx && isSheet()) setSheet(ui.sheet); slot.classList.toggle('placing',on);
  if(ui.framing) editIntent.placing(on);   // en Modification, « Repère » est un choix du sélecteur
  stageMode(); }

// Commandes du port de l'interface (src/core/port.ts) réalisées ici
onUi('showBanner', showBanner);
onUi('setPlacing', setPlacing);

export {setPlacing, showBanner};
