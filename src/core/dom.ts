/* City Map Studio — Socle navigateur (#118) : accès aux éléments, création sans innerHTML, boutons, état et messages,
 * chargement de script. Couche basse : n'importe rien, utilisable par tous les modules. */
/** Élément du document par son id, supposé présent (balisage de index.html). Type par défaut : champ de saisie, le plus
 *  fréquent (value, checked, disabled) ; préciser sinon : $<HTMLCanvasElement>('c'). */
const $=<T extends HTMLElement = HTMLInputElement>(id: string) => document.getElementById(id) as T;
/** Crée un élément sans innerHTML : h('button', {type:'button', className:'card', dataset:{v:k}, style:{…}}, enfant, 'texte').
 *  Les textes sont insérés comme texte (jamais interprétés) et les styles passent par le CSSOM (compatibles avec la CSP). */
function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, any>={}, ...kids: (Node | string | null | undefined)[]): HTMLElementTagNameMap[K] {
  const e=document.createElement(tag);
  for(const [k,v] of Object.entries(props)){
    if(k==='dataset') Object.assign(e.dataset,v); else if(k==='style') Object.assign(e.style,v);
    else if(k in e && !k.includes('-')) (e as any)[k]=v; else e.setAttribute(k,v);
  }
  e.append(...kids.filter((x): x is Node | string=>x!=null)); return e;
}
function setSeg(id: string,v: string){ document.querySelectorAll<HTMLElement>(`#${id} button`).forEach(b=>{ const on=b.dataset.v===String(v); b.classList.toggle('on',on);
  if(b.getAttribute('role')==='radio') b.setAttribute('aria-checked',String(on)); else b.setAttribute('aria-pressed',String(on)); }); }
/** État « choisi » d'un bouton de sélection : classe visuelle et état ARIA */
function pressed(b: Element,on: boolean){ b.classList.toggle('on',on); b.setAttribute('aria-pressed',String(on)); }
// ---------- Retours d'état (#182, chantier G) : deux canaux seulement ----------
// Le message bref (toast) pour ce qui passe, le bandeau pour ce qui dure (état de la carte, mise à jour). Plusieurs sources se partagent le bandeau,
// la première présente l'emporte : « engine » (carte indisponible, aucun fichier), « update » (nouvelle version), « status » (chargement, attente, erreur).
type BannerSrc='engine' | 'update' | 'status';
interface BannerOpts { txt: string; label?: string; action?: (()=>void) | null; later?: (()=>void) | null }
const banners: Partial<Record<BannerSrc,BannerOpts>>={};
let bannerHook=()=>{};
/** Le module de l'interface qui recalcule la hauteur du panneau quand le bandeau apparaît ou disparaît (couche basse : rien d'importé) */
function setBannerHook(f: ()=>void){ bannerHook=f; }
function bannerSet(src: BannerSrc,o: BannerOpts | null){
  if(o) banners[src]=o; else delete banners[src];
  const cur=(['update','status','engine'] as BannerSrc[]).map(k=>banners[k]).find(Boolean);
  $('banner').classList.toggle('show',!!cur);
  if(cur){
    $('banner-text').textContent=cur.txt;
    const b=$('btn-banner'); b.textContent=cur.label||''; b.onclick=cur.action||null; b.hidden=!cur.action;
    const l=$('btn-banner-later'); l.onclick=cur.later||null; l.hidden=!cur.later;
  }
  bannerHook();
}
let curStatus='Prêt';
/** Dernier état écrit (message du module qui l'a posé) */
const statusText=()=>curStatus;
/** État de l'application : « Prêt » ne dit rien ; un message sans gravité passe en message bref ; chargement (s'il dure plus de 0,6 s), attente et erreur
 *  restent écrits dans le bandeau tant qu'ils durent. */
function setStatus(t: string,kind?: string,detail?: string){
  curStatus=t; clearTimeout(statusT);
  if(kind==='busy'){ statusT=setTimeout(()=>bannerSet('status',{txt:t}),600); return; }
  if(kind){ bannerSet('status',{txt:detail?t+' — '+detail:t}); return; }
  bannerSet('status',null);
  if(!/^Prêt/.test(t)) toast(t);
}
let toastT=0, statusT=0;
/** Message bref ; `action` {label,fn} ajoute un bouton (ex. « Annuler » après un réglage) et prolonge l'affichage ; `ms` : durée d'affichage. */
function toast(msg: string,err?: boolean,action?: {label: string; fn: ()=>void},ms?: number){
  const t=$('toast'); t.textContent=msg;
  if(action){ const b=document.createElement('button'); b.type='button'; b.textContent=action.label;
    b.onclick=()=>{ t.className=''; action.fn(); }; t.append(b); }
  t.className='show'+(err?' err':'')+(action?' act':''); clearTimeout(toastT);
  toastT=setTimeout(()=>t.className='',ms ?? (err?6000:action?5000:3200)); }
/** Charge un script local (données du ciel) ; `integrity` (SRI) pour un fichier servi par un tiers */
function loadScript(src: string,ms: number,integrity?: string){
  return new Promise<void>((res,rej)=>{ const sc=document.createElement('script'); sc.src=src; sc.async=true;
    if(integrity){ sc.integrity=integrity; sc.crossOrigin='anonymous'; }
    const t=setTimeout(()=>{sc.remove();rej(new Error('délai dépassé'))},ms);
    sc.onload=()=>{clearTimeout(t);res()}; sc.onerror=()=>{clearTimeout(t);sc.remove();rej(new Error('bloqué'))};
    document.head.appendChild(sc); });
}

export {$, bannerSet, h, loadScript, pressed, setBannerHook, setSeg, setStatus, statusText, toast};