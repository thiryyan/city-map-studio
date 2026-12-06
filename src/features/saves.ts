/* City Map Studio — Mes affiches : sauvegarde et restauration de la configuration (#118, issu de features.ts). */
import type {Ctx2D} from '../core/canvas.js';
import {signal} from '@preact/signals-core';
import {toast} from '../core/dom.js';
import {saveNameDraft} from '../core/ui-signals.js';
import {LAYOUTS} from '../content/config.js';
import {applyConfig} from './share.js';
import {refOf} from '../core/illustration-state.js';
import {applyTexture, panelScroll} from '../view/preview.js';
import {drawPoster, paintQrAfterPaper} from '../render/poster.js';
import {drawToned} from '../render/compose.js';
import {drawVectors} from '../map/engines.js';
import {showTab} from '../core/port.js';
import {thumbMap} from '../view/thumbnails.js';
import {copyCurrentAs, currentIdOf, currentRecord, duplicatePoster, emptyTrash, isDirty, nameCurrent, openPoster, posterById, renamePoster, replacePosterWithCurrent, SAVES_MAX, savedPosters, savedVersion, swapHistory, trashDaysLeft, trashedPosters, trashPoster, undoReplace, untrashPoster, type PosterRecord, type ReplaceUndo} from '../storage/documents.js';
import {newId} from '../storage/migrate-db.js';
import {uniqueName} from '../core/names.js';
import {replaceState} from '../core/doc/store.js';
import {parseDoc} from '../core/doc/poster-doc.js';
import {emit, on} from '../core/events.js';
import type {Rect} from '../core/geo/geo.js';
import type {MapView} from '../render/poster-types.js';
import {gc, store} from '../storage/illustration-images.js';
import {osmData} from '../map/map-state.js';
import {doc, ui} from '../core/doc/state.js';
import {PosterDoc} from '../core/doc/schema.js';
// ---------- Mes affiches : enregistrer, ouvrir, mettre à jour, corbeille ----------
// Chaque affiche de Mes affiches est un enregistrement de la base (IndexedDB, avec une vignette et son propre historique,
// src/storage/documents.ts) ; l'affiche en cours en est une aussi, désignée par cms:currentId. Ouvrir une affiche la rend
// courante : ses modifications s'enregistrent chez elle (brouillon) et Annuler suit son historique. « Enregistrer » fige la
// version de référence de l'affiche ouverte ; « Rétablir » y revient. Une affiche supprimée passe par la corbeille (30 jours).
// Les fichiers d'affiche (export, import avec choix) sont dans src/features/saves-files.ts.
export const THUMB_MAX=120*1024;
export const THUMB_RE=/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/;
export const clipText=(v: unknown,max: number)=>typeof v==='string' ? v.slice(0,max) : '';
/** Affiche enregistrée dans Mes affiches (document sans le moteur : il n'en contient plus) */
export interface Save { id: string; name: string; savedAt: string; updatedAt: string; state: PosterDoc; thumb: string; /** Modifications gardées en brouillon, pas encore enregistrées (comparée à la version enregistrée de l'affiche) */ dirty?: boolean }
/** Document à sauvegarder : copie du document en cours */
function savedState(): PosterDoc { return JSON.parse(JSON.stringify(doc)); }
const fromRecord=(r: PosterRecord): Save=>({id:r.id, name:r.name, savedAt:r.savedAt, updatedAt:r.updatedAt||r.savedAt, state:r.doc, thumb:r.thumbnail||'', dirty:!!r.savedDoc && JSON.stringify(r.doc)!==JSON.stringify(r.savedDoc)});
/** Une affiche relue d'un fichier : chaque champ vérifié, le document lu par parseDoc ; null si inexploitable */
function normSave(o: any): Save | null {
  if(!o || typeof o!=='object' || Array.isArray(o) || !o.state || typeof o.state!=='object') return null;
  let state: PosterDoc; try{ state=parseDoc(o.state); }catch(e){ return null; }   // PosterDoc v1 ou v2, ou état nu (avant #118)
  const t=Date.parse(o.savedAt), u=Date.parse(o.updatedAt), saved=Number.isFinite(t) ? new Date(t).toISOString() : new Date().toISOString();
  return {id:typeof o.id==='string' && /^[a-z0-9-]{6,40}$/.test(o.id) ? o.id : newId(),
    name:(clipText(o.name,80).trim()||'Sans titre'), savedAt:saved, updatedAt:Number.isFinite(u) ? new Date(u).toISOString() : saved, state,
    thumb:typeof o.thumb==='string' && o.thumb.length<=THUMB_MAX && THUMB_RE.test(o.thumb) ? o.thumb : ''};
}
function loadSaves(): Save[]{
  return savedPosters().map(fromRecord).slice(0,SAVES_MAX);   // IndexedDB (src/storage/documents.ts)
}
/** Affiches de la corbeille, avec les jours restants */
const trashSaves=()=>trashedPosters().map(r=>({...fromRecord(r), left:trashDaysLeft(r), deletedAt:r.deletedAt||''}));
/** Tout ce qui garde une illustration : Mes affiches et la corbeille (ramasse-miettes des images) */
const keptStates=()=>[...loadSaves(),...trashedPosters().map(fromRecord)];
const storeFail=()=>{ renderSaves(); toast('Enregistrement impossible : espace du navigateur plein ou indisponible, rien n’a été perdu ; exportez vos affiches dans un fichier',true); };
/** Vignette de l'affiche courante (JPEG, ~150 px) : carte réelle avec le moteur Fichier, schématique sinon */
function saveThumb(){
  const land=doc.output.orientation==='landscape', cv=document.createElement('canvas'); cv.width=land?212:150; cv.height=land?150:212; const ctx=cv.getContext('2d')!;
  const mapFn=(c: Ctx2D,r: Rect,view?: MapView)=> ui.engine==='file' && osmData ? drawToned(c,r,doc.style.print||'none',doc.style.colors,(c,r)=>drawVectors(c,r,osmData!,view)) : thumbMap(c,r);   // tirage compris (#189)
  ui.thumb=true; try{ const g=drawPoster(ctx,cv.width,cv.height,'all',mapFn); applyTexture(ctx,cv.width,cv.height); paintQrAfterPaper(ctx,g,cv.width,cv.height); } finally{ ui.thumb=false; }
  return cv.toDataURL('image/jpeg',0.8);
}
const defaultSaveName=()=>[doc.texts.title,doc.texts.names].map(s=>(s||'').trim()).filter(Boolean).join(' · ')||'Mon affiche';
/** Enregistre l'affiche courante dans Mes affiches. Sans nom encore, elle reçoit celui-ci ; une affiche du même nom est remplacée
 *  par la courante (elle devient l'affiche courante, historique compris) ; sinon c'est une copie, désormais courante. */
