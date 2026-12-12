/* City Map Studio — Aperçu à l'écran, deux lieux, gestes, papier, composition complète, aperçu au mur.
 * Module ES (#102), importé par src/app/main.ts ; réuni en un seul script par le build (scripts/build.mjs). */
import {LAYOUTS, REF_W, THEMES} from '../content/config.js';
import {clamp, clipMap, imerc, merc, posterDims, ratio, shapeD, textLine, unproject, unrot, worldSize} from '../core/geo/geo.js';
import {ensureSky} from './sky-loader.js';
import {applyTexture, hasPaper, rng, texMode, textureBase} from '../render/paper.js';
import {composeInto} from '../render/compose.js';
import type {PrintBoost} from '../render/print-boost.js';
/** Renfort pour l'impression : code chargé à la demande (le Worker d'export l'embarque ; la page n'en a besoin qu'en repli, et seulement avec un niveau choisi) */
async function boostFn(level?: PrintBoost){ if(!level || level==='none') return undefined; const {boostCanvas}=await import('../render/print-boost.js'); return (c: Parameters<typeof boostCanvas>[0],w: number,h: number)=>boostCanvas(c,w,h,level); }
import {finishMap} from '../render/marker-fade.js';
import {loupeFromVectors, loupeGeom, loupeOn, loupePlace, loupeSide} from '../render/loupe.js';
import {mapColors} from '../render/night-city.js';
import {maskToAlpha, overflowExt, overflowFromVectors, overflowOn, overflowView} from '../render/overflow.js';
import type {Rect} from '../core/geo/geo.js';
import type {MapView} from '../render/poster-types.js';
import type {UiState} from '../core/ui-state.js';
type UiLabels = UiState['mapLabels'];
import {CART_ROWS, POLA_ROWS, cartDed, drawPoster, fitSink, setFitSink, souvenirFoot} from '../render/poster.js';
import {mlLabels, mlLive, checkDataBanner, drawVectors, initMaplibre, mlKeepAlive, mlRestyle, mlUpdateView, renderMaplibreOffscreen} from '../map/engines.js';
import {$, setStatus, toast} from '../core/dom.js';
import {mockView} from '../core/ui-signals.js';
import {slug} from '../core/text.js';
import {fontsReady, loadFonts} from '../render/fonts.js';
import {onUi, openDialog, placeAt, safeCheck, safeLayout, setBusy} from '../core/port.js';
import {geom} from '../render/layout.js';
import {ensureQr, qrInfo, qrPainter} from '../render/qr-hook.js';
import {ensureWave, waveInfo, wavePainter} from '../render/wave-hook.js';
import {journalLayout} from '../render/layout-journal.js';
import {setJournal} from '../core/journal.js';
import {fitState} from '../core/fit.js';
import {update} from '../core/doc/store.js';
import {emit} from '../core/events.js';
import {perf} from '../core/perf.js';
import {bumpThumbs} from '../core/thumbs.js';
import {ready} from '../render/illustration-image.js';
import {consent, needConsent} from '../services/consent.js';
import {mlLib, mlMap, osmData} from '../map/map-state.js';
import {saveState} from '../storage/documents.js';
import {doc, ui} from '../core/doc/state.js';
import {Place} from '../core/doc/schema.js';
import {layoutOf, needsPlace2, traitsOf} from '../content/layouts/index.js';
// ---------- Aperçu ----------
const cvU=$<HTMLCanvasElement>('cv-under'), cvO=$<HTMLCanvasElement>('cv-over'), cvT=$<HTMLCanvasElement>('cv-tex'), vecC=$<HTMLCanvasElement>('vec-canvas'), slot=$<HTMLDivElement>('slot'), poster=$<HTMLDivElement>('poster'), stage=$<HTMLDivElement>('stage');
function layoutPreview(){
  const SW=stage.clientWidth, SH=stage.clientHeight, small=innerWidth<900;
  const pad = small ? (SH<260 ? 8 : 14) : 36, FAB=54;
  const RATIO=ratio(), fit=(aw: number,ah: number)=>Math.min(aw,ah/RATIO);
  // Boutons flottants : à droite ou en bas, selon ce qui laisse l'affiche la plus grande ; masqués si l'aperçu est une vignette
  let mode='side', w: number;
  if(!small) w=fit(SW-pad*2,SH-pad*2);
  else if(SH<250){ mode='none'; w=fit(SW-pad*2,SH-pad*2); }
  else{ const side=SH>=264?fit(SW-pad*2-FAB,SH-pad*2):0, bot=fit(SW-pad*2,SH-pad*2-FAB); if(bot>side+1){ mode='bottom'; w=bot; } else w=side; }
  stage.dataset.fab=mode;
  w=Math.max(60,w)*(ui.framing ? ui.vzoom : 1); const h=w*RATIO;   // zoom de la vue (Modification) : l'affiche est réellement plus grande, les gestes restent exacts
  if(mode==='bottom') poster.style.marginBottom=FAB+'px'; else poster.style.marginBottom='';
  if(mode==='side') poster.style.marginRight=FAB+'px'; else poster.style.marginRight='';
  ui.posterCss={w,h}; ui.dpr=Math.min(window.devicePixelRatio||1,ui.framing && ui.vzoom>1 ? 2 : 3);
  poster.style.width=w+'px'; poster.style.height=h+'px';
  // Sources de la carte : juste sous l'affiche, alignées sur son bord droit (hors de l'affiche, dans la marge de la scène)
  Object.assign($('map-credit').style,{left:poster.offsetLeft+'px',width:w+'px',top:(poster.offsetTop+h+2)+'px'});
  for(const cv of [cvU,cvO,cvT]) surface.fit(cv,w*ui.dpr,h*ui.dpr);   // chaque couche est entièrement redessinée ensuite
  const G=geom(doc,w,h), g=G.map; ui.slotCss=g; ui.geomCss=G;
  const clip=g.shape && g.shape!=='circle' ? `path('${shapeD(g.shape,g.w,g.h)}')` : '';
  Object.assign(slot.style,{left:g.x+'px',top:g.y+'px',width:g.w+'px',height:g.h+'px',clipPath:clip});
  slot.classList.toggle('circle',!!g.circle);
  // Deux lieux : la vue non éditée est une image figée ; la toucher la rend éditable
  const other=G.rects ? G.rects[1-(doc.places.active||0)] : null, ps=$('place-switch');
  ps.hidden=!other; if(other){ Object.assign(ps.style,{left:other.x+'px',top:other.y+'px',width:other.w+'px',height:other.h+'px'}); ps.querySelector('span')!.textContent=`Modifier le lieu ${2-(doc.places.active||0)}`; ps.classList.toggle('mini',other.w<170); }
  if(G.sky) ensureSky();
  drawTexture();
  surface.fit(vecC,g.w*ui.dpr,g.h*ui.dpr);
  safeLayout();
  drawUnder(); renderMap(true);
  emit('layout:changed');   // contour de l'illustration en Modification (editIntent)
}
/** Amène un élément des réglages en vue en ne faisant défiler que la zone des réglages (.tabbody) : scrollIntoView
 *  fait aussi défiler les ancêtres, page comprise, et sortait l'affiche de l'écran sur mobile (accord refusé, #59). */
