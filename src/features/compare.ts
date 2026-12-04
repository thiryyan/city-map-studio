/* City Map Studio — Comparer avant / après un changement (#63 ; sorti de l'interface au #118). */
import {$, toast} from '../core/dom.js';
import {THEMES} from '../content/config.js';
import {commitHistory} from '../core/doc/history.js';
import {drawTexture, drawUnder, layoutPreview, renderMap, scheduleOver} from '../view/preview.js';
import {mlRestyle} from '../map/engines.js';
import {loadFonts} from '../render/fonts.js';
import {applySheet} from '../core/port.js';
import {update} from '../core/doc/store.js';
import {on} from '../core/events.js';
import {doc, ui} from '../core/doc/state.js';
import {getPath, setPath} from '../core/path.js';
import type {PosterDoc} from '../core/doc/schema.js';
/** Dernier changement « comparable » (issue #63) : thème ou palette, ambiance, modèle de texte, effet de tracé, ornement,
 *  plis, papier. On retient les seuls champs modifiés (valeurs d'avant et d'après) : le bouton disparaît dès que l'un
 *  d'eux change de nouveau (autre choix, retouche, annulation), mais pas pour une autre modification (titre, cadrage).
 *  Un appui maintenu sur « Comparer » montre l'affiche avec les valeurs d'avant ; le relâcher rétablit les valeurs
 *  choisies, à l'identique. Ni l'état enregistré ni l'historique ne voient l'aperçu. Moteur et cadrage ne sont jamais
 *  comparés : ils relanceraient des requêtes réseau ou n'apporteraient rien. */
