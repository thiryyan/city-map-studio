/* City Map Studio — Fichiers d'affiche : export (affiche ouverte, sélection, tout) et import avec choix (#193). */
import {signal} from '@preact/signals-core';
import {toast} from '../core/dom.js';
import {includeImages} from '../core/ui-signals.js';
import {slug} from '../core/text.js';
import {toDoc} from '../core/doc/poster-doc.js';
import {attachImages, FILE, gc, importImages} from '../storage/illustration-images.js';
import {currentIdOf, currentRecord, overwritePoster, posterById, putPoster, SAVES_MAX} from '../storage/documents.js';
import {newId} from '../storage/migrate-db.js';
import {uniqueName} from '../core/names.js';
import {applyConfig} from './share.js';
import {clipText, defaultSaveName, downloadJson, keptStates, loadSaves, normSave, renderSaves, savedState, selection, type Save} from './saves.js';
// ---------- Fichier d'affiche ----------
// Fichier d'une affiche, fichier de plusieurs affiches : écrits en version 4 (documents PosterDoc v2, identifiant et date de mise à jour de
// chaque affiche), relus en versions 1 à 4 ; tout ce qui est relu est validé comme un lien partagé : champs connus seulement, parseDoc,
// tailles bornées. Ne sont pas inclus : le moteur cartographique (choix de l'appareil) et les données importées (fichier OSM).
// Fichiers avec illustrations intégrées : limites propres (FILE, src/storage/illustration-images.ts).
// Import : une affiche qui existe déjà (même identifiant, ou même nom) ne s'écrase jamais sans choix : Remplacer, Garder les deux ou Ignorer.
const CFG_FORMAT='city-map-studio/configuration', BAK_FORMAT='city-map-studio/sauvegardes', CFG_VERSION=4;   // 4 : identifiant et mise à jour ; 3 : PosterDoc v2 ; 2 : PosterDoc v1 ; 1 : état nu
export const CFG_MAX_BYTES=1024*1024, BAK_MAX_BYTES=16*1024*1024;
const entryOf=(e: Save)=>({id:e.id, name:e.name, savedAt:e.savedAt, updatedAt:e.updatedAt, ...(e.thumb?{thumb:e.thumb}:{}), state:toDoc(e.state)});
/** Fichier d'une affiche : celle qui est ouverte (`null`, telle qu'à l'écran) ou une affiche de Mes affiches */
async function downloadConfig(entry: Save | null){
  const cur=currentRecord(), now=new Date().toISOString();
  const e: Save = entry ?? {id:currentIdOf(), name:cur?.name||defaultSaveName(), savedAt:cur?.savedAt||now, updatedAt:now, state:savedState(), thumb:cur?.thumbnail||''};
  const c={format:CFG_FORMAT, version:CFG_VERSION, app:'City Map Studio', ...entryOf(e)};
  const {o,note}=await attachImages(c,[e.state],includeImages.value);
  downloadJson(o,`affiche-${slug(e.name)}.json`); toast('Fichier d\'affiche téléchargé'+note);
}
/** Fichier de plusieurs affiches : la sélection (`ids`), ou toutes */
async function downloadBackup(ids?: string[]){
  const all=loadSaves(), saves=ids ? all.filter(e=>ids.includes(e.id)) : all;
  if(!saves.length){ toast(ids ? 'Aucune affiche choisie' : 'Aucune affiche enregistrée à exporter',true); return; }
  const {o,note}=await attachImages({format:BAK_FORMAT, version:CFG_VERSION, app:'City Map Studio', savedAt:new Date().toISOString(), saves:saves.map(entryOf)},saves.map(e=>e.state),includeImages.value);
  downloadJson(o, `mes-affiches-${new Date().toISOString().slice(0,10)}.json`);
  toast(`${saves.length} affiche${saves.length>1?'s':''} exportée${saves.length>1?'s':''} dans un fichier`+note);
}
// ---------- Import avec choix ----------
export type Choice='add'|'replace'|'both'|'skip'|'draft';
/** Rapport entre une affiche du fichier et celles de Mes affiches */
export type Status='new'|'same'|'newer'|'older'|'differs'|'name';
export interface PlanEntry { save: Save; status: Status; target?: {id: string; name: string}; choice: Choice }
export interface Plan { file: string; entries: PlanEntry[]; images?: unknown; note: string; single: boolean }
/** Import en attente de choix (panneau Mes affiches) */
export const importPlan=signal<Plan | null>(null);
/** Compare une affiche du fichier à Mes affiches : même identifiant (identique, plus récente, plus ancienne), même nom, ou nouvelle */
function classify(s: Save): {status: Status; target?: {id: string; name: string}} {
  const same=posterById(s.id);
  if(same && !same.deletedAt){
    const target={id:same.id, name:same.name};
    if(JSON.stringify(toDoc(same.doc))===JSON.stringify(toDoc(s.state))) return {status:'same',target};
    const a=Date.parse(s.updatedAt), b=Date.parse(same.updatedAt);
    return {status:a>b ? 'newer' : a<b ? 'older' : 'differs',target};
  }
  const byName=loadSaves().find(x=>x.name.toLowerCase()===s.name.toLowerCase());
  return byName ? {status:'name',target:{id:byName.id,name:byName.name}} : {status:'new'};
}
const defaultChoice=(st: Status): Choice => st==='new' ? 'add' : st==='same' ? 'skip' : 'both';
/** Choix offerts selon le rapport ; « Ouvrir sans enregistrer » seulement pour un fichier d'une seule affiche */
export const choicesFor=(st: Status,single: boolean): Choice[]=>[...(st==='new' ? ['add'] : st==='same' ? ['both'] : ['replace','both']) as Choice[],'skip',...(single ? ['draft' as Choice] : [])];
function planOf(file: string,saves: Save[],images: unknown,note: string,single: boolean): Plan {
  return {file, images, note, single, entries:saves.map(save=>{ const c=classify(save); return {save, status:c.status, ...(c.target?{target:c.target}:{}), choice:defaultChoice(c.status)}; })};
}
/** Change le choix d'une affiche du plan */
function setChoice(i: number,choice: Choice){ const p=importPlan.value; if(!p) return; importPlan.value={...p, entries:p.entries.map((e,k)=>k===i ? {...e,choice} : e)}; }
/** Même choix pour toutes les affiches qui existent déjà (celles dont ce choix est offert) */
function setAllConflicts(choice: Choice){
  const p=importPlan.value; if(!p) return;
  importPlan.value={...p, entries:p.entries.map(e=>e.status!=='new' && choicesFor(e.status,p.single).includes(choice) ? {...e,choice} : e)};
}
const cancelPlan=()=>{ importPlan.value=null; };
const plural=(n: number,w: string)=>`${n} ${w}${n>1?'s':''}`;
/** Applique les choix du plan : ajoute, remplace (version enregistrée comprise), garde les deux, ignore */
async function applyPlan(){
  const p=importPlan.value; if(!p) return;
  importPlan.value=null;
  let added=0, replaced=0, skipped=0, full=false, imgMsg='';
  try{
    const todo=p.entries.filter(e=>e.choice!=='skip');
    if(p.images && todo.length){ const r=await importImages(p.images); imgMsg=(r.added?` · ${plural(r.added,'illustration')} ajoutée${r.added>1?'s':''}`:'')+(r.bad?` · ${plural(r.bad,'illustration')} illisible${r.bad>1?'s':''} ignorée${r.bad>1?'s':''}`:''); }
    const names=()=>loadSaves().map(x=>x.name);
    for(const e of p.entries){
      const s=e.save;
      if(e.choice==='skip'){ skipped++; continue; }
      if(e.choice==='draft'){ applyConfig(s.state,`Affiche « ${s.name} » ouverte sans être enregistrée · « Annuler » pour revenir`+imgMsg+p.note); return; }
      if(e.choice==='replace' && e.target && posterById(e.target.id)){
        const t=posterById(e.target.id)!, nm=loadSaves().some(x=>x.id!==t.id && x.name.toLowerCase()===s.name.toLowerCase()) ? t.name : s.name;
        await overwritePoster(t.id,{name:nm,doc:s.state,...(s.thumb?{thumbnail:s.thumb}:{})});
        if(t.id===currentIdOf()) applyConfig(s.state);   // l'affiche ouverte suit : étape annulable
        replaced++; continue;
      }
      if(loadSaves().length>=SAVES_MAX){ full=true; break; }
      const dup=e.choice==='both' || posterById(s.id);
      const id=dup ? newId() : s.id, name=e.choice==='both' || names().some(n=>n.toLowerCase()===s.name.toLowerCase()) ? uniqueName(s.name,names()) : s.name;
      await putPoster({id,name,savedAt:s.savedAt,updatedAt:s.updatedAt,...(s.thumb?{thumbnail:s.thumb}:{}),doc:s.state,savedDoc:JSON.parse(JSON.stringify(s.state))});
      added++;
    }
  }catch(err){ renderSaves(); toast('Import impossible : '+(err as Error).message,true); return; }
  renderSaves();
  toast([added&&`${plural(added,'affiche')} ajoutée${added>1?'s':''}`, replaced&&`${plural(replaced,'affiche')} remplacée${replaced>1?'s':''}`, skipped&&`${plural(skipped,'affiche')} ignorée${skipped>1?'s':''}`].filter(Boolean).join(' · ')
    +(full?` · limite de ${SAVES_MAX} atteinte`:'')+imgMsg+p.note,full);
  gc(keptStates).catch(()=>{});
}
/** Ouvre un fichier : fichier d'une affiche, fichier de plusieurs affiches, ou état brut (ancien format). Une affiche qui existe déjà
 *  demande un choix ; tout le reste est refusé sans rien modifier. */
