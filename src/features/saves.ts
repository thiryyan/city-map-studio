/* City Map Studio — Mes affiches : sauvegarde et restauration de la configuration (#118, issu de features.ts). */
import type {Ctx2D} from '../core/canvas.js';
import {$, h, toast} from '../core/dom.js';
import {LAYOUTS, THEMES} from '../content/config.js';
import {applyConfig} from './share.js';
import {applyTexture, panelScroll} from '../view/preview.js';
import {drawPoster} from '../render/poster.js';
import {drawVectors} from '../map/engines.js';
import {slug} from '../core/text.js';
import {showTab} from '../core/port.js';
import {thumbMap} from '../view/thumbnails.js';
import {copyCurrentAs, currentIdOf, currentRecord, deletePoster, nameCurrent, openPoster, posterById, putPoster, replacePosterWithCurrent, SAVES_MAX, savedPosters, swapHistory, type PosterRecord} from '../storage/documents.js';
import {newId} from '../storage/migrate-db.js';
import {replaceState} from '../core/doc/store.js';
import {emit} from '../core/events.js';
import type {Rect} from '../core/geo/geo.js';
import type {MapView} from '../render/poster-types.js';
import {parseDoc, toDoc} from '../core/doc/poster-doc.js';
import {on} from '../core/events.js';
import {attachImages, FILE, gc, importImages} from '../storage/illustration-images.js';
import {osmData} from '../map/map-state.js';
import {doc, ui} from '../core/doc/state.js';
import {PosterDoc} from '../core/doc/schema.js';
// ---------- Mes affiches : sauvegarde et restauration de la configuration ----------
// Chaque affiche de Mes affiches est un enregistrement de la base (IndexedDB, avec une vignette et son propre historique,
// src/storage/documents.ts) ; l'affiche en cours en est une aussi, désignée par cms:currentId. Restaurer une affiche la rend
// courante : ses modifications s'enregistrent chez elle et Annuler suit son historique. Fichier de configuration d'une
// affiche, fichier de sauvegarde de toutes les affiches : écrits en version 3 (documents PosterDoc v2), relus en versions 1 à 3 ;
// tout ce qui est relu (navigateur ou fichier) est validé comme un lien partagé : champs connus seulement, parseDoc, tailles bornées.
// Ne sont pas inclus : le moteur cartographique (choix de l'appareil) et les données importées (fichier OSM).
// Fichiers avec illustrations intégrées : limites propres (FILE, src/storage/illustration-images.ts).
const CFG_FORMAT='city-map-studio/configuration', BAK_FORMAT='city-map-studio/sauvegardes', CFG_VERSION=3;   // 3 : documents PosterDoc v2 ; 2 : PosterDoc v1 ; 1 : état nu, relus et convertis
const CFG_MAX_BYTES=1024*1024, BAK_MAX_BYTES=16*1024*1024, THUMB_MAX=120*1024;
const THUMB_RE=/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/;
const clipText=(v: unknown,max: number)=>typeof v==='string' ? v.slice(0,max) : '';
/** Affiche enregistrée dans Mes affiches (document sans le moteur : il n'en contient plus) */
interface Save { id: string; name: string; savedAt: string; state: PosterDoc; thumb: string }
/** Document à sauvegarder : copie du document en cours */
function savedState(): PosterDoc { return JSON.parse(JSON.stringify(doc)); }
const fromRecord=(r: PosterRecord): Save=>({id:r.id, name:r.name, savedAt:r.savedAt, state:r.doc, thumb:r.thumbnail||''});
/** Une sauvegarde relue d'un fichier : chaque champ vérifié, le document lu par parseDoc ; null si inexploitable */
function normSave(o: any): Save | null {
  if(!o || typeof o!=='object' || Array.isArray(o) || !o.state || typeof o.state!=='object') return null;
  let state: PosterDoc; try{ state=parseDoc(o.state); }catch(e){ return null; }   // PosterDoc v1 ou v2, ou état nu (avant #118)
  const t=Date.parse(o.savedAt);
  return {id:typeof o.id==='string' && /^[a-z0-9]{6,24}$/.test(o.id) ? o.id : newId(),
    name:(clipText(o.name,80).trim()||'Sans titre'), savedAt:Number.isFinite(t) ? new Date(t).toISOString() : new Date().toISOString(), state,
    thumb:typeof o.thumb==='string' && o.thumb.length<=THUMB_MAX && THUMB_RE.test(o.thumb) ? o.thumb : ''};
}
function loadSaves(): Save[]{
  return savedPosters().map(fromRecord).slice(0,SAVES_MAX);   // IndexedDB (src/storage/documents.ts)
}
const storeFail=()=>{ renderSaves(); toast('Enregistrement impossible : espace du navigateur plein ou indisponible, rien n’a été perdu ; téléchargez la sauvegarde complète',true); };
/** Vignette de l'affiche courante (JPEG, ~150 px) : carte réelle avec le moteur Fichier, schématique sinon */
function saveThumb(){
  const land=doc.output.orientation==='landscape', cv=document.createElement('canvas'); cv.width=land?212:150; cv.height=land?150:212; const ctx=cv.getContext('2d')!;
  const mapFn=(c: Ctx2D,r: Rect,view?: MapView)=> ui.engine==='file' && osmData ? drawVectors(c,r,osmData,view) : thumbMap(c,r);
  ui.thumb=true; try{ drawPoster(ctx,cv.width,cv.height,'all',mapFn); applyTexture(ctx,cv.width,cv.height); } finally{ ui.thumb=false; }
  return cv.toDataURL('image/jpeg',0.8);
}
const defaultSaveName=()=>[doc.texts.title,doc.texts.names].map(s=>(s||'').trim()).filter(Boolean).join(' · ')||'Mon affiche';
/** Enregistre l'affiche courante dans Mes affiches. Sans nom encore, elle reçoit celui-ci ; une affiche du même nom est remplacée
 *  par la courante (elle devient l'affiche courante, historique compris) ; sinon c'est une copie, désormais courante. */