const panelScroll = {
  to(el: Element | null | undefined, block: ScrollLogicalPosition='start', smooth=false){
    const tb=el?.closest?.('.tabbody'); if(!tb){ el?.scrollIntoView?.({block}); return; }
    const r=el!.getBoundingClientRect(), t=tb.getBoundingClientRect();
    const d = block==='nearest' ? (r.top<t.top ? r.top-t.top : r.bottom>t.bottom ? Math.min(r.bottom-t.bottom, r.top-t.top) : 0) : r.top-t.top-8;
    if(d) tb.scrollTo({top:tb.scrollTop+d, behavior:smooth?'smooth':'auto'});
  }
};
/** Surfaces de l'aperçu : redimensionnement sans réallocation inutile, suivi de la densité de pixels */
const surface = {
  /** Redimensionne un canevas seulement si sa taille change : réaffecter width / height l'efface et réalloue sa mémoire */
  fit(cv: HTMLCanvasElement,w: number,h: number){
    w=Math.max(1,Math.round(w)); h=Math.max(1,Math.round(h));
    if(cv.width===w && cv.height===h) return false;
    cv.width=w; cv.height=h; return true;
  },
  /** Prévient quand la densité de pixels change sans redimensionnement (fenêtre déplacée vers un autre écran, zoom du navigateur) */
  watchDpr(onChange: (dpr: number)=>void){
    let mql: MediaQueryList | null=null;
    const handler=()=>{ arm(); onChange(window.devicePixelRatio||1); };
    const arm=()=>{ mql?.removeEventListener('change',handler); mql=matchMedia(`(resolution: ${window.devicePixelRatio||1}dppx)`); mql.addEventListener('change',handler); };
    arm();
    return ()=>mql?.removeEventListener('change',handler);
  }
};
function drawUnder(){
  const ctx=cvU.getContext('2d')!, g=drawPoster(ctx,cvU.width,cvU.height,'under');
  if(g.rects){   // vue figée du lieu non édité
    const r=g.rects[1-(doc.places.active||0)];
    ctx.save(); clipMap(ctx,r); ctx.fillStyle=mapColors().land; ctx.fillRect(r.x,r.y,r.w,r.h);
    if(ui.snap && ui.snap.key===snapKey()) ctx.drawImage(ui.snap.canvas,r.x,r.y,r.w,r.h); else scheduleSnap();
    ctx.restore();
  }
}
// ---------- Deux lieux : image de la vue non éditée ----------
function otherView(){ return doc.places.place2 || {center:{...doc.places.center},zoom:doc.places.zoom,marker:{...doc.places.marker},bearing:doc.places.bearing,pitch:doc.places.pitch}; }
function snapKey(){ const r=ui.geomCss?.rects?.[1-(doc.places.active||0)]; return JSON.stringify([ui.engine,otherView(),doc.style.colors,doc.style.stroke,doc.style.waterScale,doc.style.trace,doc.style.layers,doc.style.layerTone,doc.style.effects,doc.style.shadow,doc.style.coast,doc.style.layerOrder,doc.style.print,doc.style.mapLabels,r&&Math.round(r.w),r&&Math.round(r.h),!!osmData]); }
let snapT=0, snapBusy=false, snapLabels: UiLabels[number]=null;
function scheduleSnap(){ clearTimeout(snapT); snapT=setTimeout(makeSnap,250); }
async function makeSnap(){
  const G=ui.geomCss; if(!G?.rects || snapBusy) return;
  const r=G.rects[1-(doc.places.active||0)], key=snapKey(), w=Math.round(r.w*ui.dpr), h=Math.round(r.h*ui.dpr);
  snapBusy=true;
  try{ const canvas=await renderView(otherView(),w,h);
    if(ui.engine==='maplibre' && consent) snapLabels=await mlLabels(otherView(),REF_W,REF_W*r.h/r.w);
    if(canvas){ ui.snap={canvas,key}; drawUnder(); scheduleOver(); } }
  catch(e){ console.warn('vue figée',e); } finally{ snapBusy=false; }
}
/** Carte d'une vue quelconque, à la taille demandée (px) : MapLibre hors écran, ou vecteurs du moteur Fichier */
async function renderView(view: Place,wPx: number,hPx: number): Promise<HTMLCanvasElement | null> {
  if(ui.engine==='maplibre'){ if(mlLib!=='ok' || !consent) return null; return finishCanvas((await renderMaplibreOffscreen(wPx,hPx,view)).canvas,{...view,marker:view.marker}); }
  if(!osmData) return null;
  const cv=document.createElement('canvas'); cv.width=wPx; cv.height=hPx; const c=cv.getContext('2d')!;
  c.fillStyle=mapColors().land; c.fillRect(0,0,wPx,hPx); drawVectors(c,{x:0,y:0,w:wPx,h:hPx},osmData,view); return finishCanvas(cv,view);
}
/** Dégradé du repère (#187, lot 19, si la vue est donnée) et tirage (#187, lot 10) posés sur une carte déjà dessinée */
function finishCanvas(cv: HTMLCanvasElement,view?: MapView){ finishMap(cv.getContext('2d',{willReadFrequently:true})!,cv.width,cv.height,view); return cv; }
/** Change le lieu édité (gabarit Deux lieux) : la carte interactive passe sur l'autre cadre */
function setActivePlace(i: number){
  if(!needsPlace2(doc.style.layout) || i===(doc.places.active||0)) return;
  const cur={center:doc.places.center,zoom:doc.places.zoom,marker:doc.places.marker,bearing:doc.places.bearing,pitch:doc.places.pitch}, o=otherView();
  update(_s=>(_s.places.bearing=o.bearing??0)); update(_s=>(_s.places.pitch=o.pitch??0)); update(_s=>(_s.places.center=o.center)); update(_s=>(_s.places.zoom=o.zoom)); update(_s=>(_s.places.marker=o.marker)); update(_s=>(_s.places.place2=cur)); update(_s=>(_s.places.active=i as 0|1)); ui.snap=null;
  
  layoutPreview(); if(mlMap) mlRestyle(); saveState();
  toast(`Lieu ${i+1} : cadrez la carte et placez son repère`);
}
function drawOver(){ if(doc.wave.bars && !wavePainter.paint) void ensureWave().then(scheduleOver);   // onde sonore (#167)
  if(doc.qr.content && !qrPainter.paint) void ensureQr().then(scheduleOver);   // code QR (#141) : module chargé à la demande, puis nouveau dessin
  const act=doc.places.active||0, L: UiLabels=[];   // noms sur la carte (#187, lot 11) : un jeu par lieu
  if(ui.engine==='maplibre'){ L[act]=mlLive.labels; L[1-act]=snapLabels; } else L[0]=L[1]=osmData?.labels;
  ui.mapLabels=L;
  ui.overflow=overflowOn() ? overflowSources() : undefined;   // débord de l'eau (#187, lot 12)
  ui.loupe=loupeSource();   // loupe (#187, lot 18)
  const ctx=cvO.getContext('2d')!; ctx.clearRect(0,0,cvO.width,cvO.height); setFitSink({}); ui.journal=[]; qrInfo.fresh=false; waveInfo.fresh=false;
  const g=drawPoster(ctx,cvO.width,cvO.height,'over'); const fit=fitSink; setFitSink(null); showFit(fit!); journalLayout(g); describePoster();
  const entries=ui.journal; ui.journal=null; setJournal(entries);
  if(!waveInfo.fresh) waveInfo.v=null;
  if(!qrInfo.fresh) qrInfo.v=null;   // aucun code dessiné à ce passage
  else perf.end('qr-visible','qr');   // code QR visible (#149)
  if(waveInfo.fresh) perf.end('onde-prete','onde');   // onde sonore dessinée (#167)
  holeUnderQr(entries.find(e=>e.kind==='qr'));
  emit('over:drawn'); emit('qr:placed'); emit('wave:placed');   // zone de prise du code et choix « Code QR » de la Modification (#146)
  safeCheck(entries.filter(e=>!['map','illustration','plate','ornament','sky'].includes(e.kind)).map(e=>({k:e.kind,...e.bbox})),cvO.width,cvO.height); perf.end('reglage','aperçu'); perf.end('decrire-adoption','aperçu');
  // Un texte peut déplacer la carte (dédicace passée sur deux lignes, ou revenue sur une) : son cadre est replacé
  // (comparaison en fraction de la hauteur : le canevas est arrondi au pixel, pas la taille CSS de l'affiche)
  const s=ui.slotCss, H=ui.posterCss.h, Hc=cvO.height;
  if(s && H && Hc && (Math.abs(g.map.h/Hc-s.h/H)>0.002 || Math.abs(g.map.y/Hc-s.y/H)>0.002)) layoutPreview(); }
