/* City Map Studio — Interface : historique, construction de l'interface, synchronisation des réglages, polices.
 * Module ES (#102), importé par src/app/main.ts ; réuni en un seul script par le build (scripts/build.mjs).
 * Découpage (#119) : taille du texte et coordonnées → panel-coords.ts, position et recherche → panel-search.ts. */
import {$, h, pressed, setSeg, toast} from '../core/dom.js';
import {replaceState, update} from '../core/doc/store.js';
import {clamp} from '../core/geo/geo.js';
import {mlRestyle, mlZoom} from '../map/engines.js';
import {changed, downloadMockup, drawMockup, drawTexture, drawUnder, FIT_NAMES, FRAMES, layoutPreview, mock, openMockup, redrawAll, renderMap, scheduleOver, setActivePlace, WALLS} from '../view/preview.js';
import {applySnap, commitHistory, hist, recordHistory} from '../core/doc/history.js';
import {setPlacing, showBanner} from './shell.js';
import {loadFonts} from '../render/fonts.js';
import {addPlace, goTo, setMarker} from '../features/places.js';
import {cmpSnap, COMPARE, compareBefore, initCompare, noteChange, updateCompare} from '../features/compare.js';
import {AMBIANCES, COLOR_LABELS, DUOS, FONTS, FONT_CATS, FONT_LIST, GOLD, LAYOUTS, MARKERS, MARKER_COLORS, OCCASIONS, PRESETS, TEXTURES, THEMES, THEME_CATS} from '../content/config.js';
import {frDate, isoFromFr} from '../core/text.js';
import {applyAmbiance, applyOccasion, setDedWrap, setFileType, setFormat, setLayout, setOrient, updateContrast, updateExportLabel, updateLayoutUI} from '../features/presets.js';
import {fitRoute, importGpx, renderRoute} from '../features/gpx.js';
import {shareLink} from '../features/share.js';
import {closeWelcome} from './welcome.js';
import {exportPoster, importFile, runDiagnostics} from '../features/export.js';
import {thumb} from '../view/thumbnails.js';
import {drawMarker} from '../render/poster.js';
import {closeDialog, onUi, openDialog} from '../core/port.js';
import {isStep, step} from './state.js';
import {mountSteps} from './step-bar.js';
import {initMoreSections} from './more-sections.js';
import {installSliderGuard} from './slider-guard.js';
import {placeMarkerFromInput, stepUiScale, updateMarkerTxt} from './panel-coords.js';
import {closeResults, locateMe, search} from './panel-search.js';
import {emit, on} from '../core/events.js';
import {geocoder} from '../services/geocoder.js';
import {palette} from '../features/palette.js';
import {layer, recenter, zoomBy} from './illustration.js';
import {textStyle} from '../render/illustration-text.js';
import {getPath, setPath} from '../core/path.js';
import {mlLib, mlMap, osmData, setMlFailMsg, setOsmData} from '../map/map-state.js';
import {cancelSave, saveState} from '../storage/documents.js';
import {doc, setEngineValue, type Engine, ui} from '../core/doc/state.js';
import {DEFAULT_DOC, defaultDoc} from '../core/doc/schema.js';
export function syncZoomUI(){ $('zoom').value=doc.places.zoom.toFixed(1); $('oZoom').textContent=doc.places.zoom.toFixed(1); }
function setZoom(z: number){ update(_s=>(_s.places.zoom=clamp(z,10,18))); syncZoomUI(); if(mlMap&&ui.engine==='maplibre'&&doc.kind!=='illustration'){ mlMap.easeTo({zoom:mlZoom(ui.slotCss.w),duration:250}); } else renderMap(); saveState(); }
/** Affiche une étape (signal `step`, focus clavier). Le panneau coulissant n'est pas modifié. */
export function showTab(name: string, focus?: boolean){
  const id=isStep(name) ? name : 'story'; name=id;
  step.value=id;
  document.querySelectorAll<HTMLElement>('.tab').forEach(t=>t.classList.toggle('on',t.id==='tab-'+name));
  if(focus) document.getElementById('tb-'+name)?.focus();
  ui.tab=name; drawCards(name);
  if(name==='object') emit('tab:export');   // Mes affiches : nom proposé, liste à jour (features.ts)
  emit('tab:shown',name);   // barre d'actions : étape suivante ou export
}
/** « À propos et dépannage » (moteur, connexion, diagnostic…) : ouvert à la demande */
export function openAdvanced(scroll?: boolean){ if(scroll) openDialog('about'); }
/** Aperçu des polices : chaque carte montre le titre saisi */
export function updateFontSamples(){
  const t=(doc.texts.title||'').trim()||'Blois', x=(doc.texts.names||'').trim()||(doc.texts.dedication||'').trim()||'Aa';
  document.querySelectorAll<HTMLElement>('#fontTitleSeg .smp').forEach(e=>e.textContent=e.parentElement!.dataset.v?t:'= texte');
  document.querySelectorAll<HTMLElement>('#fontSeg .smp').forEach(e=>e.textContent=x);
  document.querySelectorAll<HTMLElement>('#duos .t').forEach(e=>e.textContent=t); document.querySelectorAll<HTMLElement>('#duos .d').forEach(e=>e.textContent=x);
}
// ---------- Historique : annuler / rétablir ----------
on('state:saved',()=>{ recordHistory(); updateMarkerTxt(); });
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
  // date : calendrier natif
  $('dateIn').addEventListener('focus',()=>{ const v=isoFromFr(doc.texts.date); if(v) $('dateIn').value=v; });
  $('dateIn').addEventListener('pointerdown',()=>{ const v=isoFromFr(doc.texts.date); if(v) $('dateIn').value=v; });
  $('dateIn').addEventListener('change',e=>{ const t=frDate((e.target as HTMLInputElement).value); if(!t) return; update(_s=>(_s.texts.date=t)); update(_s=>(_s.style.typography.show.date=true)); syncInputs(); changed(); toast('Date : '+t); });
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
  // presets
  const pr=$('presets');
  PRESETS.forEach(([lbl,lat,lon,z,title,sub])=>{ const b=document.createElement('button'); b.className='chip'; b.textContent=lbl;
    b.onclick=()=>{ update(_s=>(_s.places.marker={lat,lon})); update(_s=>(_s.texts.title=title)); update(_s=>(_s.texts.subtitle=sub)); syncInputs(); updateMarkerTxt(); setOsmData(null); goTo(lat,lon,z); redrawAll(); };
    pr.appendChild(b); });
  // gabarits
  const lay=$('layouts');
  LAYOUTS.forEach(([k,n])=>{ const d=h('button',{type:'button',className:'card',dataset:{v:k}},h('canvas',{width:70,height:99}),n);
    d.onclick=()=>setLayout(k); lay.appendChild(d); });
  // ambiances
  AMBIANCES.forEach(([k,n])=>{ const b=h('button',{type:'button',dataset:{v:k}},h('canvas',{width:70,height:99}),h('small',{},n));
    b.onclick=()=>applyAmbiance(k); $('ambiances').appendChild(b); });
  // orientation
  document.querySelectorAll<HTMLElement>('#orientSeg button').forEach(b=>b.onclick=()=>setOrient(b.dataset.v!));
  document.querySelectorAll<HTMLElement>('#dedWrapSeg button').forEach(b=>b.onclick=()=>setDedWrap(b.dataset.v!));
  document.querySelectorAll<HTMLElement>('#formatSeg button').forEach(b=>b.onclick=()=>setFormat(b.dataset.v!));
  document.querySelectorAll<HTMLElement>('#fileSeg button').forEach(b=>b.onclick=()=>setFileType(b.dataset.v!));
  // ciel
  const tz=$<HTMLSelectElement>('skyTz'); tz.add(new Option('Celui de cet appareil','auto'));
  for(let m=-720;m<=840;m+=30){ const h=Math.trunc(Math.abs(m)/60), mi=Math.abs(m)%60; tz.add(new Option(`UTC${m<0?'−':'+'}${h}${mi?':'+String(mi).padStart(2,'0'):''}`,String(m))); }
  $('skyWhen').onchange=e=>{ update(_s=>(_s.places.sky.when=(e.target as HTMLInputElement).value)); drawUnder(); saveState(); };
  tz.onchange=e=>{ update(_s=>(_s.places.sky.tz=(e.target as HTMLInputElement).value==='auto'?'auto':+(e.target as HTMLInputElement).value)); drawUnder(); saveState(); };
  // deux lieux
  document.querySelectorAll<HTMLElement>('#placeSeg button').forEach(b=>b.onclick=()=>setActivePlace(+b.dataset.v!));
  $('placeSwitch').onclick=()=>setActivePlace(1-(doc.places.active||0));
  // Thème : section repliée par défaut (gagne de la place), état mémorisé ; locaux : pas de nouveaux noms globaux
  const THEME_KEY='cms:themeOpen';
  try{ if(localStorage.getItem(THEME_KEY)==='1') $<HTMLDetailsElement>('themeBox').open=true; }catch(e){}
  $<HTMLDetailsElement>('themeBox').addEventListener('toggle',()=>{ try{ $<HTMLDetailsElement>('themeBox').open ? localStorage.setItem(THEME_KEY,'1') : localStorage.removeItem(THEME_KEY); }catch(e){} });
  // filtres des thèmes
  THEME_CATS.forEach(([k,n],i)=>{ const b=document.createElement('button'); b.type='button'; b.className='chip'+(i?'':' on'); b.textContent=n; b.dataset.v=k;
    b.onclick=()=>{ document.querySelectorAll<HTMLElement>('#themeCats .chip').forEach(x=>x.classList.toggle('on',x===b)); document.querySelectorAll<HTMLElement>('#themes .theme').forEach(t=>t.hidden=!!k && t.dataset.cat!==k); }; $('themeCats').appendChild(b); });
  // papier
  TEXTURES.forEach(([k,n])=>{ const b=document.createElement('button'); b.type='button'; b.className='chip'; b.dataset.v=k; b.textContent=n; b.onclick=()=>{ const before=cmpSnap(); update(_s=>(_s.style.texture=k)); setSeg('textures',k); noteChange(before,`le papier « ${n} »`); drawTexture(); saveState(); }; $('textures').appendChild(b); });
  // modèles de texte
  OCCASIONS.forEach(([k,n])=>{ const b=document.createElement('button'); b.type='button'; b.className='chip'; b.textContent=n; b.onclick=()=>applyOccasion(k); $('occasions').appendChild(b); });
  // polices : duos, catégories, police du titre, police du texte
  const fam=(k: string)=>FONTS[k].fam;
  DUOS.forEach(([k,n,ft,fx])=>{ const b=h('button',{type:'button',dataset:{v:k},role:'radio'},
      h('span',{className:'t',style:{fontFamily:fam(ft)}}),h('span',{className:'d',style:{fontFamily:fam(fx)}}),h('small',{},n));
    b.onclick=async()=>{ update(_s=>(_s.style.typography.fontTitle=ft===fx?'':ft)); update(_s=>(_s.style.typography.font=fx)); update(_s=>(_s.style.typography.illusText.style='font')); syncFonts(); saveState(); await loadFonts(); scheduleOver(); }; $('duos').appendChild(b); });
  // Vintage parmi les duos (#88) : titre en capitales condensées, police du texte inchangée
  { const b=h('button',{type:'button',dataset:{v:'*vintage'},role:'radio'},h('span',{className:'t',style:{fontFamily:fam('bebas')}}),h('span',{className:'d'}),h('small',{},'Vintage'));
    b.onclick=async()=>{ update(_s=>(_s.style.typography.illusText.style='vintage')); syncFonts(); emit('state:synced'); saveState(); await loadFonts(); scheduleOver(); }; $('duos').appendChild(b); }
  FONT_CATS.forEach(([k,n],i)=>{ const b=document.createElement('button'); b.type='button'; b.className='chip'+(i?'':' on'); b.textContent=n;
    b.onclick=()=>{ document.querySelectorAll<HTMLElement>('#fontCats .chip').forEach(x=>x.classList.toggle('on',x===b)); document.querySelectorAll<HTMLElement>('#fontSeg button,#fontTitleSeg button').forEach(f=>f.hidden=!!k && !!f.dataset.cat && f.dataset.cat!==k); }; $('fontCats').appendChild(b); });
  const fbtn=(k: string,n: string,cat?: string)=>h('button',{type:'button',dataset:cat?{v:k,cat}:{v:k},role:'radio'},
    h('span',{className:'smp',style:k?{fontFamily:fam(k),fontSize:FONTS[k].scale?(1.25*FONTS[k].scale).toFixed(2)+'rem':''}:{}}),h('small',{},n));
  // Police du titre : « Vintage » (capitales condensées, #72), puis « Comme le texte » et les polices ; choisir une police quitte Vintage
  const vint=h('button',{type:'button',dataset:{v:'*vintage'},role:'radio'},h('span',{className:'smp',style:{fontFamily:fam('bebas'),fontSize:(1.25*(FONTS.bebas.scale||1)).toFixed(2)+'rem'}}),h('small',{},'Vintage'));
  vint.onclick=async()=>{ update(_s=>(_s.style.typography.illusText.style='vintage')); syncFonts(); emit('state:synced'); saveState(); await loadFonts(); scheduleOver(); }; $('fontTitleSeg').appendChild(vint);
  const same=fbtn('','Comme le texte'); same.onclick=async()=>{ update(_s=>(_s.style.typography.fontTitle='')); update(_s=>(_s.style.typography.illusText.style='font')); syncFonts(); saveState(); await loadFonts(); scheduleOver(); }; $('fontTitleSeg').appendChild(same);
  FONT_LIST.forEach(([k,n,cat])=>{
    const t=fbtn(k,n,cat); t.onclick=async()=>{ update(_s=>(_s.style.typography.fontTitle=k===doc.style.typography.font?'':k)); update(_s=>(_s.style.typography.illusText.style='font')); syncFonts(); saveState(); await loadFonts(); scheduleOver(); }; $('fontTitleSeg').appendChild(t);
    const x=fbtn(k,n,cat); x.onclick=async()=>{ if(!doc.style.typography.fontTitle && FONTS[k].script) update(_s=>(_s.style.typography.fontTitle=doc.style.typography.font)); update(_s=>(_s.style.typography.font=k)); if(doc.style.typography.fontTitle===k) update(_s=>(_s.style.typography.fontTitle='')); syncFonts(); saveState(); await loadFonts(); scheduleOver(); }; $('fontSeg').appendChild(x); });
  // plusieurs lieux, itinéraire, aperçu au mur, lien
  $('bAddPlace').onclick=addPlace;
  $('gpxIn').onchange=e=>{ const f=(e.target as HTMLInputElement).files![0]; if(f) importGpx(f); (e.target as HTMLInputElement).value=''; };
  $('routeShow').onchange=e=>{ if(doc.places.route){ update(_s=>(_s.places.route!.show=(e.target as HTMLInputElement).checked)); changed(); } };
  document.querySelectorAll<HTMLElement>('#routeColor button').forEach(b=>b.onclick=()=>{ update(_s=>(_s.style.routeStyle.color=b.dataset.v as typeof _s.style.routeStyle.color)); renderRoute(); changed(); });
  $('routeW').oninput=e=>{ update(_s=>(_s.style.routeStyle.width=+(e.target as HTMLInputElement).value)); renderRoute(); changed(); };
  $('routeDash').onchange=e=>{ update(_s=>(_s.style.routeStyle.dash=(e.target as HTMLInputElement).checked)); changed(); };
  $('bFitRoute').onclick=fitRoute;
  $('bDelRoute').onclick=()=>{ update(_s=>(_s.places.route=null)); renderRoute(); changed(); toast('Itinéraire retiré · « Annuler » pour le retrouver'); };
  $('bMockup').onclick=openMockup; $('mockClose').onclick=()=>closeDialog('mockup'); $('mockDl').onclick=downloadMockup;
  WALLS.forEach(([n],i)=>{ const b=document.createElement('button'); b.type='button'; b.className='chip'; b.textContent=n; b.onclick=()=>{ mock.wall=i; drawMockup(); }; $('mockWalls').appendChild(b); });
  FRAMES.forEach(([n],i)=>{ const b=document.createElement('button'); b.type='button'; b.className='chip'; b.textContent='Cadre '+n.toLowerCase(); b.onclick=()=>{ mock.frame=i; drawMockup(); }; $('mockFrames').appendChild(b); });
  $('mockMat').onchange=e=>{ mock.mat=(e.target as HTMLInputElement).checked; drawMockup(); };
  $('bShare').onclick=shareLink;
  $('welClose').onclick=()=>{ closeWelcome(); toast('Les ambiances restent proposées dans l\'étape L\'allure'); };
  // thèmes
  const th=$('themes');
  Object.entries(THEMES).forEach(([k,t])=>{
    const d=h('button',{type:'button',className:'theme',dataset:{v:k,cat:t.cat}},
      h('span',{className:'sw'},...['paper','land','water','roadMajor','marker'].map(c=>h('i',{style:{background:t.c[c as keyof typeof t.c]}}))),h('span',{className:'n'},t.name));
    d.onclick=()=>{ const before=cmpSnap();
      update(_s=>(_s.style.theme=k)); update(_s=>(_s.style.colors={...t.c})); noteChange(before,{theme:true}); refreshColors(); changed({all:true,cards:true}); }; th.appendChild(d); });
  initCompare();
  // couleurs
  const co=$('colors');
  Object.entries(COLOR_LABELS).forEach(([k,n])=>{ const l=h('label',{},h('input',{type:'color',dataset:{c:k}}),h('span',{},n));
    l.querySelector('input')!.oninput=e=>{ update(_s=>(_s.style.colors[k]=(e.target as HTMLInputElement).value.toUpperCase())); colorChanged(k); }; co.appendChild(l); });
  $('photoIn').onchange=e=>{ const f=(e.target as HTMLInputElement).files![0]; if(f) palette.fromFile(f); (e.target as HTMLInputElement).value=''; };
  $('bPalIllus').onclick=()=>palette.fromIllus();
  document.querySelectorAll<HTMLElement>('#photoSeg button').forEach(b=>b.onclick=()=>palette.apply(b.dataset.v!));
  document.querySelectorAll<HTMLElement>('[data-gold]').forEach(b=>b.onclick=()=>{ update(_s=>(_s.style.colors[b.dataset.gold!]=GOLD)); refreshColors(); changed({all:true,cards:true}); toast('Touche d\'or appliquée'); });
  // repères
  const mk=$('marks');
  MARKERS.forEach(([k,n])=>{ const d=h('button',{type:'button',className:'card',dataset:{v:k}},h('canvas',{width:96,height:96}),n);
    d.onclick=()=>{ update(_s=>(_s.style.markerStyle=k)); changed({cards:true}); }; mk.appendChild(d); });
  const mc=$('mColors');
  // « Auto » (#77) : couleur Repère du thème, comme la couleur « Auto » des textes ; la puce de la couleur en cours est enfoncée
  [['Auto','auto','Auto : couleur Repère du thème'],...MARKER_COLORS].forEach(([n,v,t])=>{ const b=h('button',{type:'button',className:'chip',dataset:{v},title:t||n},n);
    b.onclick=()=>{ update(_s=>(_s.style.colors.marker=v==='auto' ? themeMarker() : v)); refreshColors(); changed({cards:true}); }; mc.appendChild(b); });
  $('mColor').oninput=e=>{ update(_s=>(_s.style.colors.marker=(e.target as HTMLInputElement).value.toUpperCase())); colorChanged('marker'); };
  // segments
  document.querySelectorAll<HTMLElement>('#engineSeg button').forEach(b=>b.onclick=()=>setEngine(b.dataset.v!));
  document.querySelectorAll<HTMLElement>('#fillSeg button').forEach(b=>b.onclick=()=>{ update(_s=>(_s.style.markerFill=b.dataset.v==='1')); setSeg('fillSeg',b.dataset.v!); changed({cards:true}); });
  document.querySelectorAll<HTMLElement>('#coordSeg button').forEach(b=>b.onclick=()=>{ update(_s=>(_s.style.typography.coordFormat=b.dataset.v as typeof _s.style.typography.coordFormat)); setSeg('coordSeg',doc.style.typography.coordFormat); updateMarkerTxt(); changed(); });
  // champs liés data-k
  document.querySelectorAll<HTMLInputElement>('[data-k]').forEach(el=>{
    const k=el.dataset.k!;
    el.addEventListener('input',()=>{
      const v = el.type==='checkbox' ? el.checked : el.type==='range' ? parseFloat(el.value) : el.value;
      const cmpLabel=el.type==='checkbox' && /^style\.(effects|ornaments)\.|^style\.folds$/.test(k) ? COMPARE.fxLabel(el,k) : '', before=cmpLabel && cmpSnap();
      update(_s=>setPath(_s,k,v)); syncOutputs();
      if(cmpLabel) noteChange(before,cmpLabel);
      if(k==='texts.title'||k==='texts.names'||k==='texts.dedication') updateFontSamples();
      if(k.startsWith('places.sky.')||k.startsWith('style.sky.')){ drawUnder(); saveState(); return; }
      if(k==='style.folds'){ drawTexture(); saveState(); return; }
      if(k==='style.focusRadius'){ if(doc.style.effects.quarter) redrawAll(true); else changed(); return; }
      if(k==='places.numbered'||k==='places.linkMarkers'){ changed(); return; }
      if(k.startsWith('illustration.')||k.startsWith('style.typography.illusText.')){ emit('illus:input',k); return; }   // modes illustrés (src/ui/illustration.ts)
      if(k.startsWith('style.layers.')||k.startsWith('style.effects.')){ ui.snap=null; redrawAll(true); }
      else if(k==='style.margin'){ layoutPreview(); saveState(); }
      else if(k==='style.stroke'||k==='style.waterScale'){ redrawAll(true); }
      else { changed(); }
    });
  });
  $('zoom').oninput=e=>setZoom(parseFloat((e.target as HTMLInputElement).value));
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
  $('bTsReset').onclick=()=>{ update(_s=>(_s.style.typography.textScale={...DEFAULT_DOC.style.typography.textScale})); update(_s=>(_s.style.typography.textScaleAll=DEFAULT_DOC.style.typography.textScaleAll)); syncInputs(); changed(); toast('Tailles des textes rétablies'); };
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
  setSeg('engineSeg',ui.engine); setSeg('fillSeg',doc.style.markerFill?'1':'0'); setSeg('coordSeg',doc.style.typography.coordFormat);
  setSeg('orientSeg',doc.output.orientation); setSeg('formatSeg',doc.output.format); setSeg('fileSeg',doc.output.fileType); setSeg('dedWrapSeg',doc.style.typography.dedWrap);
  setSeg('textures',doc.style.texture); updateExportLabel();
  syncZoomUI(); syncOutputs(); refreshColors(); refreshCards(); updateMarkerTxt(); updateEngineUI(); syncFonts(); updateLayoutUI(); renderRoute(); drawTexture();
  emit('state:synced');   // modes illustrés : sélecteur de mode, onglet Illustration, style du titre
}
/** Polices : sélection des cartes (titre, texte, duo) et aperçus */
export function syncFonts(){
  setSeg('fontSeg',doc.style.typography.font); setSeg('fontTitleSeg',textStyle().vint ? '*vintage' : doc.style.typography.fontTitle||'');
  // Style du titre automatique (#77) : dit ce qu'il donne dans ce type d'affiche, et dans les autres
  const ta=$('titleAuto'), auto=doc.style.typography.illusText.style==='auto'; ta.hidden=!auto;
  if(auto) ta.textContent=`Titre automatique : ${doc.kind==='map' ? 'police choisie sur une carte (Vintage sur une affiche illustrée)' : 'Vintage sur une affiche illustrée (police choisie sur une carte)'}. Touchez une police ou Vintage pour le fixer dans les trois types d\u2019affiche.`;
  const duo=DUOS.find(([,,ft,fx])=>fx===doc.style.typography.font && (doc.style.typography.fontTitle||doc.style.typography.font)===ft);
  setSeg('duos',textStyle().vint ? '*vintage' : duo?duo[0]:'—');   // Vintage : coché quand le titre est en Vintage (#88)
  const vd=document.querySelector<HTMLElement>('#duos [data-v="*vintage"] .d'); if(vd) vd.style.fontFamily=FONTS[doc.style.typography.font].fam;
  updateFontSamples();
}
export function syncOutputs(){
  $('oMargin').textContent=doc.style.margin+' %'; $('oStroke').textContent='× '+doc.style.stroke.toFixed(2); $('oWater').textContent='× '+doc.style.waterScale.toFixed(1);
  $('oFocus').textContent=doc.style.focusRadius+' %';
  $('oMSize').textContent=doc.style.markerSize+' %'; $('oMOp').textContent=Math.round(doc.style.markerOpacity*100)+' %';
  $('oTsAll').textContent=doc.style.typography.textScaleAll+' %';
  for(const k of Object.keys(FIT_NAMES)){ const o=$('oTs-'+k); if(o) o.textContent=doc.style.typography.textScale[k]+' %'+(o.classList.contains('shrunk')?' ↘':''); }
}
/** Sélecteur de couleur : il émet un événement par mouvement du curseur ; le rendu complet (affiche, style MapLibre,
 *  vignettes) est regroupé en un seul passage par image. */
