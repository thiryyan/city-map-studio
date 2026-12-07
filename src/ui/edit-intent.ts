/* City Map Studio — Aperçu (Lecture) et Modification ; sélection de ce qui se déplace (#82, #182) (#118, issu de features.ts). */
import {$, toast} from '../core/dom.js';
import {app, setFraming} from './sheet.js';
import {setPlacing} from './shell.js';
import {on} from '../core/events.js';
import {ready} from '../render/illustration-image.js';
import {layer, setLayer} from './illustration.js';
import {IS} from '../core/illustration-state.js';
import {qrInfo} from '../render/qr-hook.js';
import {waveInfo} from '../render/wave-hook.js';
import {placeWaveHit} from './wave-hit.js';
import {placeFriezeHit} from './frieze-hit.js';
import {placeLoupeHit} from './loupe-hit.js';
import {layoutOf} from '../content/layouts/index.js';
import {placeQrHit} from './qr-hit.js';
import {doc, ui} from '../core/doc/state.js';
import {loupeOn} from '../render/loupe.js';
import {needsPlace2} from '../content/layouts/index.js';
// ---------- Lecture et Modification ; sélection contextuelle (#82, #182) ----------
// Lecture (par défaut, mobile et ordinateur) : rien ne bouge sur l'affiche, ni carte, ni illustration, ni textes. Le verrou
// #shield couvre l'affiche ; le toucher (ou le bouton Modifier de la barre d'actions) ouvre la Modification.
// Modification : un seul choix actif à la fois (Carte · Repère · Illustration · Code QR · Textes, selon le type d'affiche), fait en touchant l'élément
// (sélection contextuelle, #182 : `pick`, appelé par l'inspecteur) ; ce qui
// est choisi reçoit les gestes, le reste est inerte (CSS `#app[data-intent]`, calque cadré de l'illustration (src/ui/illustration.ts), gestes de l'image
// dans src/ui/illustration.ts). Choix de départ : onglet Repère ou Illustration, sinon la zone touchée (carte ou illustration), sinon le
// calque cadré. « Textes » n'est jamais choisi d'office : c'est un interrupteur (un second toucher revient au choix d'avant).
// Le choix reste hors de l'état de l'affiche (pas d'historique, pas d'enregistrement).
const TEXT_KINDS: Record<string, 1>={title:1,subtitle:1,dedication:1,names:1,date:1};
const editIntent = (() => {
  const NAMES={map:'Carte',mark:'Repère',draw:'Tracé',illus:'Illustration',qr:'Code QR',wave:'Onde',frieze:'Frise',loupe:'Loupe',text:'Textes'};
  const HINT_TOUCH: Record<string, string>={loupe:'Glissez la loupe où vous voulez · le filet suit le repère', map:'Glissez · pincez pour zoomer', draw:'Touchez : un point · glissez un point · appui long : le retirer · deux doigts : cadrer', illus:'Glissez ou pincez l’illustration', text:'Glissez un texte pour le déplacer', qr:'Glissez le code pour le déplacer', wave:'Glissez l’onde pour la déplacer', frieze:'Glissez la frise pour la déplacer'};
  const HINT_MOUSE: Record<string, string>={loupe:'Glissez la loupe où vous voulez · flèches : déplacement fin · Origine : place automatique', map:'Glissez · molette pour zoomer', draw:'Cliquez : un point · glissez un point · appui long : le retirer · « Carte » pour cadrer', illus:'Glissez l’illustration · molette : taille', text:'Glissez un texte pour le déplacer', qr:'Glissez le code pour le déplacer', wave:'Glissez l’onde pour la déplacer', frieze:'Glissez la frise pour la déplacer'};
  let sig='', shown=false, pending: string | null=null, prev='map';
  const illusReady=()=>!!ready();
  const hasText=()=>{ const h=IS.hitInfo; return !!(h && (h.title || h.foot)); };
  /** Choix proposés selon le type d'affiche : Illustration seule = image et textes ; sinon carte, repère, image (si importée), textes (s'il y a un bloc à déplacer) */
  function available(){
    const m=doc.kind, a: string[]=[];
    if(m!=='illustration') a.push('map','mark');
    if(m!=='illustration' && !needsPlace2(doc.style.layout)) a.push('draw');   // Tracé manuel (#167) : jamais avec le gabarit Deux lieux (l'itinéraire n'y est pas dessiné)
    if(m!=='map' && illusReady()) a.push('illus');
    if(qrInfo.v) a.push('qr');   // seulement si le code est valide et affiché (#146)
    if(waveInfo.v) a.push('wave');   // seulement si une onde est affichée (#167)
    if(m!=='illustration' && layoutOf(doc.style.layout).traits?.frieze) a.push('frieze');   // frise du gabarit Frise (#167)
    if(m!=='illustration' && loupeOn()) a.push('loupe');   // médaillon de la loupe, déplaçable (#197)
    if(hasText()) a.push('text');
    return a;
  }
  /** Lieux qu'on peut placer : le repère principal et les lieux de plus (jamais avec le gabarit Deux lieux, ni sans carte) */
  const placeCount=()=>doc.kind==='illustration' || needsPlace2(doc.style.layout) ? 1 : 1+(doc.places.markers2||[]).length;
  /** Choix par défaut : jamais « Textes » */
  const fallback=(a: string[])=>doc.kind==='illustration' && a.includes('illus') ? 'illus' : a.includes('map') ? 'map' : a.find((v: string)=>v!=='text') || 'map';
  /** Choix de départ : placement en cours, onglet Repère ou Illustration, zone touchée, calque cadré */
  function initial(a: string[]){
    if(ui.placing && a.includes('mark')) return 'mark';
    const v=ui.tab==='look' && doc.kind==='illustration' ? 'illus' : undefined;
    if(v && a.includes(v)) return v;
    if(pending && a.includes(pending)) return pending;
    return layer()==='illus' && a.includes('illus') ? 'illus' : fallback(a);
  }
  /** Applique le choix : calque cadré, placement du repère. quiet : sans bulle d'information */
  function apply(v: string,quiet: boolean){
    if(ui.intent!==v && ui.intent!=='text') prev=ui.intent;
    ui.intent=v;
    if(doc.kind==='map-illustration' && v!=='text') setLayer(v==='illus' ? 'illus' : 'map',quiet);   // Carte + illustration : calque cadré ; sinon il est imposé par le type d'affiche
    const wantPlacing=v==='mark';
    if(wantPlacing!==ui.placing) setPlacing(wantPlacing,0);
    sync(ui.framing);
  }
  /** Choix de l'utilisateur ; « Textes » touché alors qu'il est actif : retour au choix d'avant (interrupteur) */
  function set(v: string){
    const a=available(); if(!a.includes(v)) return;
    if(v===ui.intent){ if(v==='text') apply(a.includes(prev) && prev!=='text' ? prev : fallback(a),false); return; }
    apply(v,false);
  }
  /** Calque sous un point de l'affiche (coordonnées écran) : l'image si le point n'est que dans sa zone (Carte + illustration), sinon la carte */
  function areaAt(x: number,y: number){
    const P=$('poster').getBoundingClientRect(), G=ui.geomCss, px=x-P.left, py=y-P.top;
    const inR=(r?: {x: number; y: number; w: number; h: number})=>!!r && r.w>0 && px>=r.x && px<=r.x+r.w && py>=r.y && py<=r.y+r.h;
    return doc.kind==='illustration' ? 'illus' : doc.kind==='map-illustration' && illusReady() && inR(G?.illus) && (!inR(G?.map) || (!!doc.illustration.mix.swap && (doc.illustration.mix.compo==='medallion' || doc.illustration.mix.compo==='fade'))) ? 'illus' : 'map';
  }
  /** Ouvre la Modification depuis un point de l'affiche (coordonnées écran) : la zone touchée donne le choix de départ */
  function enterAt(x: number,y: number){
    pending=areaAt(x,y);
    setFraming(true); pending=null;
  }
  /** Sélection contextuelle (#182, chantier E) : en Modification, un toucher court sur un élément le choisit (il reçoit alors les gestes, le reste est inerte) ;
   *  un toucher à vide choisit le calque touché (carte, ou image en Carte + illustration). Le repère et le tracé restent des commandes (« Placer le repère »,
   *  « Dessiner à la main ») : pendant leur geste, le toucher ne change rien. `kind` : sorte d'élément du journal d'emprises, ou '' */
  function pick(kind: string,x: number,y: number){
    if(!ui.framing || ui.placing || ui.intent==='draw') return;
    const a=available();
    const v=kind in TEXT_KINDS ? 'text' : kind==='qr' || kind==='wave' || kind==='loupe' ? kind : kind==='legend' ? 'frieze' : kind==='illustration' ? 'illus' : areaAt(x,y);
    const to=a.includes(v) ? v : fallback(a);
    if(to!==ui.intent) apply(to,false);
  }
  /** Début de la Modification */
  function begin(){
    prev='map'; apply(initial(available()),true);
  }
  /** Fin de la Modification : le placement du repère lancé depuis le sélecteur se termine avec elle */
  function end(){ if(ui.placing) setPlacing(false); ui.intent='map'; }
  /** Placement du repère terminé (ou lancé) pendant la Modification : le sélecteur suit */
  function placing(on: boolean){
    if(on) ui.intent='mark';
    else if(ui.intent==='mark') ui.intent=fallback(available());
    sync(ui.framing);
  }
  /** « Modifier » inactif quand rien ne peut bouger
   *  (Illustration sans image importée) */
  function hint(){
    const none=!ui.framing && !available().some(v=>v!=='text'), e=$('btn-edit');
    if(!ui.framing){ e.disabled=none; e.title=none ? 'Importez d\u2019abord votre illustration (onglet Illustration)' : 'Modifier l\'affiche : déplacer la carte, l\'illustration, les textes, poser le repère'; }
  }
  /** Contour de la zone de l'illustration (celle de la composition) quand « Illustration » est choisi */
  function frame(){
    const r=ui.geomCss?.illus, f=$('illustration-frame'); if(!r) return;
    Object.assign(f.style,{left:r.x+'px',top:r.y+'px',width:r.w+'px',height:r.h+'px'});
  }
  /** Choix « Code QR » (#146) : la zone de prise du code reçoit le geste, la carte devient inerte (styles posés ici, la feuille de style tient son budget) */
  function qrIntent(on: boolean){
    const h=$('hit-qr'), s=$('slot');
    h.style.pointerEvents=on ? 'auto' : ''; h.style.outline=on ? '1.5px dashed var(--acc2)' : ''; h.style.background=on ? '#c5a05914' : ''; s.style.pointerEvents=on ? 'none' : '';
    placeQrHit();
  }
  /** Choix « Onde » (#167) : même principe que le code QR */
  function waveIntent(on: boolean){
    const h=$('hit-wave'), s=$('slot');
    h.style.pointerEvents=on ? 'auto' : ''; h.style.outline=on ? '1.5px dashed var(--acc2)' : ''; h.style.background=on ? '#c5a05914' : ''; if(on) s.style.pointerEvents='none'; else if(ui.intent!=='qr') s.style.pointerEvents='';
    placeWaveHit();
  }
  /** Choix « Frise » (#167) : la zone de prise reçoit le geste, la carte devient inerte */
  function friezeIntent(on: boolean){
    const h=document.getElementById('hit-frieze'), s=$('slot'); if(!h) return;
    h.style.pointerEvents=on ? 'auto' : ''; h.style.outline=on ? '1.5px dashed var(--acc2)' : ''; h.style.background=on ? '#c5a05914' : ''; if(on) s.style.pointerEvents='none'; else if(ui.intent!=='qr' && ui.intent!=='wave') s.style.pointerEvents='';
    placeFriezeHit();
  }
  /** Choix « Loupe » (#197) : la zone de prise reçoit le geste, la carte devient inerte */
  function loupeIntent(on: boolean){
    const h=document.getElementById('hit-loupe'), s=$('slot'); if(!h) return;
    h.style.pointerEvents=on ? 'auto' : ''; h.style.outline=on ? '1.5px dashed var(--acc2)' : ''; h.style.background=on ? '#c5a05914' : ''; if(on) s.style.pointerEvents='none'; else if(ui.intent!=='qr' && ui.intent!=='wave' && ui.intent!=='frieze') s.style.pointerEvents='';
    placeLoupeHit();
  }
  /** Choix « Tracé » (#167) : la zone de prise du tracé reçoit les gestes, la carte devient inerte (CSS) ; module chargé à la demande */
  let drawMod: typeof import('./route-draw.js') | null=null;
  function drawIntent(on: boolean){
    const run=(m: typeof import('./route-draw.js'))=>m.setActive(on && ui.intent==='draw' && ui.framing,()=>set('map'));
    if(drawMod) run(drawMod); else if(on) void import('./route-draw.js').then(m=>{ drawMod=m; run(m); });
  }
  /** Affichage : choix proposés, choix actif (radio ARIA), indication en haut de la scène. Un choix devenu impossible
   *  (texte replacé dans le gabarit, image retirée) est remplacé. Renvoie vrai si le sélecteur apparaît ou disparaît
   *  (le pied change de hauteur). */
  function sync(bar?: boolean){
    bar = bar===undefined ? ui.framing : !!bar;
    const was=shown, a=bar ? available() : [];
    if(bar && !a.includes(ui.intent)){
      const v=fallback(a);
      if(a.includes(v) && v!=='text') apply(v,true); else setFraming(false);   // plus rien à déplacer (image retirée) : retour en Lecture
      return was!==shown;
    }
    const H=matchMedia('(pointer:coarse)').matches ? HINT_TOUCH : HINT_MOUSE;
    const hint = ui.intent==='mark' ? $('place-hint').textContent : (NAMES[ui.intent as keyof typeof NAMES] || NAMES.map)+' · '+(H[ui.intent] || H.map);   // l'élément choisi en tête de l'indication (sélection contextuelle)
    if(bar) app.dataset.intent=ui.intent; else delete app.dataset.intent;
    qrIntent(bar && ui.intent==='qr'); waveIntent(bar && ui.intent==='wave'); friezeIntent(bar && ui.intent==='frieze'); loupeIntent(bar && ui.intent==='loupe'); drawIntent(!!bar && ui.intent==='draw');
    if(bar && ui.intent==='illus') frame();
    const np=bar && ui.intent==='mark' ? placeCount() : 1;   // sélecteur « Quel lieu placer ? » : seulement avec plusieurs lieux
    const s=(bar?'1':'0')+a.join()+ui.intent+hint+np+':'+ui.placeIdx;
    if(s===sig) return false; sig=s;
    // L'indication est un message bref (toast, #182) : l'élément choisi et le geste, quelques secondes à chaque changement de choix
    if(bar && hint && !$('toast').classList.contains('act')) toast(hint,false,undefined,3500);
    const hadPlace=!$('mark-bar').hidden;
    placeSeg(np);
    shown=!!bar;
    return was!==bar || hadPlace!==(np>1);
  }
  /** Sélecteur « Quel lieu placer ? » : un bouton par lieu, le lieu en cours de placement enfoncé */
  function placeSeg(n: number){
    const bar=$('mark-bar'), seg=$('mark-seg'); bar.hidden=n<2;
    if(n<2){ seg.textContent=''; return; }
    while(seg.children.length>n) seg.lastElementChild!.remove();   // boutons réutilisés d'un appel à l'autre : le focus reste sur le bouton touché
    for(let i=0;i<n;i++){
      const b=(seg.children[i] as HTMLButtonElement | undefined) ?? seg.appendChild(document.createElement('button')), cur=i===ui.placeIdx;
      const name=i ? (doc.places.markers2[i-1]?.label||'').trim() : (doc.places.markerLabel||'').trim();
      b.type='button'; b.dataset.i=String(i); b.setAttribute('role','radio'); b.setAttribute('aria-checked',String(cur)); b.tabIndex=cur ? 0 : -1;
      b.setAttribute('aria-label',`Lieu ${i+1}${name ? ' : '+name : ''}`); b.title=name || `Lieu ${i+1}`; b.textContent=String(i+1);
    }
  }
  /** Pour les tests et la console : ouvre la Modification sur un choix */
  function open(v: string){ if(!ui.framing) setFraming(true); if(v && v!==ui.intent) set(v); }
  function init(){
    const pseg=$('mark-seg');   // choix du lieu à placer : toucher = placer ce lieu ; flèches comme pour les autres choix
    pseg.addEventListener('click',e=>{ const b=(e.target as HTMLElement).closest('button'); if(b) setPlacing(true,+b.dataset.i!); });
    pseg.addEventListener('keydown',e=>{
      const n=pseg.children.length, i=ui.placeIdx, j={ArrowRight:i+1,ArrowDown:i+1,ArrowLeft:i-1,ArrowUp:i-1,Home:0,End:n-1}[e.key]; if(j==null) return;
      e.preventDefault(); setPlacing(true,(j+n)%n); (pseg.children[(j+n)%n] as HTMLElement | undefined)?.focus();
    });
    // les blocs de texte, l'illustration, le type d'affiche et la mise en page changent les choix possibles ou le contour
    for(const ev of ['hits:placed','qr:placed','wave:placed','layer:synced','state:synced','layout:changed'] as const) on(ev,()=>{ if(ui.framing){ sync(); if(ui.intent==='illus') frame(); } else hint(); });
    hint();
  }
  return {init, begin, end, placing, sync, set, pick, open, enterAt, hint, available, NAMES};
})();

export {editIntent};