/** Code QR (#141) : le papier ne passe jamais sous le code, même à l'aperçu (calque de texture au-dessus) : le calque est évidé à son emprise */
function holeUnderQr(q?: {bbox: {x1: number; y1: number; x2: number; y2: number}}){
  if(!hasPaper() || (!q && !qrHole)) return;
  if(!q && qrHole){ qrHole=false; drawTexture(); return; }
  drawTexture(); qrHole=true; const k=cvT.width/cvO.width, b=q!.bbox;
  cvT.getContext('2d')!.clearRect(Math.floor(b.x1*k),Math.floor(b.y1*k),Math.ceil((b.x2-b.x1)*k)+1,Math.ceil((b.y2-b.y1)*k)+1);
}
let qrHole=false;
/** Texte de remplacement de l'aperçu (lecteurs d'écran) : gabarit, thème, orientation et textes affichés */
function describePoster(){
  if(doc.kind!=='map'){ const txt=['title','subtitle'].map(textLine).filter(Boolean).join(', ');
    const d=`Aperçu de l'affiche ${doc.kind==='map-illustration'?'carte et illustration':'illustrée'}${ready()?'':' (illustration à importer)'}${txt?' : '+txt:''}`; if(cvO.getAttribute('aria-label')!==d) cvO.setAttribute('aria-label',d); return; }
  const lay=(LAYOUTS.find(l=>l[0]===doc.style.layout)||[,''])[1], th=THEMES[doc.style.theme]?.name||'personnalisé';
  const txt=['title','subtitle','dedication','names','date'].map(textLine).filter(Boolean).join(', ');
  const d=`Aperçu de l'affiche, gabarit ${lay}, thème ${th}, ${doc.output.orientation==='landscape'?'paysage':'portrait'}${txt?' : '+txt:''}`;
  if(cvO.getAttribute('aria-label')!==d) cvO.setAttribute('aria-label',d);
}
/** Signale dans l'étape L'histoire les lignes réduites automatiquement pour tenir dans l'affiche */
const FIT_NAMES: Record<string, string>={title:'titre',subtitle:'sous-titre',coords:'coordonnées',dedication:'dédicace',names:'noms',date:'date'};
let fitPrev='';
function showFit(fit: Record<string, number>){
  const key=JSON.stringify([fit,doc.style.typography.dedWrap]); if(key===fitPrev) return; fitPrev=key;
  
  // Dédicace réduite sur une seule ligne : proposer de la passer sur deux lignes
  const twoLines=!!(fit.dedication && doc.style.typography.dedWrap!=='two-lines' && textLine('dedication').includes(' ') && dedWrapsOnce()<2);
  fitState.value={fit:{...fit},twoLines};   // lu par l'étape L'histoire (src/ui/step-story.tsx)
}
/** Nombre de lignes de la dédicace dans le rendu courant (gabarit Souvenir ou cartouche) */
function dedWrapsOnce(){
  const d=posterDims(), g=geom(doc,d.W,d.H);
  if(!g.land && layoutOf(doc.style.layout).portrait.paint==='souvenir') return souvenirFoot(d.W,g.U,g.m).L.lines.length;
  return g.text ? cartDed(traitsOf(doc.style.layout).rows==='photo'?POLA_ROWS:CART_ROWS,g.text.maxW/g.U).L.lines.length : 1;
}
// ---------- Débord du cadre (#187, lot 12) : eau du cadre agrandi, par lieu ----------
/** Moteur Fichier : tirée des vecteurs (gardée tant que la vue, le cadre et les données ne changent pas) ; moteur GPU : rendue hors écran
 *  après une pause (la précédente n'est plus montrée dès que la vue change) */
