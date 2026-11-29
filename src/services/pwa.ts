/* City Map Studio — Application installable et utilisable hors ligne : manifeste et service worker (sw.js).
 * Module ES, importé par src/app/main.ts (démarrage) et src/features/export.ts (diagnostic). */
import {$, h} from '../core/dom.js';
import {ui} from '../core/doc/state.js';
import {TEST_HOOKS} from '../core/cms.js';
import {applySheet} from '../core/port.js';
import {build} from '../core/build.js';
/** Application installable et utilisable hors ligne : manifeste et service worker (sw.js), seulement en http(s).
 *  En file://, le navigateur refuse les deux (simple bruit dans la console) : rien n'est déclaré.
 *  Désactivé pendant les tests (?test), sauf demande explicite (?test&sw) : le cache fausserait le réseau simulé.
 *  Mises à jour (issue #65) : un nouveau worker attend ; un bandeau propose « Mettre à jour », jamais de rechargement
 *  sans accord (export ou import en cours). Vérification au démarrage et au retour au premier plan, au plus une fois par heure. */
const pwa = (() => {
  const HOUR=3600e3;
  let reg: ServiceWorkerRegistration | null=null, last=0, wanted=false, refreshing=false, checks=0;
  const sw=()=>('serviceWorker' in navigator) ? navigator.serviceWorker : null;
  function showUpdate(on: boolean){
    $('updBanner').classList.toggle('show',!!on);
    if(ui.sheet==='peek') applySheet();
  }
  /** Version servie par le worker actif (copie hors ligne) ; null sans worker, hors ligne sans réponse, ou en file:// */
  function version(): Promise<string | null> {
    const c=sw() && sw()!.controller;
    if(!c) return Promise.resolve(null);
    return new Promise<string | null>(res=>{
      const ch=new MessageChannel(), t=setTimeout(()=>res(null),1500);
      ch.port1.onmessage=e=>{ clearTimeout(t); res(typeof e.data==='string'?e.data:null); };
      c.postMessage({type:'GET_VERSION'},[ch.port2]);
    });
  }
  /** Version de la page (build), toujours connue ; celle du cache hors ligne n'est ajoutée que si elle diffère
   *  (mise à jour en attente ou pas encore appliquée : utile au diagnostic). data-version : identifiants bruts. */
  let swV: string | null=null;
  function versionText(){
    const B=build, el=$('appVersion');
    el.dataset.version=B.version; if(swV) el.dataset.sw=swV; else delete el.dataset.sw;
    return 'Version : '+B.label(B.version)+(swV && swV!==B.version ? ' · copie hors ligne : '+B.label(swV) : '');
  }
  function showVersion(){ $('appVersion').textContent=versionText(); version().then(v=>{ swV=v; $('appVersion').textContent=versionText(); }); }
  /** Un worker installé alors qu'un autre contrôle déjà la page : une mise à jour (pas la première installation) */
  function watch(w: ServiceWorker | null){
    if(!w) return;
    const done=()=>{ if(w.state==='installed' && sw()!.controller) showUpdate(true); };
    done(); w.addEventListener('statechange',done);
  }
  function apply(){
    const w=reg && reg.waiting;
    wanted=true; showUpdate(false);
    if(w) w.postMessage({type:'SKIP_WAITING'}); else location.reload();   // déjà activé ailleurs (autre onglet) : simple rechargement
  }
  /** reg.update() au plus une fois par heure (now : horloge injectable par les tests) */
  function check(now=Date.now(),force=false){
    if(!reg || (!force && now-last<HOUR)) return false;
    last=now; checks++; reg.update().catch(()=>{});   // hors ligne : échec silencieux, nouvel essai au prochain retour
    return true;
  }
  function install(){
    showVersion();
    if(!/^https?:$/.test(location.protocol)) return;
    const l=h('link',{rel:'manifest',href:'manifest.webmanifest'}); document.head.appendChild(l);
    const on=!TEST_HOOKS || /[?&]sw(?:[=&]|$)/.test(location.search);
    if(!on || !sw()) return;
    $('bUpdate').onclick=apply; $('bUpdLater').onclick=()=>showUpdate(false);
    const hadController=!!sw()!.controller;
    sw()!.addEventListener('controllerchange',()=>{
      showVersion();
      if(wanted){ if(!refreshing){ refreshing=true; location.reload(); } }   // une seule fois
      else if(hadController) showUpdate(true);   // activé depuis un autre onglet : cette page garde l'ancien JS
    });
    sw()!.register('sw.js',{updateViaCache:'none'}).then(r=>{
      reg=r; watch(r.waiting); watch(r.installing);
      r.addEventListener('updatefound',()=>watch(r.installing));
      check(Date.now(),true);
      document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='visible') check(); });
    }).catch((e: Error)=>console.warn('service worker',e.message));
  }
  return {install,check,version,get swVersion(){ return swV; },get checks(){ return checks; },get reg(){ return reg; }};
})();

export {pwa};