async function saveCurrent(name: string){
  name=(name||'').trim().slice(0,80)||defaultSaveName();
  const list=loadSaves(), same=list.find(x=>x.name.toLowerCase()===name.toLowerCase()), cur=currentRecord(), thumb=saveThumb();
  if(!same && list.length>=SAVES_MAX){ toast(`${SAVES_MAX} affiches au plus : supprimez-en une d'abord`,true); return false; }
  try{
    if(same && same.id===currentIdOf()) await nameCurrent(name,thumb);
    else if(same) await replacePosterWithCurrent(same.id,thumb,name);
    else if(!cur?.name) await nameCurrent(name,thumb);
    else await copyCurrentAs(name,thumb);
  }catch(e){ toast('Enregistrement impossible : '+(e as Error).message,true); return false; }
  renderSaves(); toast(same ? `« ${name} » mise à jour` : `« ${name} » enregistrée dans Mes affiches`); return true;
}
/** Reprend une affiche de Mes affiches : elle devient l'affiche courante, avec son propre historique ; l'affiche quittée est
 *  rangée avec le sien (nom proposé si elle n'en avait pas) */
async function restoreSave(id: string){
  const e=posterById(id); if(!e) return;
  if(id===currentIdOf()){ toast(`« ${e.name} » est déjà l'affiche en cours`); return; }
  try{
    const opened=await openPoster(id,defaultSaveName()); if(!opened) return;
    replaceState(opened.doc); swapHistory(opened.history);
    emit('history:applied',{viewChanged:true}); emit('history:changed'); renderSaves();
    toast(`« ${e.name} » ouverte · son historique est repris`);
  }catch(err){ toast('Restauration impossible : '+(err as Error).message,true); }
}
/** Retire une affiche de Mes affiches ; l'affiche en cours reste ouverte, sans nom */
async function deleteSave(id: string){
  const e=posterById(id); if(!e) return;
  try{ id===currentIdOf() ? await putPoster({...e,name:''}) : await deletePoster(id); }catch(err){ toast((err as Error).message,true); return; }
  renderSaves(); toast(`« ${e.name} » supprimée`); gc(loadSaves).catch(()=>{}); }