const ovCache=new Map<number,{key: string; cv: CanvasImageSource | null}>(); let ovT=0;
function overflowSources(){
  const g=geom(doc,cvO.width,cvO.height);
  return g.places.map((p,i)=>{
    const key=JSON.stringify([ui.engine,p.rect,p.view,doc.style.overflow.reach,doc.style.waterScale,!!osmData && (osmData.count)]), hit=ovCache.get(i);
    if(hit?.key===key) return hit.cv;
    if(ui.engine!=='maplibre'){ const cv=osmData ? overflowFromVectors(osmData,p.rect,p.view) : null; ovCache.set(i,{key,cv}); return cv; }
    clearTimeout(ovT); ovT=setTimeout(()=>void gpuOverflow(i,key,p.rect,p.view),300) as unknown as number;
    return null;
  });
}
async function gpuOverflow(i: number,key: string,r: Rect,view: MapView){
  if(mlLib!=='ok' || !consent) return;
  const e=overflowExt(r);
  try{ const {canvas}=await renderMaplibreOffscreen(e.w,e.h,overflowView(view,r,e.w),{mask:'water'}); ovCache.set(i,{key,cv:maskToAlpha(canvas)}); scheduleOver(); }
  catch(err){ console.warn('débord',err); }
}
// ---------- Loupe (#187, lot 18) : carte agrandie du médaillon ----------
/** Moteur Fichier : tirée des vecteurs ; moteur GPU : rendue hors écran après une pause (la précédente reste montrée en attendant) */
let loupeMemo: {key: string; cv: CanvasImageSource | null} | null=null, loupeT=0;
const mapStyleKey=()=>[doc.style.colors,doc.style.stroke,doc.style.waterScale,doc.style.trace,doc.style.layers,doc.style.layerTone,doc.style.effects,doc.style.shadow,doc.style.coast,doc.style.layerOrder,doc.style.print];
function loupeSource(): CanvasImageSource | null {
  const o=loupeOn(); if(!o || doc.kind==='illustration') return null;
  const g=geom(doc,cvO.width,cvO.height), p=loupePlace(g), lg=loupeGeom(p.rect,p.view,o), side=loupeSide(lg);
  const key=JSON.stringify([ui.engine,lg.view,side,mapStyleKey(),!!osmData && osmData.count]);
  if(loupeMemo?.key===key) return loupeMemo.cv;
  if(ui.engine!=='maplibre'){ loupeMemo={key,cv:osmData ? loupeFromVectors(osmData,p.rect,p.view) : null}; return loupeMemo.cv; }
  clearTimeout(loupeT); loupeT=setTimeout(()=>void gpuLoupe(key,side,lg.view),300) as unknown as number;
  return loupeMemo?.cv ?? null;
}
async function gpuLoupe(key: string,side: number,view: MapView){
  if(mlLib!=='ok' || !consent) return;
  try{ const {canvas}=await renderMaplibreOffscreen(side,side,view); loupeMemo={key,cv:finishCanvas(canvas)}; scheduleOver(); }
  catch(err){ console.warn('loupe',err); }
}
let rafO=0, rafM=0;
function scheduleOver(){ if(!rafO) rafO=requestAnimationFrame(()=>{rafO=0;drawOver()}); }
function renderMap(viewChanged?: boolean){
  if(doc.kind==='illustration'){ $('ml-map').hidden=true; vecC.hidden=true; mlKeepAlive(false); scheduleOver(); return; }   // pas de carte : aucune requête de tuiles
  const isML = ui.engine==='maplibre';
  $('ml-map').hidden = !isML;
  vecC.hidden = isML;
  mlKeepAlive(isML);
  if(isML){ if(!mlMap) initMaplibre(); if(viewChanged) mlUpdateView(); if(mlLib==='loading') setStatus('Chargement de la librairie MapLibre…','busy'); }
  else scheduleOp();
  scheduleOver();
}
function scheduleOp(){ if(!rafM) rafM=requestAnimationFrame(()=>{rafM=0;drawOp()}); }
function drawOp(){
  const ctx=vecC.getContext('2d')!, r={x:0,y:0,w:vecC.width,h:vecC.height};
  ctx.fillStyle=mapColors().land; ctx.fillRect(0,0,r.w,r.h);
  if(osmData){ drawVectors(ctx,r,osmData); finishCanvas(vecC,doc.places); }
  checkDataBanner();
}
function redrawAll(restyle?: boolean){ drawUnder(); if(restyle) mlRestyle(); renderMap(false); saveState(); }
/** Après une modification de l'état : redessine ce qui en dépend, puis enregistre (différé, cf. saveState).
 *  Par défaut, la couche du dessus (textes, repères) ; cards : vignettes ; all : fond, carte et style MapLibre. */