async function saveCurrent(name: string, confirmed=false){
  name=(name||'').trim().slice(0,80)||defaultSaveName();
  const list=loadSaves(), same=list.find(x=>x.name.toLowerCase()===name.toLowerCase()), cur=currentRecord(), thumb=saveThumb();
  if(same && same.id!==currentIdOf() && !confirmed){ replaceAsk.value=name; return false; }   // remplacer une autre affiche : confirmation d'abord
  replaceAsk.value=null;
  if(!same && list.length>=SAVES_MAX){ toast(`${SAVES_MAX} affiches au plus : supprimez-en une d'abord`,true); return false; }
  try{
    if(same && same.id===currentIdOf()) await nameCurrent(name,thumb);
    else if(same) await replacePosterWithCurrent(same.id,thumb,name);
    else if(!cur?.name) await nameCurrent(name,thumb);
    else await copyCurrentAs(name,thumb);
  }catch(e){ toast('Enregistrement impossible : '+(e as Error).message,true); return false; }
  renderSaves(); toast(same ? `« ${name} » mise à jour` : `« ${name} » enregistrée dans Mes affiches`); return true;
}
/** Enregistrer : met à jour l'affiche ouverte (sans ressaisir son nom) ; une affiche encore sans nom reçoit `name` (à défaut, le nom proposé) */
const saveOpen=(name='')=>{ const cur=currentRecord(); return saveCurrent(cur?.name || name.trim() || defaultSaveName()); };
/** Enregistrer sous : une copie de l'affiche ouverte, sous un autre nom (le nom d'une autre affiche demande confirmation) */
async function saveAs(name: string){
  name=(name||'').trim().slice(0,80); const cur=currentRecord();
  if(!name){ toast('Donnez un nom à la copie',true); return false; }
  if(cur?.name && cur.name.toLowerCase()===name.toLowerCase()){ toast('Donnez un autre nom : celui-ci est déjà celui de l\'affiche ouverte',true); return false; }
  return saveCurrent(name);
}
/** Abandonne les modifications : l'affiche ouverte retrouve sa dernière version enregistrée (étape annulable : « Annuler » rend les modifications) */
function revertOpen(){
  const v=savedVersion(); if(!v){ toast('Aucune version enregistrée où revenir',true); return; }
  try{ applyConfig(v,'Modifications abandonnées · « Annuler » pour les retrouver'); }catch(e){ toast('Rétablissement impossible : '+(e as Error).message,true); }
  refreshOpen();
}
/** Reprend une affiche de Mes affiches : elle devient l'affiche courante, avec son propre historique ; l'affiche quittée est
 *  rangée avec le sien (nom proposé si elle n'en avait pas) */
