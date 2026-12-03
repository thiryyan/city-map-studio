/* City Map Studio — Partage par lien et application d'une configuration (#118, issu de features.ts). */
import {shareUrl} from '../core/ui-signals.js';
import {emit} from '../core/events.js';
import {toast} from '../core/dom.js';

import {commitHistory} from '../core/doc/history.js';
import {drawTexture, layoutPreview, redrawAll, scheduleOver} from '../view/preview.js';
import {loadFonts} from '../render/fonts.js';
import {goTo} from './places.js';
import {setPlacing} from '../core/port.js';
import {bumpThumbs} from '../core/thumbs.js';
import {replaceState, snapshotDoc} from '../core/doc/store.js';
import {parseDoc, toDoc} from '../core/doc/poster-doc.js';
import {doc, SHARE_MAX_BYTES, SHARE_MAX_CHARS} from '../core/doc/state.js';
import {PosterDoc} from '../core/doc/schema.js';
import {SHARE_MAX_POINTS, simplifyTo, type LatLng} from '../core/route-draw.js';
// ---------- Partage par lien ----------
// Le document de l'affiche (sans un itinéraire long) est compressé dans l'ancre de l'adresse (#a=…) :
// rien n'est envoyé à un serveur ; le lien contient le lieu et les textes.
const b64u={enc:(b: Uint8Array)=>{ let s=''; for(const x of b) s+=String.fromCharCode(x); return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''); },
  dec:(t: string)=>{ const s=atob(t.replace(/-/g,'+').replace(/_/g,'/')); return Uint8Array.from(s,c=>c.charCodeAt(0)); }};
/** Passe des octets dans un flux de (dé)compression ; au-delà de `max` octets produits, abandonne (lien piégé) */
async function pipeBytes(bytes: Uint8Array,stream: CompressionStream | DecompressionStream,max=Infinity){
  const reader=new Blob([bytes as BlobPart]).stream().pipeThrough(stream).getReader() as ReadableStreamDefaultReader<Uint8Array>, parts: Uint8Array[]=[]; let n=0;
  for(;;){ const {done,value}=await reader.read(); if(done) break;
    n+=value.length; if(n>max){ reader.cancel().catch(()=>{}); throw new Error('contenu trop volumineux'); }
    parts.push(value); }
  const out=new Uint8Array(n); let o=0; for(const p of parts){ out.set(p,o); o+=p.length; } return out;
}
async function encodeShare(){
  const o=snapshotDoc(); let dropped=false;
  const r=o.places.route;   // budget du lien : 400 points ; un itinéraire plus long est d'abord simplifié (Douglas-Peucker, #167), omis seulement si cela ne suffit pas
  if(r && r.pts.length>SHARE_MAX_POINTS){ const s=simplifyTo(r.pts as LatLng[],SHARE_MAX_POINTS); if(s) r.pts=s; else { o.places.route=null; dropped=true; } }
  const raw=new TextEncoder().encode(JSON.stringify(toDoc(o)));   // PosterDoc (#118)
  const data=window.CompressionStream ? 'z'+b64u.enc(await pipeBytes(raw,new CompressionStream('deflate-raw'))) : 'j'+b64u.enc(raw);
  return {url:location.href.split('#')[0]+'#a='+data, dropped};
}
async function decodeShare(t: string){
  if(t.length>SHARE_MAX_CHARS) throw new Error('lien trop long');
  const kind=t[0], bytes=b64u.dec(t.slice(1));
  const raw = kind==='z' ? await pipeBytes(bytes,new DecompressionStream('deflate-raw'),SHARE_MAX_BYTES) : bytes;
  if(raw.length>SHARE_MAX_BYTES) throw new Error('contenu trop volumineux');
  const o=JSON.parse(new TextDecoder().decode(raw));
  if(!o || typeof o!=='object' || Array.isArray(o)) throw new Error('contenu invalide');
  return parseDoc(o);   // PosterDoc, ou état nu d'un lien d'avant #118
}
/** Lien Présentoir (#169) : même ancre `a=` et même validation ; `view=gift` ne change que l'affichage (aucune action sans geste du destinataire) */
const giftUrl=(url: string)=>url.replace('#a=','#view=gift&a=');
/** Ancre d'un lien Présentoir (`#view=gift&a=…`, paramètres dans n'importe quel ordre) : la donnée `a`, ou null */
function giftData(hash: string): string | null {
  const p=new URLSearchParams(hash.replace(/^#/,'')); const a=p.get('a');
  return p.get('view')==='gift' && a && /^[zj][A-Za-z0-9_-]+$/.test(a) ? a : null;
}
async function shareLink(gift=false){
  try{ const r=await encodeShare(), {dropped}=r, url=gift?giftUrl(r.url):r.url; shareUrl.value=url; setTimeout(()=>(document.getElementById('share-out') as HTMLInputElement | null)?.select(),30);
    let ok=false; try{ await navigator.clipboard.writeText(url); ok=true; }catch(e){}
    toast((ok?(gift?'Lien Présentoir copié':'Lien copié'):'Copiez le lien affiché')+(dropped?' · itinéraire non inclus (trop long)':'')+(doc.illustration.img?' · l\'illustration n\'est pas dans le lien : le destinataire devra l\'importer':'')); }
  catch(e){ toast('Lien impossible : '+(e as Error).message,true); }
}
async function loadFromHash(){
  const r=/^#s=([zj][A-Za-z0-9_-]+)$/.exec(location.hash);   // recette de style (#167) : module chargé à la demande
  if(r){ try{ await (await import('./recipes.js')).openRecipeLink(r[1]); } catch(e){ toast('Lien de recette illisible : '+(e as Error).message,true); } finally{ history.replaceState(null,'',location.pathname+location.search); } return; }
  const m=/^#a=([zj][A-Za-z0-9_-]+)$/.exec(location.hash); if(!m) return;
  try{ applyConfig(await decodeShare(m[1]),'Affiche chargée depuis le lien · « Annuler » pour retrouver la vôtre'); }
  catch(e){ toast('Lien d\'affiche illisible : '+(e as Error).message,true); }
  finally{ history.replaceState(null,'',location.pathname+location.search); }
}
/** Applique une configuration venue de l'extérieur (lien, fichier, sauvegarde) : validée champ par champ (parseDoc),
 *  étape d'historique annulable ; en cas d'erreur, l'affiche précédente revient intacte. */
function applyConfig(o: unknown,msg?: string){
  let before: PosterDoc | null=null;
  try{
    commitHistory(0);
    const fresh=parseDoc(o); before=snapshotDoc();   // PosterDoc v2, v1, ou état nu des liens et fichiers d'avant #118
    replaceState(fresh);
    setPlacing(false); emit('state:synced'); layoutPreview(); loadFonts().then(()=>{ scheduleOver(); bumpThumbs(); }); goTo(doc.places.center.lat,doc.places.center.lon,doc.places.zoom); redrawAll(true); drawTexture();
    commitHistory(); if(msg) toast(msg);
  }catch(e){
    if(before){ replaceState(before); try{ emit('state:synced'); layoutPreview(); }catch(_){} commitHistory(); }   // jamais d'état à moitié appliqué
    throw e;
  }
}

export {applyConfig, b64u, decodeShare, encodeShare, giftData, giftUrl, loadFromHash, pipeBytes, shareLink};