function changed(o: {all?: boolean; cards?: boolean}={}){
  perf.start('reglage', o.all && ui.engine==='maplibre' && mlMap ? 'carte' : '');   // mesuré jusqu'à l'aperçu (ou la carte GPU) redessiné
  if(o.cards) bumpThumbs();
  if(o.all) redrawAll(true);
  else { scheduleOver(); saveState(); }
}

// Gestes du canvas vectoriel (glisser, pincer, molette, toucher)
(function(){
  const pts=new Map<number, {x: number; y: number}>(); let moved=false, startD=0, startZ=0, last={x:0,y:0}, start={x:0,y:0};
  vecC.addEventListener('pointerdown',e=>{ try{ vecC.setPointerCapture(e.pointerId); }catch(_){ /* geste simulé par les essais (#135) : aucun pointeur réel à capturer */ } pts.set(e.pointerId,{x:e.clientX,y:e.clientY}); if(pts.size===1){moved=false; start={x:e.clientX,y:e.clientY};} last={x:e.clientX,y:e.clientY};
    if(pts.size===2){ const [a,b]=[...pts.values()]; startD=Math.hypot(a.x-b.x,a.y-b.y); startZ=doc.places.zoom; } });
  vecC.addEventListener('pointermove',e=>{
    if(!pts.has(e.pointerId)) return; pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pts.size===2){ const [a,b]=[...pts.values()]; const d=Math.hypot(a.x-b.x,a.y-b.y); if(startD>0){ update(_s=>(_s.places.zoom=clamp(startZ+Math.log2(d/startD),10,18))); moved=true; renderMap(); } return; }
    const dx=e.clientX-last.x, dy=e.clientY-last.y; if(Math.hypot(e.clientX-start.x,e.clientY-start.y)>4) moved=true;
    last={x:e.clientX,y:e.clientY};
    const S=worldSize(ui.slotCss.w,doc.places.zoom), w=unrot(dx,dy,doc.places.bearing);   // carte tournée : le geste suit l'écran
    update(_s=>(_s.places.center={lon:doc.places.center.lon-w.x/S*360, lat:imerc(merc(doc.places.center.lat)+w.y*2*Math.PI/S)}));
    renderMap();
  });
  const up=(e: PointerEvent)=>{ const wasTap=!moved && pts.size===1; pts.delete(e.pointerId); if(pts.size<2) startD=0; if(pts.size===1){ const q=[...pts.values()][0]; last={x:q.x,y:q.y}; moved=true; }
    if(wasTap && ui.placing){ const rc=vecC.getBoundingClientRect(); const ll=unproject(e.clientX-rc.left,e.clientY-rc.top,{x:0,y:0,w:rc.width,h:rc.height},doc.places); placeAt(ll.lat,ll.lon); }
    if(pts.size===0) saveState(); };
  vecC.addEventListener('pointerup',up); vecC.addEventListener('pointercancel',up);
  // Clavier (la carte MapLibre a le sien) : flèches = 10 % du cadre (Maj : 50 %), + / − = zoom, Entrée = repère au centre en mode placement
  vecC.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey) return;
    const d=({ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]} as Record<string, number[]>)[e.key];
    if(d){ const f=e.shiftKey?0.5:0.1, S=worldSize(ui.slotCss.w,doc.places.zoom), dx=d[0]*f*ui.slotCss.w, dy=d[1]*f*ui.slotCss.h;
      const w=unrot(dx,dy,doc.places.bearing); update(_s=>(_s.places.center={lon:doc.places.center.lon+w.x/S*360, lat:imerc(merc(doc.places.center.lat)-w.y*2*Math.PI/S)})); }
    else if(e.key==='+'||e.key==='='||e.key==='-'||e.key==='_'){ update(_s=>(_s.places.zoom=clamp(doc.places.zoom+(e.key==='+'||e.key==='='?0.5:-0.5),10,18))); }
    else if(e.key==='Enter' && ui.placing){ placeAt(doc.places.center.lat,doc.places.center.lon); }
    else return;
    e.preventDefault(); renderMap(); saveState();
  });
  vecC.addEventListener('wheel',e=>{ e.preventDefault(); update(_s=>(_s.places.zoom=clamp(doc.places.zoom-e.deltaY*0.0025,10,18))); renderMap(); saveState(); },{passive:false});
})();

