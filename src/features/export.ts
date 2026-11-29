/* City Map Studio — Export PNG et PDF, contexte d'exécution, diagnostic réseau, import de fichier.
 * Module ES (#102), importé par src/app/main.ts ; réuni en un seul script par le build (scripts/build.mjs). */
import {pdfFromJpeg, withDpi} from '../render/encode.js';
import {OFM_URL, REF_W} from '../content/config.js';
import {clamp, exportSpec} from '../core/geo/geo.js';
import {parseOsm} from '../map/engines.js';
import {composeForExport, panelScroll, renderMap} from '../view/preview.js';
import {type ExportOut, exportInWorker, workerAvailable} from '../view/export-worker.js';
import {variantsTrial} from '../view/variants-trial.js';
import {$, h, setSeg, setStatus, toast} from '../core/dom.js';
import {netMsg} from '../services/network.js';
import {slug} from '../core/text.js';
import {onUi, openAdvanced, setBusy, showBanner, showTab, syncZoomUI, updateEngineUI, updateMarkerTxt} from '../core/port.js';
import {update} from '../core/doc/store.js';
import {on} from '../core/events.js';
import {perf} from '../core/perf.js';
import {build} from '../core/build.js';
import {geocoder} from '../services/geocoder.js';
import {ready} from '../render/illustration-image.js';
import {pwa} from '../services/pwa.js';
import {mlCdn, mlLib, osmData, setOsmData} from '../map/map-state.js';
import {needConsent} from '../services/consent.js';
import {saveState} from '../storage/documents.js';
import {doc, setEngineValue, ui} from '../core/doc/state.js';
// Module export : tout ce fichier lui est privé, sauf les fonctions reprises en fin de fichier (utilisées par les autres fichiers).
const EXPORT = (() => {
/** Repli : composition et encodage sur le fil principal (navigateur sans Worker module ni OffscreenCanvas, ou Worker en échec) */
async function exportOnPage(spec: ReturnType<typeof exportSpec>,pdf: boolean,say: (t: string)=>void): Promise<ExportOut>{
  const t0=performance.now(), {W:EW,H:EH,dpi}=spec;
  const {blob:blob0,warn,fontWarn}=await composeForExport(EW,EH,pdf,say);
  const blob=pdf ? pdfFromJpeg(new Uint8Array(await blob0.arrayBuffer()),EW,EH,spec.mm,doc.texts.title||'Affiche') : await withDpi(blob0,dpi);
  return {blob,preview:pdf?blob0:null,warn,fontWarn,ms:Math.round(performance.now()-t0)};
}
let lastUrl: string | null=null, lastImgUrl: string | null=null;
async function exportPoster(){
  const illus=doc.kind==='illustration';   // affiche illustrée : aucune carte, donc ni accord réseau ni données
  if(doc.kind!=='map' && !ready()){ toast('Importez d\'abord votre illustration (onglet Illustration, étape 2).',true); return; }
  if(!illus && ui.engine==='maplibre' && !needConsent(()=>exportPoster())) return;
  if(!illus && ui.engine!=='maplibre' && !osmData){ toast('Importez d\'abord un fichier de données.',true); return; }
  if(!illus && ui.engine==='maplibre' && ui.glLost){ toast('Carte GPU momentanément indisponible (mémoire graphique) : réessayez dans un instant.',true); return; }
  const t0=performance.now();   // mesure de l'export (perf) : jusqu'au fichier prêt
  setBusy(true,'Chargement des polices…'); let show=false;
  try{
    const spec=exportSpec(), {W:EW,H:EH,dpi}=spec, pdf=doc.output.fileType==='pdf';
    const say=(t: string)=>{ $('busyTxt').textContent=t; };
    let out: ExportOut | null=null;
    if(workerAvailable()){   // composition et encodage hors du fil principal (Worker d'export, #119)
      try{ out=await exportInWorker(say); }
      catch(e){ console.warn('Export en Worker indisponible, repli sur le fil principal :',e); }
    }
    if(!out) out=await exportOnPage(spec,pdf,say);
    const {blob,preview:blob0,warn,fontWarn}=out;
    perf.since('export-'+spec.key, t0, `${pdf?'PDF':'PNG'} ${EW} × ${EH} px`);
    const name=`affiche-${illus?'illustration':'carte'}-${slug(doc.texts.title)}${spec.key==='a4'?'':'-'+spec.key}-${dpi}dpi.${pdf?'pdf':'png'}`;
    if(lastUrl) URL.revokeObjectURL(lastUrl);
    if(lastImgUrl){ URL.revokeObjectURL(lastImgUrl); lastImgUrl=null; }
    lastUrl=URL.createObjectURL(blob);
    if(pdf && blob0) lastImgUrl=URL.createObjectURL(blob0);   // aperçu : l'image du PDF
    $<HTMLImageElement>('resImg').src=lastImgUrl||lastUrl; $<HTMLAnchorElement>('resDl').href=lastUrl; $<HTMLAnchorElement>('resDl').download=name;
    const cm=(v: number)=>(v/10).toLocaleString('fr-FR');
    $('resInfo').textContent=`${name} · ${/^a\d/.test(spec.key)?`${spec.name} `:''}(${cm(spec.mm[0])} × ${cm(spec.mm[1])} cm) · ${EW} × ${EH} px · ${dpi} DPI · ${(blob.size/1048576).toFixed(1)} Mo`+(warn?' · ⚠ certaines tuiles ont pu manquer (délai dépassé)':'')+(fontWarn?' · ⚠ police non chargée : une police de secours a été utilisée':'');
    // Partage : le fichier n'est créé qu'au moment du partage (pas de copie gardée en mémoire avec la fenêtre)
    const asFile=()=>new File([blob],name,{type:blob.type});
    const canShare=!!(navigator.canShare && navigator.canShare({files:[asFile()]}));
    $('resShare').hidden=!canShare;
    $('resShare').onclick=()=>navigator.share({files:[asFile()],title:name}).catch(()=>{});
    show=true;
    try{ const a=document.createElement('a'); a.href=lastUrl; a.download=name; document.body.appendChild(a); a.click(); a.remove(); }catch(e){}
  }catch(e){
    console.error(e); toast('Échec de l\'export : '+((e as Error).message||e),true);
  }finally{ setBusy(false); }
  // Résultat dans l'onglet Export : aperçu, informations, téléchargement, partage
  if(show){ showTab('export'); $('result').hidden=false; panelScroll.to($('result'),'nearest'); $('resDl').focus({preventScroll:true}); }
}

// ---------- Contexte d'exécution ----------
const ENV = (()=>{
  let framed=false; try{ framed = window.self!==window.top; }catch(e){ framed=true; }
  const proto=location.protocol;
  return {framed, proto, http:/^https?:$/.test(proto), blocked:false};
})();
function showEnvWarning(){
  const w=$('envWarn'); let msg=null;   // [titre en gras, explication]
  if(ENV.framed) msg=['Page ouverte dans un aperçu intégré.','Ces aperçus (messageries, assistants, visionneuses) bloquent le réseau et les téléchargements : les cartes ne peuvent pas se charger. Ouvrez le fichier directement dans Chrome, ou utilisez le moteur « Fichier ».'];
  else if(!ENV.http && ENV.proto!=='file:') msg=['Page ouverte depuis une visionneuse ('+ENV.proto.replace(':','')+').','Si les cartes ne se chargent pas, ouvrez le fichier dans Chrome ou utilisez le moteur « Fichier ».'];
  if(navigator.onLine===false) msg=['Appareil hors ligne.','Utilisez le moteur « Fichier » avec des données déjà téléchargées.'];
  w.hidden=!msg; w.replaceChildren(...(msg ? [h('b',{},msg[0]),' '+msg[1]] : []));
}

// ---------- Diagnostic réseau ----------
/** Résultat d'une sonde du diagnostic */
interface Probe { ok: boolean; status?: number; info?: string; ms?: number }
async function probe(fn: (s: AbortSignal)=>Promise<Probe>,ms=10000): Promise<Probe> {
  const ctl=new AbortController(), t=setTimeout(()=>ctl.abort(),ms), t0=performance.now();
  try{ const r=await fn(ctl.signal); clearTimeout(t); return {ok:r.ok, status:r.status, info:r.info||('HTTP '+r.status), ms:Math.round(performance.now()-t0)}; }
  catch(e){ clearTimeout(t); return {ok:false, info:(e as Error).name==='AbortError'?'délai dépassé':netMsg(e)}; }
}
async function runDiagnostics(){
  if(!needConsent(()=>runDiagnostics())) return;
  openAdvanced(true);
  const box=$('diag'); box.textContent=''; $('bDiag').disabled=true;
  const line=(label: string)=>{ const d=h('div',{},h('span',{className:'wt'},'…'),h('span',{},label),h('small')); box.appendChild(d); return d; };
  const set=(d: HTMLElement,r: Probe)=>{ d.children[0].className=r.ok?'ok':'ko'; d.children[0].textContent=r.ok?'✓':'✗'; d.children[2].textContent=r.info+(r.ms?` · ${r.ms} ms`:''); };
  const env=line('Contexte'); set(env,{ok:!ENV.framed&&navigator.onLine!==false, info:(ENV.framed?'aperçu intégré (sandbox) · ':'')+ENV.proto+(navigator.onLine===false?' · hors ligne':'')});
  // Version : celle de la page, et celle du cache hors ligne si elle diffère (mise à jour pas encore appliquée)
  const ver=line('Version'), B=build, swv=await pwa.version();
  set(ver,{ok:!swv || swv===B.version, info:B.label(B.version)+(swv && swv!==B.version ? ' · copie hors ligne : '+B.label(swv)+' → « Mettre à jour » ou rechargez la page' : swv ? ' · copie hors ligne à jour' : ' · sans copie hors ligne')});
  const lib=line('Librairie MapLibre'); set(lib,{ok:mlLib==='ok', info: mlLib==='ok'?('chargée'+(mlCdn?' via '+mlCdn:'')):mlLib==='loading'?'chargement en cours':'aucun CDN joignable'});
  const tests: [string, (s: AbortSignal)=>Promise<Probe>, number?][]=[
    ['Tuiles OpenFreeMap', s=>fetch(OFM_URL,{signal:s}).then(async r=>({ok:r.ok&&!!(await r.json()).tiles,status:r.status}))],
    // État du service : ne consomme pas de recherche. Si la réponse n'est pas lisible par la page (en-tête CORS absent de
    // /status, filtre de contenu…), un second appel sans lecture (no-cors) distingue un serveur joignable d'un réseau bloqué.
    ['Géocodage Nominatim', async s=>{
      try{ const r=await fetch(geocoder.statusUrl(),{signal:s}); return {ok:r.ok,status:r.status}; }
      catch(e){
        if(s.aborted) throw e;
        const o=await fetch(geocoder.statusUrl(),{signal:s,mode:'no-cors',cache:'no-store'});   // échoue aussi si le serveur est injoignable
        return {ok:true,info:o.type==='opaque' ? 'serveur joignable (état non lisible par la page)' : 'HTTP '+o.status};
      }
    }]
  ];
  const results=await Promise.all(tests.map(async([label,fn,ms])=>{ const d=line(label); const r=await probe(fn,ms); set(d,r); return r; }));
  const anyOk=results.some(r=>r.ok);
  ENV.blocked=!anyOk;
  const c=document.createElement('div'); c.className='note';
  c.textContent = !anyOk ? '→ Aucun service n\'est joignable depuis cette page. Ouvrez le fichier dans Chrome (pas dans un aperçu), vérifiez la connexion, ou utilisez le moteur « Fichier ».'
    : results[0].ok && mlLib==='ok' ? '→ Le moteur Vectoriel GPU devrait fonctionner.'
    : '→ Utilisez le moteur « Fichier ».';
  box.appendChild(c);
  $('bDiag').disabled=false;
}

// ---------- Moteur 3 : import de fichier (hors ligne) ----------
function osmXmlToElements(txt: string){
  const doc=new DOMParser().parseFromString(txt,'application/xml');
  if(doc.querySelector('parsererror')) throw new Error('XML illisible');
  const tags=(n: Element)=>{ const o: Record<string, string | null>={}; n.querySelectorAll<HTMLElement>(':scope > tag').forEach(t=>o[t.getAttribute('k')!]=t.getAttribute('v')); return o; };
  const els: OsmEl[]=[];
  doc.querySelectorAll<HTMLElement>('osm > node').forEach(n=>els.push({type:'node',id:+n.getAttribute('id')!,lat:+n.getAttribute('lat')!,lon:+n.getAttribute('lon')!}));
  doc.querySelectorAll<HTMLElement>('osm > way').forEach(w=>els.push({type:'way',id:+w.getAttribute('id')!,tags:tags(w),nodes:[...w.querySelectorAll<HTMLElement>(':scope > nd')].map(n=>+n.getAttribute('ref')!)}));
  doc.querySelectorAll<HTMLElement>('osm > relation').forEach(r=>els.push({type:'relation',id:+r.getAttribute('id')!,tags:tags(r),
    members:[...r.querySelectorAll<HTMLElement>(':scope > member')].map(m=>({type:m.getAttribute('type'),ref:+m.getAttribute('ref')!,role:m.getAttribute('role')||''}))}));
  return els;
}
/** Élément OpenStreetMap (nœud, chemin, relation) : données externes, lues par parseOsm */
type OsmEl = Record<string, any>;
function geojsonToElements(gj: any){
  const els: OsmEl[]=[]; let id=1;
  const ring=(c: number[][])=>c.map(([lon,lat])=>({lat,lon}));
  const feats = gj.type==='FeatureCollection' ? gj.features : gj.type==='Feature' ? [gj] : [];
  for(const f of feats){
    const g=f.geometry; if(!g) continue;
    const p=f.properties||{}; const tags=(p.tags&&typeof p.tags==='object')?p.tags:p;
    if(g.type==='LineString') els.push({type:'way',id:id++,tags,geometry:ring(g.coordinates)});
    else if(g.type==='MultiLineString') g.coordinates.forEach((c: number[][])=>els.push({type:'way',id:id++,tags,geometry:ring(c)}));
    else if(g.type==='Polygon'||g.type==='MultiPolygon'){
      const polys=g.type==='Polygon'?[g.coordinates]:g.coordinates;
      if(polys.length===1 && polys[0].length===1) els.push({type:'way',id:id++,tags,geometry:ring(polys[0][0])});
      else els.push({type:'relation',id:id++,tags,members:polys.flatMap((pl: number[][][])=>pl.map((r,i)=>({type:'way',role:i?'inner':'outer',geometry:ring(r)})))});
    }
  }
  return els;
}
function importText(txt: string,name=''){
  let els; const t=txt.trimStart();
  if(t.startsWith('<')) els=osmXmlToElements(t);
  else { const j=JSON.parse(t); els = Array.isArray(j.elements) ? j.elements : (j.type ? geojsonToElements(j) : null); }
  if(!els) throw new Error('format non reconnu');
  const d=parseOsm({elements:els});
  if(!d.count || !d.extent) throw new Error('aucun objet cartographique exploitable');
  d.source='file'; d.bounds=d.extent; d.layers=JSON.stringify(doc.style.layers);
  setOsmData(d);
  // recadrage si la vue courante ne recoupe pas les données
  const e=d.extent, inside=(doc.places.center.lat>e.s&&doc.places.center.lat<e.n&&doc.places.center.lon>e.w&&doc.places.center.lon<e.e);
  if(!inside){
    const sx=REF_W*360/Math.max(1e-6,e.e-e.w), z=Math.log2(sx/512);
    const lat=(e.s+e.n)/2, lon=(e.w+e.e)/2; update(_s=>(_s.places.center={lat,lon})); update(_s=>(_s.places.zoom=clamp(z,10,18))); syncZoomUI();
    const mk=doc.places.marker; if(!(mk.lat>e.s&&mk.lat<e.n&&mk.lon>e.w&&mk.lon<e.e)){ update(_s=>(_s.places.marker={lat,lon})); updateMarkerTxt(); }
  }
  if(ui.engine!=='file'){ setEngineValue('file'); setSeg('engineSeg','file'); updateEngineUI(); }
  showBanner(false); renderMap(true); saveState();
  setStatus(`Fichier ${name} importé · ${d.count.toLocaleString('fr-FR')} objets`);
  return d.count;
}
async function importFile(f: File){
  try{ setStatus('Lecture du fichier…','busy'); const n=importText(await f.text(),f.name); toast(`${n.toLocaleString('fr-FR')} objets importés`); }
  catch(e){ setStatus('Import impossible : '+(e as Error).message,'err'); toast('Import impossible : '+(e as Error).message,true); }
}

return {exportPoster, exportOnPage, ENV, showEnvWarning, runDiagnostics, importText, importFile};
})();
const {exportPoster, exportOnPage, ENV, showEnvWarning, runDiagnostics, importText, importFile} = EXPORT;

