/* City Map Studio — Interface : ma position et recherche d'un lieu (Nominatim) (extrait de ui/panel.ts, #119).
 * La recherche tient son état dans un signal (`searchView`) que lit le composant de l'étape Le lieu (src/ui/place-search.tsx). */
import {signal} from '@preact/signals';
import {emit} from '../core/events.js';
import {setStatus, toast} from '../core/dom.js';
import {goTo, setMarker} from '../features/places.js';
import {PRESETS} from '../content/config.js';
import {update} from '../core/doc/store.js';
import {changed} from '../view/preview.js';
import {rememberPlace} from './panel-coords.js';
import {geocoder} from '../services/geocoder.js';
import {needConsent} from '../services/consent.js';
import {doc} from '../core/doc/state.js';
import {parseCoords} from '../core/geo/coords.js';
import {engineView, packView} from '../core/ui-signals.js';

/** Mode hors ligne : moteur Fichier ou carte GPU gardée. La recherche passe alors par les cartes gardées, la recherche en ligne se demande à part. */
export const isOffline = (): boolean => engineView.value === 'file' || !!packView.value;
const LOCAL_CITY = ['city', 'town', 'village', 'hamlet', 'suburb', 'quarter', 'neighbourhood'];
/** Cartes gardées qui couvrent chaque résultat (affichées en pastille) */
async function addCoverage(list: Found[]): Promise<Found[]> {
  try { const cov = await (await import('../features/offline-search.js')).coverageOf(list); return list.map((it, i) => ({...it, maps: cov[i]!.map(m => m.name)})); } catch { return list; }
}
/** Lieu trouvé par le géocodeur (geocoder.sanitize) */
export type Found = {lat: number; lon: number; name: string; display: string; key: string; city: string; region: string; country: string; maps?: string[]};
/** Résultats : message (lu aussi par les lecteurs d'écran), liste, recherche en cours ; `focus` change quand le premier résultat doit prendre le focus */
export const searchView = signal<{busy: boolean; msg: string; status: string; items: Found[]; focus: number; offlineQ: string}>({busy: false, msg: '', status: '', items: [], focus: 0, offlineQ: ''});
export const geoBusy = signal(false);
const view = (p: Partial<ReturnType<typeof searchView.peek>>) => { searchView.value = {...searchView.peek(), ...p}; };
// ---------- Ma position (géolocalisation de l'appareil) ----------
export function locateMe(){
  if(window.isSecureContext===false){ toast('La position n\'est disponible que sur une page sécurisée (https).',true); return; }
  geoBusy.value=true; setStatus('Recherche de votre position…','busy');
  navigator.geolocation.getCurrentPosition(pos=>{
    geoBusy.value=false; const {latitude:lat,longitude:lon,accuracy}=pos.coords;
    setMarker(lat,lon); goTo(lat,lon,Math.max(doc.places.zoom,15));
    setStatus('Prêt'); toast(`Repère placé sur votre position (précision ${Math.round(accuracy)} m)`);
  },err=>{
    geoBusy.value=false; setStatus('Position indisponible','err');
    toast(err.code===1 ? 'Accès à la position refusé : autorisez-le dans les réglages du navigateur.' : err.code===3 ? 'La position n\'a pas pu être obtenue à temps.' : 'Position indisponible sur cet appareil.',true);
  },{enableHighAccuracy:true,timeout:15000,maximumAge:60000});
}
// ---------- Géocodage Nominatim ----------
// Recherche uniquement à la validation (pas d'autocomplétion : interdite par la politique d'usage de Nominatim).
// Délai, quota, relance, cache et validation des réponses : geocoder (src/services/geocoder.ts).
export const GEO_MSG: Record<string, (e: CmsError)=>string>={
  TIMEOUT:()=>'Le service de recherche ne répond pas.',
  RATE_LIMITED:e=>`Trop de recherches : réessayez dans ${Math.ceil((e.retryInMs||60000)/1000)} s.`,
  NETWORK:e=>`Recherche indisponible (${e.message}).`,
  HTTP:e=>`Recherche indisponible (${e.message}).`,
  BAD_RESPONSE:()=>'Réponse inattendue du service de recherche.'
};
/** Message de la recherche : affiché dans la liste (texte) et annoncé par la zone d'état */
export function searchMsg(t: string){ view({msg:t, status:t, items:[]}); }
/** Recherche hors ligne : coordonnées saisies, ou nom d'un lieu des cartes gardées ; « Chercher en ligne » reste proposé */
async function searchOffline(q: string){
  view({busy:true, msg:'Recherche…', status:'Recherche…', items:[], offlineQ:q});
  try{
    let items: Found[]=[];
    if(/\d/.test(q)){ try{ const c=parseCoords(q); if(c) items=[{lat:c.lat,lon:c.lon,name:'',display:`Coordonnées ${c.lat.toFixed(5)}, ${c.lon.toFixed(5)}`,key:`coords/${c.lat}/${c.lon}`,city:'',region:'',country:''}]; }catch{ /* pas des coordonnées : recherche par nom */ } }
    if(!items.length){
      const hits=await (await import('../features/offline-search.js')).searchLocal(q);
      items=hits.map(h=>({lat:h.la,lon:h.lo,name:h.name,display:`${h.name}, carte « ${h.map} »`,key:`local/${h.mapId}/${h.name}`,city:LOCAL_CITY.includes(h.c)?h.name:'',region:'',country:'',maps:[h.map]}));
    }
    items=await addCoverage(items);
    const t=items.length?`${items.length} résultat${items.length>1?'s':''} hors ligne pour « ${q} ».`:`Aucun lieu gardé hors ligne pour « ${q} ».`;
    view({msg:items.length?'':t, items, status:t, offlineQ:q, focus:items.length?searchView.peek().focus+1:searchView.peek().focus});
  }catch{ searchMsg('Recherche hors ligne indisponible.'); view({offlineQ:q}); }
  finally{ view({busy:false}); }
}
/** « Chercher en ligne » : une recherche ponctuelle auprès de Nominatim (accord demandé), sans quitter le mode hors ligne */
export const searchOnline=(q: string)=>search(q,true);
export async function search(q: string, online=false){
  q=(q||'').trim(); if(!q) return false;
  if(searchView.peek().busy) return true;
  if(!online && isOffline()){ await searchOffline(q); return true; }
  if(!needConsent(()=>search(q,online))) return true;
  view({busy:true, msg:'Recherche…', status:'Recherche…', items:[], offlineQ:''});
  try{
    const list=await geocoder.search(q);
    if(!list.length){ searchMsg('Aucun résultat.'); return true; }
    view({msg:'', items:await addCoverage(list as Found[]), status:`${list.length} résultat${list.length>1?'s':''} pour « ${q} ».`, focus:searchView.peek().focus+1});
  }catch(e){
    if((e as CmsError).code==='ABORTED') return true;
    searchMsg((GEO_MSG[(e as CmsError).code]?.(e as CmsError) ?? 'Recherche indisponible.')+' Vous pouvez placer le repère en touchant la carte.');
  }
  finally{ view({busy:false}); }
  return true;
}
/** Ferme la liste des résultats (le composant rend le focus au champ de recherche) */
export function closeResults(){ searchMsg(''); }
/** Nom donné au lieu choisi : sa ville, ou à défaut (site naturel, monument isolé, lieu-dit) le nom du lieu lui-même */
export const placeName=(it: Found)=>{ const d=(it.display||'').split(',')[0].trim(); return it.city || it.name || (/^[-\d.\s]+$/.test(d)?'':d); };   // jamais de simples coordonnées
/** Le titre (ville ou, à défaut, nom du lieu) et le sous-titre (région • pays) suivent le résultat choisi, comme pour les villes proposées,
 *  sauf s'ils ont été personnalisés : seuls un texte vide, celui d'une ville proposée ou le dernier posé ici sont remplacés.
 *  Rend le nouveau titre, ou '' si rien n'a changé. */
