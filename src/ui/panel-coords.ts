/* City Map Studio — Interface : taille du texte de l'interface, saisie des coordonnées, texte du repère (extrait de ui/panel.ts, #119). */
import {signal} from '@preact/signals';
import {$, toast} from '../core/dom.js';
import {applySheet} from './sheet.js';
import {goTo, setMarker} from '../features/places.js';
import {geom} from '../render/layout.js';
import {posterDims, viewBounds} from '../core/geo/geo.js';
import {PRESETS} from '../content/config.js';
import {doc} from '../core/doc/state.js';
// ---------- Taille du texte de l'interface (A− / A+) ----------
// Préférence d'affichage propre à l'appareil : hors de l'état de l'affiche, non concernée par « Réinitialiser ».
const UI_SCALE_KEY='cms:uiScale', UI_SCALES=[0.875,1,1.125,1.25,1.375];
let uiScale=(()=>{ try{ const v=parseFloat(localStorage.getItem(UI_SCALE_KEY)||''); return UI_SCALES.includes(v)?v:1; }catch(e){ return 1; } })();
export function applyUiScale(){
  const r=document.documentElement.style;
  if(uiScale===1) r.removeProperty('font-size'); else r.fontSize=(uiScale*100)+'%';   // 100 % : réglage du système (Dynamic Type sur iOS)
  $('uiScaleTxt').textContent=Math.round(uiScale*100)+' %';
  $('bUiSmaller').disabled=uiScale===UI_SCALES[0]; $('bUiLarger').disabled=uiScale===UI_SCALES[UI_SCALES.length-1];
  try{ uiScale===1 ? localStorage.removeItem(UI_SCALE_KEY) : localStorage.setItem(UI_SCALE_KEY,String(uiScale)); }catch(e){}
  requestAnimationFrame(()=>applySheet());
}
export function stepUiScale(d: number){ const i=UI_SCALES.indexOf(uiScale); uiScale=UI_SCALES[Math.max(0,Math.min(UI_SCALES.length-1,i+d))]; applyUiScale(); toast(`Texte de l'interface : ${Math.round(uiScale*100)} %`); }
/** Lit des coordonnées saisies : décimal (point ou virgule), DMS / DM avec N S E W O, ou URL de carte. Renvoie {lat,lon} ou lève une erreur. */
export function parseCoords(input: string){
  let t=String(input||'').trim(); if(!t) throw new Error('Saisissez des coordonnées.');
  const url=t.match(/@(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/) || t.match(/[?&#](?:mlat|lat|q|query|ll)=(-?\d+(?:\.\d+)?)(?:,|&mlon=|&lon=|%2C)(-?\d+(?:\.\d+)?)/i) || t.match(/#map=[\d.]+\/(-?\d+(?:\.\d+)?)\/(-?\d+(?:\.\d+)?)/);
  let lat: number | undefined, lon: number | undefined;
  if(url){ lat=+url[1]; lon=+url[2]; }
  else{
    const toks=[...t.matchAll(/(-?\d+(?:[.,]\d+)?)|([NSEWO])(?![a-z])/gi)].map((m): {n?: string; h?: string}=>m[1]!=null?{n:m[1]}:{h:m[2].toUpperCase()});
    const nums=toks.filter(x=>x.n!=null);
    if(!nums.length) throw new Error('Format non reconnu : saisissez « latitude, longitude ».');
    const val=(g: string[])=>{ if(!g.length||g.length>3) throw new Error('Format non reconnu.');
      const v=g.map((x: string)=>parseFloat(x.replace(',','.'))); const neg=g[0].startsWith('-');
      if(v.slice(1).some((x: number)=>x<0||x>=60)) throw new Error('Minutes et secondes doivent être comprises entre 0 et 60.');
      const a=Math.abs(v[0])+(v[1]||0)/60+(v[2]||0)/3600; return neg?-a:a; };
    if(toks.some(x=>x.h)){
      type G = {nums: string[]; h: string | null};
      const groups: G[]=[]; const prefix=!!toks[0].h; let cur: G={nums:[],h:null};
      for(const x of toks){
        if(x.h){ if(prefix){ if(cur.h||cur.nums.length) groups.push(cur); cur={nums:[],h:x.h}; } else { cur.h=x.h; groups.push(cur); cur={nums:[],h:null}; } }
        else cur.nums.push(x.n!);
      }
      if(cur.h||cur.nums.length) groups.push(cur);
      if(groups.length!==2||groups.some(g=>!g.h)) throw new Error('Indiquez une latitude (N/S) et une longitude (E/O).');
      for(const g of groups){ let v=val(g.nums); if('SWO'.includes(g.h!)) v=-Math.abs(v); if('NS'.includes(g.h!)) lat=v; else lon=v; }
      if(lat==null||lon==null) throw new Error('Indiquez une latitude (N/S) et une longitude (E/O).');
    } else {
      if(nums.length%2||nums.length>6||!nums.length) throw new Error('Format non reconnu : saisissez « latitude, longitude ».');
      const k=nums.length/2; lat=val(nums.slice(0,k).map(x=>x.n!)); lon=val(nums.slice(k).map(x=>x.n!));
    }
  }
  if(lat==null||lon==null||!isFinite(lat)||!isFinite(lon)||Math.abs(lat)>85||Math.abs(lon)>180) throw new Error('Coordonnées hors limites (latitude ±85°, longitude ±180°).');
  return {lat,lon};
}
/** Coordonnées saisies pour le lieu de rencontre (champ de l'étape Le lieu) */
export const markerDraft=signal('');
/** Place le repère aux coordonnées saisies ; vide le champ en cas de succès */
export function placeMarkerFromInput(text: string){
  let c; try{ c=parseCoords(text); }catch(e){ toast((e as Error).message,true); return; }
  setMarker(c.lat,c.lon);
  const g=geom(doc,posterDims().W,posterDims().H), v=viewBounds(doc.places,g.map.h/g.map.w,0);
  const out=c.lat<v.s||c.lat>v.n||c.lon<v.w||c.lon>v.e;
  if(out) goTo(c.lat,c.lon);
  markerDraft.value=''; (document.activeElement as HTMLElement | null)?.blur?.();
  toast('Repère placé'+(out?' · carte recentrée':''));
}
/** Villes choisies par la recherche (nom, « région • pays », point choisi), gardées dans ce navigateur : 30 au plus, les plus récentes d'abord ;
 *  signal lu par l'étape Le lieu (src/ui/step-place.tsx), qui nomme la ville et le lieu de rencontre */
export interface KnownPlace { lat: number; lon: number; name: string; sub: string }
const PLACES_KEY='cms:places';
function loadPlaces(): KnownPlace[] {
  let a: any=[]; try{ a=JSON.parse(localStorage.getItem(PLACES_KEY)||'[]'); }catch(e){}
  const ok=(p: any)=>p && Number.isFinite(p.lat) && Number.isFinite(p.lon) && Math.abs(p.lat)<=90 && Math.abs(p.lon)<=180 && typeof p.name==='string' && p.name.trim();
  return (Array.isArray(a)?a:[]).filter(ok).slice(0,30).map((p: any)=>({lat:p.lat,lon:p.lon,name:p.name.slice(0,120),sub:typeof p.sub==='string'?p.sub.slice(0,160):''}));
}
export const knownPlaces=signal<KnownPlace[]>(loadPlaces());
export function rememberPlace(lat: number,lon: number,name?: string,sub?: string){
  if(!name) return;
  const l=knownPlaces.value.filter(p=>!(p.name===name && Math.hypot(p.lat-lat,p.lon-lon)<1e-4));
  l.unshift({lat,lon,name,sub:sub||''}); knownPlaces.value=l.slice(0,30);
  try{ localStorage.setItem(PLACES_KEY,JSON.stringify(knownPlaces.value)); }catch(e){}
}
/** Ville connue la plus proche d'un point (5 km au plus) parmi les villes proposées et celles choisies par la recherche */
export type NearPlace = KnownPlace & {preset?: unknown};
export function nearestPlace({lat,lon}: {lat: number; lon: number}): NearPlace | null {
  const all: NearPlace[]=[...PRESETS.map(p=>({lat:p[1],lon:p[2],name:p[4],sub:p[5],preset:p})),...knownPlaces.value];
  let best: NearPlace | null=null, bd=5;
  for(const p of all){ const dy=(lat-p.lat)*111.2, dx=(lon-p.lon)*111.2*Math.cos(lat*Math.PI/180), d=Math.hypot(dx,dy); if(d<bd){ bd=d; best=p; } }
  return best;
}
