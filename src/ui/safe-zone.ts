/* City Map Studio — Zone de sécurité pour l'impression maison (#60) (#118, issu de features.ts). */
import {$} from '../core/dom.js';
import {onUi} from '../core/port.js';
import {exportSpec} from '../core/geo/geo.js';
import {safeInset, safeReport} from '../core/geo/safe-zone.js';
import {scheduleOver} from '../view/preview.js';
import {ui} from '../core/doc/state.js';
// ---------- Zone de sécurité pour l'impression maison (issue #60) ----------
// Trait pointillé à 5 mm du bord, dans l'aperçu seulement (élément HTML posé sur l'affiche : jamais dans l'export).
// Les textes et repères relevés pendant le rendu de l'aperçu (fitSink) qui entrent dans cette bande sont signalés.
// Réglage de l'appareil, hors de l'état de l'affiche (comme A− / A+).
const safeZone = (() => {
  const KEY='cms:safeZone';
  let on=(()=>{ try{ return localStorage.getItem(KEY)==='1'; }catch(e){ return false; } })(), prev='';
  ui.safeOn=on;   // lu par l'aperçu (relevé de l'emprise des textes)
  /** Bande de sécurité en px pour une affiche de largeur w px (le format donne la largeur en mm, orientation comprise) */
  const inset=(w: number)=>safeInset(w,exportSpec().mm[0]);
  function layout(){
    const g=$('safe-guide'); g.hidden=!on; if(!on) return;
    const i=inset(ui.posterCss.w)+'px'; Object.assign(g.style,{top:i,left:i,right:i,bottom:i});
  }
  function check(boxes: {k: string; x1: number; y1: number; x2: number; y2: number}[] | null,W: number,H: number){
    let msg='', warn=false;
    if(on && boxes) ({msg,warn}=safeReport(boxes,W,H,exportSpec().mm[0],exportSpec().key));
    if(msg===prev) return; prev=msg;
    const n=$('safe-warn'); n.textContent=msg; n.className=warn?'fitnote':'hint';
  }
  function init(){
    $('safe-tog').checked=on;
    $('safe-tog').onchange=e=>{ on=ui.safeOn=(e.target as HTMLInputElement).checked; try{ on ? localStorage.setItem(KEY,'1') : localStorage.removeItem(KEY); }catch(_){} layout(); scheduleOver(); };
    layout();
  }
  onUi('safeLayout',layout); onUi('safeCheck',check);
  return {get on(){ return on; }, layout, check, init};
})();

export {safeZone};