let autoTexts: Record<string, string>={title:'',subtitle:''};
function followCity(it: Found){
  const city=placeName(it), sub=[it.region,it.country].filter(Boolean).join(' • ');
  if(!city) return '';
  const free=(k: string,i: number)=>{ const v=(doc.texts[k]||'').trim(); return !v || v===autoTexts[k] || PRESETS.some(p=>p[i]===v); };
  const t=free('title',4) && doc.texts.title!==city, s=!!sub && free('subtitle',5) && doc.texts.subtitle!==sub;
  if(t){ update(_s=>(_s.texts.title=city)); autoTexts.title=city; }
  if(s){ update(_s=>(_s.texts.subtitle=sub)); autoTexts.subtitle=sub; }
  if(t||s){ emit('state:synced'); changed(); }
  return t ? city : '';
}
/** Hors ligne : charge la carte gardée qui couvre le lieu choisi, si la carte actuelle ne le couvre pas */
const loadCoveringMap=(lat: number,lon: number)=>{ if(isOffline()) void import('./offline-panel.js').then(m=>m.ensureMapFor(lat,lon)).catch(()=>{}); };
/** « Carte + repère » : centre la carte, place le repère, suit la ville */
export function pickWithCity(it: Found){
  const {lat,lon}=it; rememberPlace(lat,lon,placeName(it),[it.region,it.country].filter(Boolean).join(' • '));
  update(_s=>(_s.places.marker={lat,lon})); goTo(lat,lon); const t=followCity(it);
  view({msg:'', items:[], status:'Carte centrée et repère placé.'+(t?` Titre : ${t}.`:'')}); if(t) toast('Titre : '+t);
  loadCoveringMap(lat,lon);
}
/** « Repère seul » */
export function pickMarkerOnly(it: Found){
  const {lat,lon}=it; rememberPlace(lat,lon,placeName(it),[it.region,it.country].filter(Boolean).join(' • '));
  setMarker(lat,lon); view({msg:'', items:[], status:''}); toast('Repère placé');   // la vue ne change pas : la carte chargée reste celle de la vue
}
