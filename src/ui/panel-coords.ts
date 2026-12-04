/* City Map Studio — Interface : taille du texte de l'interface, saisie des coordonnées, texte du repère (extrait de ui/panel.ts, #119). */
import {signal} from '@preact/signals';
import {toast} from '../core/dom.js';
import {applySheet} from './sheet.js';
import {goTo, setMarker} from '../features/places.js';
import {geom} from '../render/layout.js';
import {posterDims, viewBounds} from '../core/geo/geo.js';
import {PRESETS} from '../content/config.js';
import {doc} from '../core/doc/state.js';
import {uiScaleView, uiThemeView} from '../core/ui-signals.js';
import {parseCoords} from '../core/geo/coords.js';
// ---------- Taille du texte de l'interface (A− / A+) ----------
// Préférence d'affichage propre à l'appareil : hors de l'état de l'affiche, non concernée par « Réinitialiser ».
const UI_SCALE_KEY='cms:uiScale', UI_SCALES=[0.875,1,1.125,1.25,1.375];
let uiScale=(()=>{ try{ const v=parseFloat(localStorage.getItem(UI_SCALE_KEY)||''); return UI_SCALES.includes(v)?v:1; }catch(e){ return 1; } })();
export function applyUiScale(){
  const r=document.documentElement.style;
  if(uiScale===1) r.removeProperty('font-size'); else r.fontSize=(uiScale*100)+'%';   // 100 % : réglage du système (Dynamic Type sur iOS)
  uiScaleView.value={pct:Math.round(uiScale*100), atMin:uiScale===UI_SCALES[0], atMax:uiScale===UI_SCALES[UI_SCALES.length-1]};
  try{ uiScale===1 ? localStorage.removeItem(UI_SCALE_KEY) : localStorage.setItem(UI_SCALE_KEY,String(uiScale)); }catch(e){}
  requestAnimationFrame(()=>applySheet());
}
/** Thèmes de l'interface : `id` = valeur de data-theme (« sombre » = thème d'origine, sans attribut), `bar` = couleur de la barre du navigateur */
export const UI_THEMES=[
  {id:'sombre',label:'Sombre',bar:'#16161a'},
  {id:'clair',label:'Clair',bar:'#f3f3f6'},
  {id:'papier',label:'Papier',bar:'#ece3d0'},
  {id:'minuit',label:'Minuit',bar:'#0b1220'}] as const;
const UI_THEME_KEY='cms:uiTheme';
export function applyUiTheme(id?: string){
  if(id===undefined){ try{ id=localStorage.getItem(UI_THEME_KEY)||'sombre'; }catch(e){ id='sombre'; } }
  const t=UI_THEMES.find(x=>x.id===id)||UI_THEMES[0], r=document.documentElement;
  if(t.id==='sombre') r.removeAttribute('data-theme'); else r.setAttribute('data-theme',t.id);
  document.querySelector('meta[name=theme-color]')?.setAttribute('content',t.bar);
  document.querySelector('meta[name=color-scheme]')?.setAttribute('content',t.id==='clair'||t.id==='papier'?'light':'dark');
  uiThemeView.value=t.id;
  try{ t.id==='sombre' ? localStorage.removeItem(UI_THEME_KEY) : localStorage.setItem(UI_THEME_KEY,t.id); }catch(e){}
}
applyUiTheme();   // dès le chargement du module : pas d'éclair du thème d'origine
export function stepUiScale(d: number){ const i=UI_SCALES.indexOf(uiScale); uiScale=UI_SCALES[Math.max(0,Math.min(UI_SCALES.length-1,i+d))]; applyUiScale(); toast(`Texte de l'interface : ${Math.round(uiScale*100)} %`); }
export {parseCoords};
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