// ---------- Papier : textures générées (aucune image) ----------
// Base de largeur fixe (1240 px) agrandie à la taille voulue : le grain est le même à l'aperçu et à l'export.
// Papier clair : fusion « multiply » (assombrit légèrement) ; papier sombre : « screen » sur la texture inversée.
/** Aperçu : calque de texture au-dessus de l'affiche, fondu par CSS (mix-blend-mode) comme à l'export */
function drawTexture(){
  const on=hasPaper(); cvT.hidden=!on; if(!on) return;
  cvT.style.mixBlendMode=texMode();
  const c=cvT.getContext('2d')!; c.clearRect(0,0,cvT.width,cvT.height); c.drawImage(textureBase(doc.style.texture||'none',cvT.width>cvT.height,texMode()==='screen',!!doc.style.folds),0,0,cvT.width,cvT.height);
}

// ---------- Composition complète (export et aperçu au mur) ----------
/** Prépare une composition : polices, ciel, cartes MapLibre rendues (une par lieu) ; le reste se dessine avec composeInto, sur la page ou dans le Worker */
async function prepareCompose(W: number,H: number,step: (msg: string)=>void=()=>{},withMaps=true){
  if(doc.qr.content) await ensureQr();   // code QR (#141)
  if(doc.wave.bars) await ensureWave();   // onde sonore (#167)
  step('Chargement des polices…'); await loadFonts(); const fontWarn=!fontsReady();
  const g=geom(doc,W,H); if(g.sky){ step('Chargement du ciel…'); await ensureSky(); }
  let warn=false, loupe: HTMLCanvasElement | null=null; const imgs: HTMLCanvasElement[]=[], labels: UiLabels=[], overflow: HTMLCanvasElement[]=[];
  if(ui.engine==='maplibre' && withMaps){
    step('Rendu vectoriel haute définition…');
    for(const [i,p] of g.places.entries()){ const r=await renderMaplibreOffscreen(Math.round(p.rect.w),Math.round(p.rect.h),p.view); imgs[i]=r.canvas; warn=warn||r.warn;
      labels[i]=await mlLabels(p.view,REF_W,REF_W*p.rect.h/p.rect.w);   // noms sur la carte (#187, lot 11)
      if(overflowOn()){ const e=overflowExt(p.rect); overflow[i]=maskToAlpha((await renderMaplibreOffscreen(e.w,e.h,overflowView(p.view,p.rect,e.w),{mask:'water'})).canvas); } }   // débord de l'eau (#187, lot 12)
    const lo=loupeOn(); if(lo){ const p=loupePlace(g), lg=loupeGeom(p.rect,p.view,lo), s=loupeSide(lg); loupe=finishCanvas((await renderMaplibreOffscreen(s,s,lg.view)).canvas); }   // loupe (#187, lot 18)
  } else if(ui.engine!=='maplibre') step('Re-projection des vecteurs…');
  return {imgs,labels,overflow,loupe,warn,fontWarn};
}
/** Composition sur le fil principal (aperçu au mur, références) : canevas de la page */
async function composePoster(W: number,H: number,step: (msg: string)=>void=()=>{},extra: Partial<typeof ui>={},boost?: PrintBoost){
  const {imgs,labels,overflow,loupe,warn,fontWarn}=await prepareCompose(W,H,step);
  const cv=document.createElement('canvas'); cv.width=W; cv.height=H; const ctx=cv.getContext('2d')!;
  composeInto(ctx,{doc:doc,W,H,maps:imgs,labels,overflow,loupe,osm:osmData,ui:{...ui,...extra},engine:ui.engine,boost:await boostFn(boost)});
  for(const c of [...imgs,loupe]) if(c){ c.width=c.height=0; }   // rendus MapLibre intermédiaires : mémoire rendue tout de suite (iOS)
  return {canvas:cv,warn,fontWarn};
}
/** Export sur le fil principal (repli du Worker) : composé sur un OffscreenCanvas quand il existe, comme dans le Worker.
 *  Un canevas de page et un OffscreenCanvas ne rastérisent pas tout à fait pareil (bords du masque de découpe de la carte, à
 *  quelques niveaux près) : le fichier est donc le même par les deux chemins. Renvoie l'image encodée (PNG, ou JPEG pour le PDF). */
