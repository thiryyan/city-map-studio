/* City Map Studio — Zoom de la vue en Modification : + et − agrandissent l'affiche entière (× 1,5 par cran, jusqu'à × 3)
   pour viser avec précision, quel que soit le choix actif (carte, repère, tracé, illustration, textes). L'affiche devient
   réellement plus grande (src/view/preview.ts) : toutes les zones de prise restent exactes. Le bouton « Déplacer la vue »
   fait glisser l'affiche dans la scène ; hors de ce bouton, les gestes déplacent la carte ou les textes comme d'habitude. */
import {$} from '../core/dom.js';
import {on} from '../core/events.js';
import {clamp} from '../core/geo/geo.js';
import {ui} from '../core/doc/state.js';
import {layoutPreview} from '../view/preview.js';

const STEPS=[1,1.5,2.25,3];
let panning=false;

/** Cale le décalage pour que l'affiche agrandie couvre la scène (centrée quand elle tient) et le pose */
function apply(){
  const p=$('poster'), S=$('stage');
  p.style.translate=''; $('map-credit').style.translate='';
  if(ui.vzoom<=1.001 || !ui.framing){ ui.vpan={x:0,y:0}; $('app').classList.remove('vzoomed'); syncUi(); return; }
  const r=p.getBoundingClientRect(), s=S.getBoundingClientRect(), x0=r.left-s.left, y0=r.top-s.top;   // sans décalage
  const lim=(size: number,box: number,o: number)=>size<=box ? [0,0] : [box-size-o, -o];
  const [ax,bx]=lim(r.width,s.width,x0), [ay,by]=lim(r.height,s.height,y0);
  const x=clamp(ui.vpan.x,ax,bx), y=clamp(ui.vpan.y,ay,by);
  ui.vpan={x,y}; const t=`${x}px ${y}px`; p.style.translate=t; $('map-credit').style.translate=t;
  $('app').classList.add('vzoomed'); syncUi();
}
function syncUi(){
  const z=ui.vzoom>1.001 && ui.framing, b=$('btn-pan');
  b.hidden=!z; if(!z) setPan(false);
  const set=(id: string,x: string)=>{ const e=$(id); e.title=x; e.setAttribute('aria-label',x); };
  if(ui.framing){ set('btn-zoom-in','Zoom avant sur l’affiche'); set('btn-zoom-out','Zoom arrière sur l’affiche'); }
}
function setPan(v: boolean){
  panning=v; $('pan-layer').hidden=!v; $('btn-pan').setAttribute('aria-pressed',String(v)); $('btn-pan').classList.toggle('on',v);
}
/** Change le zoom en gardant au centre de la scène le point de l'affiche qui s'y trouvait */
function setZoom(z: number){
  z=clamp(z,1,STEPS[STEPS.length-1]); if(Math.abs(z-ui.vzoom)<0.001) return;
  const p=$('poster'), S=$('stage'), r=p.getBoundingClientRect(), s=S.getBoundingClientRect();
  const fx=(s.left+s.width/2-r.left)/r.width, fy=(s.top+s.height/2-r.top)/r.height;
  ui.vzoom=z; ui.vpan={x:0,y:0}; layoutPreview();
  p.style.translate='';
  const r2=p.getBoundingClientRect(), s2=S.getBoundingClientRect();
  ui.vpan={x:s2.left+s2.width/2-fx*r2.width-r2.left, y:s2.top+s2.height/2-fy*r2.height-r2.top};
  apply();
}
function step(d: number){
  const i=STEPS.findIndex(v=>Math.abs(v-ui.vzoom)<0.001), j=clamp((i<0 ? 0 : i)+d,0,STEPS.length-1);
  setZoom(STEPS[j]);
}
function reset(){ const was=ui.vzoom!==1; ui.vzoom=1; ui.vpan={x:0,y:0}; setPan(false); if(was) layoutPreview(); apply(); }
function init(){
  const L=$('pan-layer'); let drag: {id: number; x: number; y: number} | null=null;
  $('btn-pan').onclick=()=>setPan(!panning);
  L.addEventListener('pointerdown',e=>{ drag={id:e.pointerId,x:e.clientX,y:e.clientY}; try{ L.setPointerCapture(e.pointerId); }catch(_){ /* geste simulé */ } });
  L.addEventListener('pointermove',e=>{
    if(!drag || e.pointerId!==drag.id) return;
    ui.vpan={x:ui.vpan.x+e.clientX-drag.x, y:ui.vpan.y+e.clientY-drag.y}; drag={id:e.pointerId,x:e.clientX,y:e.clientY}; apply();
  });
  const end=(e: PointerEvent)=>{ if(drag && e.pointerId===drag.id) drag=null; };
  L.addEventListener('pointerup',end); L.addEventListener('pointercancel',end);
  on('framing:changed',()=>{ if(!ui.framing) reset(); });
  on('layout:changed',()=>{ if(ui.vzoom>1.001) apply(); });   // redimensionnement de la fenêtre : décalage recalé
  on('layer:synced',syncUi);
}
const viewZoom={init, step, reset, get zoom(){ return ui.vzoom; }};
export {viewZoom};
