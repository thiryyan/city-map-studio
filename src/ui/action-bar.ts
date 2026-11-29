/* City Map Studio — Barre d'actions : étape suivante ou export (#118, issu de features.ts). */
import {$} from '../core/dom.js';
import {isSheet, setSheet} from './sheet.js';
import {showTab} from './panel.js';
import {STEPS} from './state.js';
import {on} from '../core/events.js';
import {ui} from '../core/doc/state.js';
import {effect} from '@preact/signals';
import {exportBlocked} from '../core/ui-signals.js';
import {exportPoster} from '../features/export.js';
// ---------- Barre d'actions : étape suivante ou export ----------
// Le bouton principal de la barre du bas mène à l'onglet visible suivant (même parcours que les boutons « Étape suivante »
// des onglets) ; sur le dernier onglet, il lance l'export et suit l'état du bouton d'export (désactivé s'il l'est).
const actionBar = (() => {
  const NAMES: Record<string, string>=Object.fromEntries(STEPS.map(s=>[s.id,s.next]));
  const SHORT: Record<string, string>=Object.fromEntries(STEPS.map(s=>[s.id,s.short]));
  const tabs=()=>STEPS.map(s=>s.id as string);
  /** Onglet visible qui suit l'onglet courant ; null sur le dernier */
  function next(){ const t=tabs(), i=t.indexOf(ui.tab); return i>=0 && i<t.length-1 ? t[i+1] : null; }
  function update(){
    const b=$('btn-next'), n=next(), exp=!n;
    const pre=exp ? '' : 'Suivant : ', txt=exp ? 'Exporter' : SHORT[n!];   // « Suivant : » quand la barre est assez large (CSS)
    if($('btn-next-text').textContent!==txt) $('btn-next-text').textContent=txt;
    $('btn-next-pre').textContent=pre;
    b.setAttribute('aria-label', exp ? 'Exporter l\'affiche HD' : 'Étape suivante : '+NAMES[n!]);
    b.disabled=exp && exportBlocked.value.off; b.dataset.act=exp?'export':'next';
  }
  function go(){
    const n=next();
    if(isSheet() && ui.sheet==='peek') setSheet('half');   // résultat de l'export ou onglet suivant : visibles
    if(!n){ void exportPoster(); return; }
    showTab(n); document.querySelector<HTMLElement>('.tabbody')!.scrollTop=0;
  }
  function init(){
    $('btn-next').onclick=go;
    on('tab:shown',update); on('state:synced',update); on('state:saved',update);
    effect(()=>{ exportBlocked.value; update(); });
    update();
  }
  return {init, update, next};
})();

export {actionBar};