async function composeForExport(W: number,H: number,pdf: boolean,step: (msg: string)=>void=()=>{}){
  const type=pdf?'image/jpeg':'image/png', quality=pdf?0.95:undefined;
  if(typeof OffscreenCanvas!=='undefined' && 'convertToBlob' in OffscreenCanvas.prototype){
    const {imgs,labels,overflow,loupe,warn,fontWarn}=await prepareCompose(W,H,step);
    const cv=new OffscreenCanvas(W,H);
    composeInto(cv.getContext('2d') as OffscreenCanvasRenderingContext2D,{doc:doc,W,H,maps:imgs,labels,overflow,loupe,osm:osmData,ui,engine:ui.engine,boost:await boostFn(doc.output.boost)});
    for(const c of [...imgs,loupe]) if(c){ c.width=c.height=0; }
    step(pdf?'Création du PDF…':'Encodage PNG…');
    const blob=await cv.convertToBlob({type,quality}); cv.width=cv.height=0;
    return {blob,warn,fontWarn};
  }
  const {canvas:cv,warn,fontWarn}=await composePoster(W,H,step,{},doc.output.boost);
  step(pdf?'Création du PDF…':'Encodage PNG…');
  const blob=await new Promise<Blob>((res,rej)=>cv.toBlob(b=>b?res(b):rej(new Error('l\'image n\'a pas pu être encodée (mémoire insuffisante ?)')),type,quality));
  cv.width=cv.height=0;   // pixels libérés avant d'assembler le fichier final (limite mémoire des canevas sur iOS)
  return {blob,warn,fontWarn};
}