const colorQueue=new Set<string>();
let rafColor=0;
function colorChanged(k: string){
  updateContrast(); updateCompare();   // légers : immédiats
  colorQueue.add(k); if(rafColor) return;
  rafColor=requestAnimationFrame(()=>{ rafColor=0; const ks=[...colorQueue]; colorQueue.clear();
    redrawAll(true); if(ks.includes('paper')) drawTexture();
    // les autres sélecteurs de la même couleur suivent (jamais celui en cours de manipulation)
    document.querySelectorAll<HTMLInputElement>('[data-c],#mColor').forEach(i=>{ const c=i.id==='mColor'?'marker':i.dataset.c!; if(ks.includes(c) && i!==document.activeElement) i.value=doc.style.colors[c]; });
    if(ks.some(x=>x==='marker'||x==='paper')) refreshCards(); });
}
/** Couleur Repère du thème choisi dans la liste des thèmes */
function themeMarker(){ return (THEMES[doc.style.theme]?.c.marker || doc.style.colors.marker).toUpperCase(); }
export function refreshColors(){ document.querySelectorAll<HTMLInputElement>('[data-c]').forEach(i=>i.value=doc.style.colors[i.dataset.c!]); $('mColor').value=doc.style.colors.marker;
  const mk=doc.style.colors.marker.toUpperCase(); let any=false;
  $('mColors').querySelectorAll('button').forEach(b=>{ const on=!any && (b.dataset.v==='auto' ? themeMarker()===mk : b.dataset.v!.toUpperCase()===mk); any=any||on; pressed(b,on); });
  updateContrast(); drawTexture(); emit('colors:changed'); }