/** Téléchargement d'un fichier JSON (aucun envoi : lien local vers un Blob) */
function downloadJson(obj: unknown,file: string){
  const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([JSON.stringify(obj,null,1)],{type:'application/json'})); a.download=file;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href),5000);
}
const configOf=(name: string,state: Save['state'],savedAt?: string)=>({format:CFG_FORMAT, version:CFG_VERSION, app:'City Map Studio', name, savedAt:savedAt||new Date().toISOString(), state:toDoc(state)});
async function downloadConfig(entry: Save | null){
  const c = entry ? configOf(entry.name,entry.state,entry.savedAt) : configOf(defaultSaveName(),savedState());
  const {o,note}=await attachImages(c,[c.state],$('cfgImg').checked);
  downloadJson(o,`affiche-${slug(c.name)}.json`); toast('Configuration téléchargée'+note);
}
async function downloadBackup(){
  const saves=loadSaves(); if(!saves.length){ toast('Aucune affiche enregistrée à sauvegarder',true); return; }
  const {o,note}=await attachImages({format:BAK_FORMAT, version:CFG_VERSION, app:'City Map Studio', savedAt:new Date().toISOString(), saves:saves.map(e=>({...e,state:toDoc(e.state)}))},saves.map(e=>e.state),$('cfgImg').checked);
  downloadJson(o, `mes-affiches-${new Date().toISOString().slice(0,10)}.json`);
  toast(`${saves.length} affiche${saves.length>1?'s':''} sauvegardée${saves.length>1?'s':''} dans un fichier`+note);
}
/** Ouvre un fichier : configuration d'une affiche (appliquée), sauvegarde complète (fusionnée dans Mes affiches),
 *  ou état brut (ancien format). Tout le reste est refusé sans rien modifier. */