const COMPARE = (() => {
  // Réglages comparés : chemins pointés du document (« style.theme », « style.typography.font »…), hors lieu et cadrage
  const CMP_SKIP=new Set(['places.center','places.zoom','places.marker','places.active','places.place2']);
  type Cmp = {keys: string[]; vals: Record<string, unknown>; after: string; pick: (o: unknown, keep?: Record<string, unknown> | null)=>string; button: string; badge: string};
  let cmp: Cmp | null=null;
  /** Chemins comparables : le type d'affiche et chaque réglage de chaque partie (la typographie est détaillée) */
  const paths=(o: PosterDoc): string[]=>{
    const out=['kind'], parts: [string, Record<string, unknown>][]=[['places',o.places],['texts',o.texts],['style',o.style],['illustration',o.illustration],['output',o.output]];
    for(const [part,v] of parts) for(const k of Object.keys(v)){
      if(part==='style' && k==='typography') for(const t of Object.keys(o.style.typography)) out.push('style.typography.'+t);
      else out.push(part+'.'+k);
    }
    return out.filter(k=>!CMP_SKIP.has(k));
  };
  /** Instantané à prendre juste avant le changement */
  const cmpSnap=()=>JSON.parse(JSON.stringify(doc));
  /** À appeler juste après le changement : before (cmpSnap), label (badge « Avant … » et bouton), ou {theme:true} */
  function noteChange(before: PosterDoc,label: string | {theme: boolean}){
    const keys=paths(doc).filter(k=>JSON.stringify(getPath(before,k))!==JSON.stringify(getPath(doc,k)));
    if(!keys.length) return;   // même choix reconfirmé : la comparaison précédente reste valable
    const pick=(o: unknown,keep?: Record<string, unknown> | null)=>JSON.stringify(keys.map(k=>keep && k in keep ? keep[k] : getPath(o,k)));
    const vals: Record<string, unknown>={}; for(const k of keys) vals[k]=getPath(before,k);
    const name=typeof label==='object' && label.theme ? themeName(before) : '';
    cmp={keys,vals,after:pick(doc),pick,
      button: name ? `Maintenir pour comparer avec « ${name} »` : `Maintenir pour comparer : avant ${label}`,
      badge: name ? 'Avant · '+name : 'Avant '+label};
    updateCompare();
  }
  /** Libellé d'un effet, d'un ornement ou des plis : « l'effet « Lueur » », « le retrait de « Lueur » » */
  function fxLabel(el: HTMLInputElement,k: string){
    if(k==='style.folds') return el.checked ? 'les plis' : 'le retrait des plis';
    const n=(el.closest('label')?.textContent||k).trim().replace(/\s*\(.*\)$/,''), what=`${k.startsWith('style.ornaments.')?'l\'ornement':'l\'effet'} « ${n} »`;
    return el.checked ? what : 'le retrait de '+what;
  }
  /** Au toucher, une seule fois par appareil : comment comparer (le bouton n'est plus visible, #182) */
  function hintHold(){
    if(!matchMedia('(pointer:coarse)').matches) return;
    try{ if(localStorage.getItem('cms:hint:compare')) return; localStorage.setItem('cms:hint:compare','1'); }catch(e){ return; }
    setTimeout(()=>{ if(compareAvailable() && !ui.framing) toast('Astuce : maintenez l\u2019affiche pour la comparer à l\u2019avant'); },1500);
  }
  const compareAvailable=()=>!!cmp && cmp.after===cmp.pick(doc,ui.comparing ? ui.cmpKeep : null);
  const themeName=(t: PosterDoc)=>THEMES[t.style.theme] && JSON.stringify(THEMES[t.style.theme].c)===JSON.stringify(t.style.colors) ? THEMES[t.style.theme].name : 'couleurs précédentes';
  function updateCompare(){
    const b=$('btn-compare'), ok=compareAvailable(), was=!b.hidden;
    b.hidden=!ok; if(!ok) cmp=null;   // champs modifiés depuis : comparaison périmée
    else { b.querySelector<HTMLElement>('.cmp-text')!.textContent=cmp!.button; b.title=cmp!.button; }
    if(was!==ok && ui.sheet==='peek') applySheet();   // bouton dans le pied du panneau
    if(ok && !was) hintHold();
  }
  on('state:saved',updateCompare);
  function compareBefore(on: boolean){
    if(on===!!ui.comparing) return;
    if(on && !compareAvailable()) return;
    if(on){ commitHistory(0); ui.cmpKeep={}; for(const k of cmp!.keys){ ui.cmpKeep[k]=getPath(doc,k); update(_s=>setPath(_s,k,JSON.parse(JSON.stringify(cmp!.vals[k])))); } }
    else { const keep=ui.cmpKeep as Record<string, unknown>; update(_s=>{ for(const k of Object.keys(keep)) setPath(_s,k,keep[k]); }); ui.cmpKeep=null; }
    ui.comparing=on;
    const b=$('btn-compare'); b.setAttribute('aria-pressed',String(on)); b.classList.toggle('on',on);
    const badge=$('cmp-badge'); badge.hidden=!on; if(on) badge.textContent=cmp!.badge;
    // rendu seulement : rien n'est enregistré (saveState est inactif pendant la comparaison)
    ui.snap=null; layoutPreview(); drawUnder(); drawTexture(); mlRestyle(); renderMap(false); scheduleOver();
    loadFonts().then(()=>scheduleOver());
  }
  function initCompare(){
    const b=$('btn-compare'), stop=()=>compareBefore(false);
    b.addEventListener('pointerdown',e=>{ if(e.button) return; e.preventDefault(); b.setPointerCapture(e.pointerId); compareBefore(true); });
    b.addEventListener('pointerup',stop); b.addEventListener('pointercancel',stop); b.addEventListener('lostpointercapture',stop);
    b.addEventListener('keydown',e=>{ if((e.key===' '||e.key==='Enter') && !e.repeat){ e.preventDefault(); compareBefore(true); } });
    b.addEventListener('keyup',e=>{ if(e.key===' '||e.key==='Enter'){ e.preventDefault(); stop(); } });
    b.addEventListener('blur',stop); b.addEventListener('contextmenu',e=>e.preventDefault());   // appui long sur mobile : pas de menu
    addEventListener('blur',stop); document.addEventListener('visibilitychange',stop);
    // Maintien sur l'affiche en Lecture (#182, F) : après 0,45 s, l'affiche d'avant ; relâcher revient ; le toucher qui suit ne rouvre pas la Modification
    const sh=$('shield'); let t=0, held=false, id=-1;
    sh.addEventListener('pointerdown',e=>{
      if(e.button || !compareAvailable()) return; id=e.pointerId; held=false; clearTimeout(t);
      t=window.setTimeout(()=>{ if(compareAvailable()){ held=true; compareBefore(true); } },450);
    });
    const release=(e: PointerEvent)=>{ if(e.pointerId!==id) return; clearTimeout(t); id=-1; if(held) compareBefore(false); };
    sh.addEventListener('pointerup',release); sh.addEventListener('pointercancel',release); sh.addEventListener('pointerleave',release);
    sh.addEventListener('click',e=>{ if(held){ held=false; e.preventDefault(); e.stopImmediatePropagation(); } },true);
    sh.addEventListener('contextmenu',e=>{ if(compareAvailable()) e.preventDefault(); });
  }
  return {snap:cmpSnap,note:noteChange,update:updateCompare,hold:compareBefore,init:initCompare,fxLabel};
})();

const {snap: cmpSnap, note: noteChange, update: updateCompare, hold: compareBefore, init: initCompare} = COMPARE;

export {cmpSnap, COMPARE, compareBefore, initCompare, noteChange, updateCompare};