/** Vignettes (gabarits, ambiances, repères) : l'état choisi est mis à jour tout de suite ; le dessin, coûteux
 *  (28 vignettes, deux passes de drawPoster chacune), une fois par image et seulement pour l'onglet affiché.
 *  Les vignettes d'un onglet masqué sont redessinées à son ouverture (showTab). */
const cardsDirty=new Set();
let rafCards=0;
export function refreshCards(){
  document.querySelectorAll<HTMLElement>('#layouts .card').forEach(d=>pressed(d,d.dataset.v===doc.style.layout));
  document.querySelectorAll<HTMLElement>('#ambiances button').forEach(d=>{ const p=AMBIANCES.find(a=>a[0]===d.dataset.v)![2];
    d.classList.toggle('land',doc.output.orientation==='landscape');
    pressed(d,doc.style.theme===p.theme && doc.style.layout===p.layout && doc.style.typography.font===p.font && (doc.style.typography.fontTitle||'')===p.fontTitle && doc.style.markerStyle===p.markerStyle); });
  document.querySelectorAll<HTMLElement>('#themes .theme').forEach(d=>pressed(d,d.dataset.v===doc.style.theme)); $('themeCur').textContent=THEMES[doc.style.theme]?.name||'';
  updateCompare();
  document.querySelectorAll<HTMLElement>('#marks .card').forEach(d=>pressed(d,d.dataset.v===doc.style.markerStyle));
  cardsDirty.add('look'); cardsDirty.add('place');
  if(!rafCards) rafCards=requestAnimationFrame(()=>{ rafCards=0; drawCards(ui.tab); });
  syncOutputs();
}
function drawCards(tab: string){
  if(!cardsDirty.delete(tab)) return;
  if(tab==='look'){
    document.querySelectorAll<HTMLElement>('#layouts .card').forEach(d=>thumb(d.querySelector('canvas')!,{'style.layout':d.dataset.v}));
    document.querySelectorAll<HTMLElement>('#ambiances button').forEach(d=>{ const p=AMBIANCES.find(a=>a[0]===d.dataset.v)![2];
      thumb(d.querySelector('canvas')!,{'style.layout':p.layout,'style.colors':THEMES[p.theme].c,'style.typography.font':p.font,'style.typography.fontTitle':p.fontTitle,'style.markerStyle':p.markerStyle}); });
  } else if(tab==='place'){
    const col = doc.style.colors.marker.toUpperCase()==='#FFFFFF' ? '#999' : doc.style.colors.marker;
    document.querySelectorAll<HTMLElement>('#marks .card').forEach(d=>{ const cv=d.querySelector('canvas'), ctx=cv!.getContext('2d')!; ctx.fillStyle='#fff'; ctx.fillRect(0,0,96,96);
      drawMarker(ctx,48,d.dataset.v==='pin'?72:50,d.dataset.v==='pin'?42:58,{style:d.dataset.v,color:col,fill:doc.style.markerFill,opacity:1,facet:'#fff'}); });
  }
}
export function updateEngineUI(){
  document.querySelector<HTMLButtonElement>('#engineSeg [data-v=maplibre]')!.disabled = mlLib==='fail';
  $('fileBlock').hidden=ui.engine!=='file';
  $('mcOmt').hidden=ui.engine!=='maplibre';   // attribution près de la carte : schéma OpenMapTiles avec le moteur GPU seulement
  $('engineHint').textContent = ({
    maplibre: mlLib==='fail' ? 'Librairie MapLibre impossible à charger (copie locale introuvable).' : 'Tuiles vectorielles OpenFreeMap : instantané, mers et côtes correctes, idéal sur mobile.',
    file:'Aucun accès réseau requis : importez un fichier de données OSM. Tracé vectoriel au détail maximal, aperçu et export identiques.'
  } as Record<string, string>)[ui.engine];
}
export function setEngine(v: string,quiet?: boolean){
  if(v==='maplibre' && mlLib==='fail'){ toast('MapLibre n\'a pas pu être chargé : la copie locale (lib/) est introuvable.',true); return; }
  setEngineValue(v as Engine); setSeg('engineSeg',v); updateEngineUI(); setPlacing(false); showBanner(false);
  if(v!=='maplibre') openAdvanced();
  hist.quietUntil=Date.now()+1500;   // le moteur n'entre pas dans l'historique ; ses recentrages non plus
  if(v==='file'){ renderMap(true); if(!osmData && !quiet) toast('Importez un fichier de données (menu « À propos et dépannage »).'); }
  else { setMlFailMsg(''); renderMap(true); mlRestyle(); }
  saveState();
}
// Commandes du port de l'interface (src/core/port.ts) réalisées ici
onUi('syncInputs', syncInputs);
onUi('syncOutputs', syncOutputs);
onUi('syncZoomUI', syncZoomUI);
onUi('refreshCards', refreshCards);
onUi('refreshColors', refreshColors);
onUi('updateMarkerTxt', updateMarkerTxt);
onUi('updateEngineUI', updateEngineUI);
onUi('showTab', showTab);
onUi('openAdvanced', openAdvanced);
onUi('syncFonts', syncFonts);

// Façade : les importeurs gardent leur chemin d'import (#119)
export {applyUiScale, parseCoords, updateMarkerTxt} from './panel-coords.js';