async function restoreSave(id: string){
  const e=posterById(id); if(!e || e.deletedAt) return;
  if(id===currentIdOf()){ toast(`« ${e.name} » est déjà l'affiche en cours`); return; }
  try{
    const opened=await openPoster(id,defaultSaveName()); if(!opened) return;
    replaceState(opened.doc); const withHist=swapHistory(opened.history);
    emit('history:applied',{viewChanged:true}); emit('history:changed'); renderSaves();
    toast(`« ${e.name} » ouverte`+(withHist ? ' · son historique est repris' : ''));
  }catch(err){ toast('Ouverture impossible : '+(err as Error).message,true); }
}
/** Renomme une affiche ; refuse le nom d'une autre affiche */
async function renameSave(id: string,name: string){
  name=(name||'').trim().slice(0,80); const e=posterById(id); if(!e) return false;
  if(!name){ toast('Le nom ne peut pas être vide',true); return false; }
  if(loadSaves().some(x=>x.id!==id && x.name.toLowerCase()===name.toLowerCase())){ toast('Une autre affiche porte déjà ce nom',true); return false; }
  try{ await renamePoster(id,name); }catch(err){ toast((err as Error).message,true); return false; }
  renderSaves(); toast(`Affiche renommée « ${name} »`); return true;
}
/** Copie une affiche de Mes affiches (« X (copie) ») ; l'affiche en cours ne change pas */
async function duplicateSave(id: string){
  const e=posterById(id); if(!e) return;
  if(loadSaves().length>=SAVES_MAX){ toast(`${SAVES_MAX} affiches au plus : supprimez-en une d'abord`,true); return; }
  const name=uniqueName(e.name.slice(0,72)+' (copie)',loadSaves().map(x=>x.name));
  try{ await duplicatePoster(id,name,id===currentIdOf() ? saveThumb() : ''); }catch(err){ storeFail(); return; }
  renderSaves(); toast(`« ${name} » créée`);
}
/** Remplace l'affiche `id` par l'affiche en cours (version enregistrée comprise) ; « Annuler » pendant 10 s remet tout comme avant */
async function replaceWithCurrent(id: string){
  const e=posterById(id); if(!e || e.deletedAt || id===currentIdOf()) return;
  let undo: ReplaceUndo | null=null;
  try{ undo=await replacePosterWithCurrent(id,saveThumb()); }catch(err){ toast('Remplacement impossible : '+(err as Error).message,true); return; }
  renderSaves(); if(!undo) return;
  const u=undo;
  toast(`« ${e.name} » remplacée par l'affiche en cours`,false,{label:'Annuler',fn:()=>{ void undoReplace(u).then(r=>{
    if(r){ replaceState(r.doc); swapHistory(r.history); emit('history:applied',{viewChanged:true}); emit('history:changed'); }
    renderSaves(); toast('Remplacement annulé'); }).catch(err=>toast('Annulation impossible : '+(err as Error).message,true)); }},10000);
}
/** Met une affiche à la corbeille (30 jours) ; l'affiche en cours reste ouverte, sans nom */
async function deleteSave(id: string){
  const e=posterById(id); if(!e) return;
  let tid=''; try{ tid=await trashPoster(id); }catch(err){ toast((err as Error).message,true); return; }
  selection.value=new Set([...selection.value].filter(x=>x!==id));
  renderSaves();
  toast(`« ${e.name} » mise à la corbeille`,false,tid ? {label:'Annuler',fn:()=>{ void restoreFromTrash(tid,true); }} : undefined,6000);
}
/** Sort une affiche de la corbeille (sous un nom libre) */
async function restoreFromTrash(id: string,quiet=false){
  const e=posterById(id); if(!e || !e.deletedAt) return;
  if(loadSaves().length>=SAVES_MAX){ toast(`${SAVES_MAX} affiches au plus : supprimez-en une d'abord`,true); return; }
  const name=uniqueName(e.name,loadSaves().map(x=>x.name));
  try{ await untrashPoster(id,name); }catch(err){ toast((err as Error).message,true); return; }
  renderSaves(); toast(quiet ? `« ${name} » rétablie` : `« ${name} » remise dans Mes affiches`);
}
/** Supprime pour de bon une affiche de la corbeille, ou toute la corbeille, puis les images que plus rien n'utilise */
async function purgeTrash(id?: string){
  try{ await emptyTrash(id); }catch(err){ toast((err as Error).message,true); return; }
  renderSaves(); toast(id ? 'Affiche supprimée définitivement' : 'Corbeille vidée'); gc(keptStates).catch(()=>{});
}
/** Téléchargement d'un fichier JSON (aucun envoi : lien local vers un Blob) */
function downloadJson(obj: unknown,file: string){
  const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([JSON.stringify(obj,null,1)],{type:'application/json'})); a.download=file;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href),5000);
}
const LAYOUT_NAME=(k: string)=>(LAYOUTS.find(l=>l[0]===k)||[,''])[1];
// ---------- État lu par l'interface (src/ui/saves-panel.tsx) ----------
/** Mes affiches enregistrées */
export const savesState=signal<Save[]>([]);
/** Corbeille : affiches, jours restants, taille approchée (octets) */
export const trashState=signal<{list: (Save & {left: number; deletedAt: string})[]; bytes: number}>({list:[],bytes:0});
/** Affiche ouverte : son nom (vide tant qu'elle n'est pas enregistrée), modifications non enregistrées, version de référence */
export const openState=signal({id:'',name:'',dirty:false,canRevert:false});
/** Espace du navigateur : utilisé et disponible (octets), null si le navigateur ne le dit pas */
export const storageInfo=signal<{used: number; quota: number} | null>(null);
/** Nom déjà pris par une autre affiche : le remplacement attend une confirmation (composant Saves) */
export const replaceAsk=signal<string|null>(null);
/** Affiches choisies pour un export partiel */
export const selection=signal<Set<string>>(new Set());
/** Au-delà de cette taille, la corbeille avertit (octets) */
export const TRASH_WARN_BYTES=25*1024*1024;
function refreshOpen(){
  const r=currentRecord(), next={id:currentIdOf(), name:r?.name||'', dirty:isDirty(), canRevert:!!savedVersion()}, p=openState.peek();
  if(p.id!==next.id || p.name!==next.name || p.dirty!==next.dirty || p.canRevert!==next.canRevert) openState.value=next;
}
/** Taille approchée de la corbeille : documents, vignettes et illustrations de ses affiches */
async function trashBytes(list: PosterRecord[]){
  let n=0; const refs=new Set<string>();
  for(const r of list){ n+=JSON.stringify(r.doc).length+(r.thumbnail?.length||0); const ref=refOf(r.doc as any); if(ref) refs.add(ref); }
  for(const ref of refs){ const rec=await store.get(ref); n+=rec?.size ?? rec?.blob?.size ?? 0; }
  return n;
}
function renderSaves(){
  savesState.value=loadSaves(); refreshOpen();
  const t=trashedPosters(), list=trashSaves();
  trashState.value={list,bytes:trashState.peek().bytes};
  void trashBytes(t).then(bytes=>{ trashState.value={list:trashSaves(),bytes}; });
  try{ navigator.storage?.estimate?.().then(e=>{ if(e.usage!=null && e.quota) storageInfo.value={used:e.usage,quota:e.quota}; }).catch(()=>{}); }catch(e){ /* sans estimation */ }
}
/** Mes affiches : section Sauvegarde de l'onglet Export (nom proposé, liste à jour, champ du nom sélectionné) */
function openSaves(){ saveNameDraft.value=defaultSaveName(); renderSaves(); showTab('object'); const f=document.getElementById('fold-saves') as HTMLDetailsElement|null; if(f && !f.open) f.open=true; setTimeout(()=>{ panelScroll.to(document.getElementById('saves-title')); document.getElementById('save-name')?.focus({preventScroll:true}); },50); }
function initSaves(){
  renderSaves();
  on('tab:export',()=>{ if(!saveNameDraft.value.trim()) saveNameDraft.value=defaultSaveName(); renderSaves(); });
  for(const ev of ['state:saved','history:applied','state:commit'] as const) on(ev,refreshOpen);
  addEventListener('keydown',e=>{ if((e.ctrlKey||e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase()==='s'){ e.preventDefault(); void saveOpen(defaultSaveName()).then(ok=>{ if(!ok && replaceAsk.value) openSaves(); }); } });
}

export {defaultSaveName, deleteSave, downloadJson, duplicateSave, initSaves, keptStates, LAYOUT_NAME, loadSaves, normSave, openSaves, purgeTrash, renameSave, renderSaves, replaceWithCurrent, restoreFromTrash, restoreSave, revertOpen, saveAs, saveCurrent, saveOpen, savedState, SAVES_MAX, saveThumb, storeFail};