// ---------- Aperçu au mur ----------
const WALLS=[['Blanc cassé','#ECE8E1'],['Sauge','#C7D1C1'],['Terracotta','#C98B6B'],['Béton','#9C9C99'],['Nuit','#2B2F36']];
const FRAMES=[['Chêne','oak'],['Noir','#1B1B1B'],['Blanc','#F4F4F2'],['Doré','gold']];
const mock: {wall: number; frame: number; mat: boolean; poster: HTMLCanvasElement | null}={wall:0,frame:0,mat:true,poster:null};
async function openMockup(){
  if(ui.engine==='maplibre' && !needConsent(()=>openMockup())) return;
  if(ui.engine!=='maplibre' && !osmData){ toast('Chargez d\'abord la carte (menu « À propos et dépannage »).',true); return; }
  setBusy(true,'Préparation de l\'aperçu…'); let ok=false;
  try{ const d=posterDims(), k=1100/Math.max(d.W,d.H); mock.poster=(await composePoster(Math.round(d.W*k),Math.round(d.H*k),t=>{ $('busy-text').textContent=t; })).canvas;
    drawMockup(); ok=true; }
  catch(e){ console.error(e); toast('Aperçu impossible : '+((e as Error).message||e),true); }
  finally{ setBusy(false); }
  if(ok) openDialog('mockup');
}
function drawMockup(){
  const P=mock.poster; if(!P) return;
  const land=P.width>P.height, SW=land?1800:1400, SH=land?1350:1750, cv=$<HTMLCanvasElement>('mock-cv'); cv.width=SW; cv.height=SH; const c=cv.getContext('2d')!;
  const wall=WALLS[mock.wall][1];
  c.fillStyle=wall; c.fillRect(0,0,SW,SH);
  let g=c.createLinearGradient(0,0,0,SH); g.addColorStop(0,'rgba(255,255,255,0.10)'); g.addColorStop(0.7,'rgba(0,0,0,0)'); g.addColorStop(1,'rgba(0,0,0,0.12)'); c.fillStyle=g; c.fillRect(0,0,SW,SH);
  c.fillStyle='rgba(0,0,0,0.10)'; c.fillRect(0,SH*0.93,SW,SH*0.07); c.fillStyle='rgba(255,255,255,0.08)'; c.fillRect(0,SH*0.93,SW,3);
  // cadre
  const ph=land?SH*0.56:SH*0.62, pw=ph*P.width/P.height, mat=mock.mat?pw*0.08:0, fw=pw*0.045;
  const ow=pw+2*mat+2*fw, oh=ph+2*mat+2*fw, ox=(SW-ow)/2, oy=SH*0.42-oh/2;
  c.save(); c.shadowColor='rgba(0,0,0,0.38)'; c.shadowBlur=46; c.shadowOffsetY=22; c.fillStyle='#000'; c.fillRect(ox,oy,ow,oh); c.restore();
  const fr=FRAMES[mock.frame][1];
  if(fr==='oak'){ c.fillStyle='#B98A5C'; c.fillRect(ox,oy,ow,oh); const R=rng(7); c.globalAlpha=0.18;
    for(let i=0;i<140;i++){ const y=oy+R()*oh; c.strokeStyle=R()>0.5?'#7A5434':'#E2BC8E'; c.lineWidth=1+R()*2; c.beginPath(); c.moveTo(ox,y); c.bezierCurveTo(ox+ow*0.3,y+R()*8-4,ox+ow*0.7,y+R()*8-4,ox+ow,y); c.stroke(); } c.globalAlpha=1; }
  else if(fr==='gold'){ g=c.createLinearGradient(ox,oy,ox+ow,oy+oh); g.addColorStop(0,'#E6C979'); g.addColorStop(0.5,'#B8913E'); g.addColorStop(1,'#E1C470'); c.fillStyle=g; c.fillRect(ox,oy,ow,oh); }
  else { c.fillStyle=fr; c.fillRect(ox,oy,ow,oh); }
  c.strokeStyle='rgba(255,255,255,0.25)'; c.lineWidth=2; c.strokeRect(ox+1,oy+1,ow-2,oh-2);
  c.strokeStyle='rgba(0,0,0,0.35)'; c.strokeRect(ox+fw-1,oy+fw-1,ow-2*fw+2,oh-2*fw+2);
  if(mat){ c.fillStyle='#F7F5F0'; c.fillRect(ox+fw,oy+fw,ow-2*fw,oh-2*fw); c.strokeStyle='rgba(0,0,0,0.18)'; c.lineWidth=2; c.strokeRect(ox+fw+mat-1,oy+fw+mat-1,pw+2,ph+2); }
  c.drawImage(P,ox+fw+mat,oy+fw+mat,pw,ph);
  g=c.createLinearGradient(ox,oy,ox+ow,oy+oh); g.addColorStop(0,'rgba(255,255,255,0.10)'); g.addColorStop(0.45,'rgba(255,255,255,0)'); c.fillStyle=g; c.fillRect(ox+fw,oy+fw,ow-2*fw,oh-2*fw);
  mockView.value={wall:mock.wall,frame:mock.frame,mat:mock.mat};   // chips et case se déduisent de ce signal (src/ui/dialog-contents.tsx)
}
function downloadMockup(){
  $<HTMLCanvasElement>('mock-cv').toBlob(b=>{ if(!b) return; const a=document.createElement('a'); a.href=URL.createObjectURL(b); a.download=`apercu-au-mur-${slug(doc.texts.title)}.png`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href),5000); },'image/png');
}

// Demandes du port (src/core/port.ts) réalisées ici
onUi('renderMap', renderMap);
onUi('scheduleOver', scheduleOver);
onUi('drawUnder', drawUnder);


export {panelScroll, surface, FIT_NAMES, FRAMES, WALLS, applyTexture, changed, composeForExport, composePoster, prepareCompose, downloadMockup, drawMockup, drawOp, drawOver, drawTexture, drawUnder, layoutPreview, mock, openMockup, poster, redrawAll, renderMap, scheduleOver, setActivePlace, slot, stage, textureBase};