// ---------- Mesures de performance : affichage et copie (#101) ----------
const perfPanel = (() => {
  const P = perf, fmt = (ms: number) => ms >= 1000 ? `${(ms / 1000).toLocaleString('fr-FR', {maximumFractionDigits: 1})} s` : `${ms} ms`;
  const budget = (k: string) => k === 'geste' ? `≤ ${P.BUDGET[k]} ms entre deux images` : k in P.BUDGET ? `budget ${fmt(P.BUDGET[k])}` : 'sans budget';
  const ORDER = Object.keys(P.LABEL);
  const rows = () => P.latest().sort((a, b) => ORDER.indexOf(a.k) - ORDER.indexOf(b.k));
  const render = () => {
    const box = $('perfOut'), r = rows();
    box.replaceChildren(...(r.length ? r.map(m => h('div', {},
      h('span', {className: P.ok(m) ? 'ok' : 'ko'}, P.ok(m) ? '✓' : '✗'),
      h('span', {}, `${P.LABEL[m.k] || m.k} : ${fmt(m.ms)}`),
      h('small', {}, [budget(m.k), m.info].filter(Boolean).join(' · ')))) :
      [h('div', {}, h('small', {}, 'Aucune mesure pour l\'instant : ouvrez la page, changez un réglage, déplacez la carte, exportez.'))]));
  };
  /** Texte copié : appareil, version, puis une ligne par mesure */
  const text = () => [
    `City Map Studio ${build.label(build.version)} · ${new Date().toLocaleString('fr-FR')}`,
    `Appareil : ${navigator.userAgent}`,
    `Écran : ${screen.width} × ${screen.height}, densité ${devicePixelRatio}`,
    ...rows().map(m => `${P.ok(m) ? '✓' : '✗'} ${P.LABEL[m.k] || m.k} : ${fmt(m.ms)} (${budget(m.k)}${m.info ? ' · ' + m.info : ''})`)
  ].join('\n');
  const init = () => {
    render(); on('perf:mesure', render);
    $<HTMLButtonElement>('bPerfVariants').onclick = async e => {
      const b = e.currentTarget as HTMLButtonElement; b.disabled = true;
      try{ for(const mode of ['theme', 'font'] as const) await variantsTrial(9, 300, mode); toast('Essai des Variantes mesuré.'); }
      catch(err){ toast('Essai des Variantes impossible : ' + ((err as Error)?.message || err), true); }
      finally{ b.disabled = false; }
    };
    $('bPerfCopy').onclick = () => (navigator.clipboard ? navigator.clipboard.writeText(text()) : Promise.reject())
      .then(() => toast('Mesures copiées.'), () => toast('Copie impossible sur cet appareil.', true));
  };
  return {init, text};
})();

// Demandes du port (src/core/port.ts) réalisées ici
onUi('runDiagnostics', runDiagnostics);



export {ENV, exportOnPage, exportPoster, importFile, importText, perfPanel, runDiagnostics, showEnvWarning};