async function importConfigFile(file: File){
  try{
    const F=FILE;
    if(file.size>F.bakMax) throw new Error('fichier trop volumineux');
    let o: any; try{ o=JSON.parse(await file.text()); }catch(e){ throw new Error('ce n\'est pas un fichier JSON'); }
    if(!o || typeof o!=='object' || Array.isArray(o)) throw new Error('contenu invalide');
    // Sans illustration, les limites habituelles ; avec, des limites propres (images vérifiées une à une)
    const hasImg=!!o.images && typeof o.images==='object' && !Array.isArray(o.images);
    if(file.size>(o.format===BAK_FORMAT ? (hasImg?F.bakMax:BAK_MAX_BYTES) : (hasImg?F.cfgMax:CFG_MAX_BYTES))) throw new Error('fichier trop volumineux');
    const newer=typeof o.version==='number' && o.version>F.version ? ' (créé par une version plus récente : réglages inconnus ignorés)' : '';
    let imgMsg='';
    if(hasImg){ const r=await importImages(o.images); imgMsg=(r.added?` · ${r.added} illustration${r.added>1?'s':''} ajoutée${r.added>1?'s':''}`:'')+(r.bad?` · ${r.bad} illustration${r.bad>1?'s':''} illisible${r.bad>1?'s':''} ignorée${r.bad>1?'s':''}`:''); }
    if(o.format===BAK_FORMAT){
      if(!Array.isArray(o.saves)) throw new Error('sauvegarde sans affiches');
      const list=loadSaves(), seen=new Set(list.map(x=>x.id+'|'+x.savedAt)); let added=0, full=false;
      for(const raw of o.saves.slice(0,1000)){ const e=normSave(raw); if(!e || seen.has(e.id+'|'+e.savedAt)) continue;
        if(list.length+added>=SAVES_MAX){ full=true; break; }
        if(posterById(e.id)) e.id=newId();
        try{ await putPoster({id:e.id, name:e.name, savedAt:e.savedAt, updatedAt:e.savedAt, ...(e.thumb?{thumbnail:e.thumb}:{}), doc:e.state}); }catch(err){ storeFail(); break; }
        seen.add(e.id+'|'+e.savedAt); added++; }
      renderSaves();
      toast(`${added} affiche${added>1?'s':''} ajoutée${added>1?'s':''} à Mes affiches`+(full?` · limite de ${SAVES_MAX} atteinte`:'')+imgMsg+newer);
      return;
    }
    const state = o.format===CFG_FORMAT ? o.state : (o.texts && o.layout ? o : null);   // état brut : ancien format
    if(!state || typeof state!=='object' || Array.isArray(state)) throw new Error('fichier non reconnu (ni configuration, ni sauvegarde City Map Studio)');
    applyConfig(state,`Configuration « ${clipText(o.name,80).trim()||file.name} » ouverte · « Annuler » pour revenir`+imgMsg+newer);
  }catch(e){ toast('Ouverture impossible : '+(e as Error).message,true); }
}
const LAYOUT_NAME=(k: string)=>(LAYOUTS.find(l=>l[0]===k)||[,''])[1];
function renderSaves(){
  const box=$('savesList'); if(!box) return; box.textContent='';
  const list=loadSaves(); $('savesEmpty').hidden=list.length>0; $('bSavesBackup').disabled=!list.length;
  const fmt=new Intl.DateTimeFormat('fr-FR',{dateStyle:'medium',timeStyle:'short'});
  for(const e of list){
    const del=h('button',{type:'button',className:'btn sm','aria-label':`Supprimer « ${e.name} »`,title:'Supprimer'},'✕');
    del.onclick=()=>{ if(!del.classList.contains('confirm')){ del.classList.add('confirm'); del.textContent='Supprimer ?'; setTimeout(()=>{ if(del.isConnected){ del.classList.remove('confirm'); del.textContent='✕'; } },4000); return; } deleteSave(e.id); };
    const res=h('button',{type:'button',className:'btn sm pri','aria-label':`Restaurer « ${e.name} »`},'Restaurer'); res.onclick=()=>restoreSave(e.id);
    const dl=h('button',{type:'button',className:'btn sm','aria-label':`Télécharger « ${e.name} »`,title:'Télécharger le fichier'},'⤓'); dl.onclick=()=>downloadConfig(e);
    const th=e.thumb ? h('img',{src:e.thumb,alt:'',width:56,height:79}) : h('span',{className:'nothumb','aria-hidden':'true'});
    box.append(h('li',{className:'save'},th,h('div',{className:'meta'},h('b',{},e.name),h('small',{},`${fmt.format(new Date(e.savedAt))} · `+(e.state.kind==='illustration' ? 'Affiche illustrée' : e.state.kind==='map-illustration' ? 'Carte + illustration' : `${LAYOUT_NAME(e.state.style.layout)} · ${THEMES[e.state.style.theme]?.name||''}`))),h('div',{className:'acts'},res,dl,del)));
  }
}
/** Mes affiches : section Sauvegarde de l'onglet Export (nom proposé, liste à jour, champ du nom sélectionné) */
function openSaves(){ $('saveName').value=defaultSaveName(); renderSaves(); showTab('export'); panelScroll.to($('savesTitle')); setTimeout(()=>$('saveName').focus({preventScroll:true}),50); }
function initSaves(){
  renderSaves();
  on('tab:export',()=>{ if(!$('saveName').value.trim()) $('saveName').value=defaultSaveName(); renderSaves(); });
  $('saveForm').onsubmit=e=>{ e.preventDefault(); void saveCurrent($('saveName').value); };
  $('bCfgExport').onclick=()=>downloadConfig(null); $('bSavesBackup').onclick=downloadBackup;
  $('cfgIn').onchange=e=>{ const f=(e.target as HTMLInputElement).files![0]; if(f) importConfigFile(f); (e.target as HTMLInputElement).value=''; };
  addEventListener('keydown',e=>{ if((e.ctrlKey||e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase()==='s'){ e.preventDefault(); void saveCurrent(defaultSaveName()); } });
}

export {BAK_MAX_BYTES, CFG_MAX_BYTES, configOf, defaultSaveName, deleteSave, downloadBackup, downloadConfig, downloadJson, importConfigFile, initSaves, LAYOUT_NAME, loadSaves, normSave, openSaves, renderSaves, restoreSave, saveCurrent, savedState, SAVES_MAX, saveThumb, THUMB_RE};