async function importConfigFile(file: File){
  try{
    const F=FILE;
    if(file.size>F.bakMax) throw new Error('fichier trop volumineux');
    let o: any; try{ o=JSON.parse(await file.text()); }catch(e){ throw new Error('ce n\'est pas un fichier JSON'); }
    if(!o || typeof o!=='object' || Array.isArray(o)) throw new Error('contenu invalide');
    if(o.format==='city-map-studio/style'){ await (await import('./recipes.js')).importRecipeFile(file,o); return; }   // recette de style (#167) : chargée à la demande
    // Sans illustration, les limites habituelles ; avec, des limites propres (images vérifiées une à une)
    const hasImg=!!o.images && typeof o.images==='object' && !Array.isArray(o.images);
    if(file.size>(o.format===BAK_FORMAT ? (hasImg?F.bakMax:BAK_MAX_BYTES) : (hasImg?F.cfgMax:CFG_MAX_BYTES))) throw new Error('fichier trop volumineux');
    const note=typeof o.version==='number' && o.version>CFG_VERSION ? ' (créé par une version plus récente : réglages inconnus ignorés)' : '';
    const images=hasImg ? o.images : undefined;
    if(o.format===BAK_FORMAT){
      if(!Array.isArray(o.saves)) throw new Error('fichier sans affiches');
      const saves=o.saves.slice(0,1000).map((r: unknown)=>normSave(r)).filter((s: Save | null): s is Save=>!!s);
      if(!saves.length) throw new Error('aucune affiche lisible dans ce fichier');
      importPlan.value=planOf(file.name,saves,images,note,false); return;
    }
    const raw=o.format===CFG_FORMAT ? o : (o.texts && o.layout ? {name:clipText(o.name,80),state:o} : null);   // état brut : ancien format
    const save=raw ? normSave(raw) : null;
    if(!save) throw new Error('fichier non reconnu (ni fichier d\'affiche, ni fichier de plusieurs affiches City Map Studio)');
    const plan=planOf(file.name,[save],images,note,true);
    if(plan.entries[0].status==='new' || o.format!==CFG_FORMAT){   // rien à comparer : appliqué à l'affiche en cours, comme toujours
      let imgMsg=''; if(images){ const r=await importImages(images); imgMsg=(r.added?` · ${plural(r.added,'illustration')} ajoutée${r.added>1?'s':''}`:'')+(r.bad?` · ${plural(r.bad,'illustration')} illisible${r.bad>1?'s':''} ignorée${r.bad>1?'s':''}`:''); }
      applyConfig(save.state,`Fichier « ${save.name||file.name} » ouvert · « Annuler » pour revenir`+imgMsg+note); return;
    }
    importPlan.value=plan;
  }catch(e){ toast('Ouverture impossible : '+(e as Error).message,true); }
}
/** Exporte la sélection d'affiches */
const exportSelection=()=>downloadBackup([...selection.value]);
export {applyPlan, cancelPlan, downloadBackup, downloadConfig, exportSelection, importConfigFile, setAllConflicts, setChoice};
