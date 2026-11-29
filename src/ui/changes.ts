/* City Map Studio — Réglages modifiés : pastilles, comptes et relecture (#118, issu de features.ts). */
import {$, h, toast} from '../core/dom.js';
import {DUOS, FORMATS, MARKERS, TEXTURES, THEMES} from '../content/config.js';
import {DEFAULT_DOC} from '../core/doc/schema.js';
import {applySnap, hist, recordHistory, trimHistory} from '../core/doc/history.js';
import {app, applySheet, isSheet, setFraming, setSheet, sheetHeights, stageMode, TWO_COL} from './sheet.js';
import {keysOf} from '../core/cms.js';
import {setPlacing} from './shell.js';
import {compareBefore} from '../features/compare.js';
import {showTab} from './panel.js';
import {snapshotDoc} from '../core/doc/store.js';
import {on} from '../core/events.js';
import {panelScroll} from '../view/preview.js';
import {editIntent} from './edit-intent.js';
import {cleanView} from './clean-view.js';
import {posOf} from '../render/illustration-text.js';
import {doc, ui} from '../core/doc/state.js';
import {PosterDoc} from '../core/doc/schema.js';
import {cancelSave} from '../storage/documents.js';
// ---------- Réglages modifiés : pastilles, comptes et relecture (évolutions 5 et 7) ----------
// Une seule table de parties : chacune dit quels réglages s'écartent des valeurs par défaut (DEFAULT_STATE ; pour les
// couleurs, la palette du thème choisi) et sait les rétablir. Le lieu, le cadrage, les textes saisis, le type d'affiche, le
// gabarit et le thème sont des choix, jamais comptés comme des écarts. Seules comptent les parties qui agissent dans le
// type d'affiche courant (onglet visible, condition `on`). Affichage : pastille sur l'onglet (avec description pour les
// lecteurs d'écran), compte dans le titre des sections repliables (sec), liste de l'onglet Export avec « Voir » et
// « Réinitialiser ». Une réinitialisation partielle passe par l'historique : « Annuler » revient en arrière.
const changesPanel = (() => {
  const D=DEFAULT_DOC, J=JSON.stringify, same=(a: unknown,b: unknown)=>J(a)===J(b);
  /** Nom court d'un réglage : texte de son étiquette, sans la précision entre parenthèses */
  const lab=(k: string)=>{ const el=document.querySelector<HTMLElement>(`[data-k="${k}"]`), l=el && el.closest('label');
    return l ? [...l.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join('').replace(/\s*\(.*$/,'').trim() || k : k; };
  const nm=(list: readonly (readonly unknown[])[],k: string)=>(list.find(x=>x[0]===k)||[,k])[1];
  const pct=(v: number)=>Math.round(v)+' %', signed=(v: number)=>(v>0?'+':'')+v;
  const LINES: Record<string, string>={title:'titre',subtitle:'sous-titre',coords:'coordonnées',dedication:'dédicace',names:'noms',date:'date'};
  const TABS: Record<string, string>={lieu:'Lieu',repere:'Repère',illus:'Illustration',textes:'Textes',style:'Style',export:'Export'};
  const tpos=(s: PosterDoc)=>posOf(s);
  const duoOf=(s: PosterDoc)=>DUOS.find(([,,ft,fx])=>fx===s.style.typography.font && (s.style.typography.fontTitle||s.style.typography.font)===ft);   // duo de polices choisi, s'il y en a un   // l'illustration (src/ui/illustration.ts) : chargé après ce fichier, lu à l'usage
  const dpos=(s: PosterDoc): Record<string, any>=>s.kind==='map' ? D.style.typography.illusText.map : s.kind==='map-illustration' ? D.style.typography.illusText.mix : D.style.typography.illusText;
  const onMap=(s: PosterDoc)=>s.kind!=='illustration';
  /** Copie des valeurs par défaut (objets de l'état, indexés par nom de champ) */
  const copy=(o: Record<string, any>,keys: string[],src: Record<string, any>)=>{ for(const k of keys) o[k]=structuredClone(src[k]); };
  const fmtWhen=(w: string)=>{ const m=/^(\d{4})-(\d\d)-(\d\d)T(\d\d:\d\d)$/.exec(w); return m ? `${m[3]}/${m[2]}/${m[1]} ${m[4]}` : w; };
  const FX=keysOf(D.style.effects).filter(k=>k!=='foil');   // la dorure est réglée avec le papier
  /** Parties : id, onglet, ancre (id), nom, sections repliables (sec), condition (on), écarts (items), réinitialisation (reset) */
  type Item = string | false | null | undefined | 0 | '';
  interface Group { id: string; tab: string; at: string; name: string; step?: string; sec?: string[]; on?: (s: PosterDoc)=>boolean;
    items: (s: PosterDoc)=>Item[]; reset: (o: PosterDoc)=>void }
  const GROUPS: Group[]=[
    {id:'marker', tab:'repere', at:'hMarker', name:'Repère', items:s=>[
      s.style.markerStyle!==D.style.markerStyle && `« ${nm(MARKERS,s.style.markerStyle)} »`, s.style.markerFill!==D.style.markerFill && 'contour seul',
      s.style.markerSize!==D.style.markerSize && 'taille '+pct(s.style.markerSize), s.style.markerOpacity!==D.style.markerOpacity && 'opacité '+pct(s.style.markerOpacity*100),
      !!s.places.markerLabel && 'nom du lieu'],
      reset:o=>{ copy(o.style,['markerStyle','markerFill','markerSize','markerOpacity'],D.style); copy(o.places,['markerLabel'],D.places); }},
    {id:'places', tab:'repere', at:'hPlaces', name:'Plusieurs lieux', on:s=>s.style.layout!=='diptych', items:s=>[
      s.places.markers2.length>0 && (s.places.markers2.length+1)+' lieux', s.places.numbered && 'numérotés', s.places.linkMarkers && 'reliés'],
      reset:o=>copy(o.places,['markers2','numbered','linkMarkers'],D.places)},
    {id:'route', tab:'repere', at:'hRoute', name:'Itinéraire', items:s=>[
      !!s.places.route && ('GPX actif'+(s.places.route.name?` « ${s.places.route.name} »`:'')+(s.places.route.show===false?' (masqué)':'')),
      !same(s.style.routeStyle,D.style.routeStyle) && 'style du tracé'],
      reset:o=>{ copy(o.places,['route'],D.places); copy(o.style,['routeStyle'],D.style); }},
    {id:'illusCrop', tab:'illus', at:'hIllusCrop', step:'image', name:'Cadrage de l\'image', items:s=>[
      s.illustration.fit!==D.illustration.fit && 'image entière', s.illustration.zoom!==D.illustration.zoom && 'zoom '+pct(s.illustration.zoom),
      !!(s.illustration.ox||s.illustration.oy) && 'image déplacée'],
      reset:o=>copy(o.illustration,['fit','zoom','ox','oy'],D.illustration)},
    {id:'illusFx', tab:'illus', at:'hIllusFx', step:'image', name:'Retouches de l\'image', items:s=>[
      !!s.illustration.bright && 'luminosité '+signed(s.illustration.bright), !!s.illustration.contrast && 'contraste '+signed(s.illustration.contrast),
      !!s.illustration.satur && 'saturation '+signed(s.illustration.satur),
      s.illustration.vintage!==D.illustration.vintage && 'filtre vintage '+(s.illustration.vintage==='light'?'léger':'marqué'),
      s.illustration.grain && lab('illustration.grain'), s.illustration.flat && lab('illustration.flat'), s.illustration.upscale && lab('illustration.upscale')],
      reset:o=>copy(o.illustration,['bright','contrast','satur','vintage','grain','flat','upscale'],D.illustration)},
    // Onglet Textes (#88) : duos, Vintage et couleur des lettres en vue ; polices détaillées, ombre, tailles par ligne… dans Plus de réglages
    {id:'typo', tab:'textes', at:'hTypo', name:'Typographie', items:s=>{ const d=duoOf(s); return [
      d && d[0]!==duoOf(D)?.[0] && `duo « ${d[1]} »`, s.style.typography.illusText.style!==D.style.typography.illusText.style && (s.style.typography.illusText.style==='vintage' ? 'titre Vintage' : 'police du titre fixée'),
      s.style.typography.illusText.color!==D.style.typography.illusText.color && 'couleur des lettres']; },
      reset:o=>{ copy(o.style.typography,['font','fontTitle'],D.style.typography); copy(o.style.typography.illusText,['style','color'],D.style.typography.illusText); }},
    {id:'fonts', tab:'textes', at:'hFonts', sec:['textMore'], name:'Polices', items:s=>duoOf(s) ? [] : [
      s.style.typography.fontTitle!==D.style.typography.fontTitle && 'police du titre', s.style.typography.font!==D.style.typography.font && 'police du texte'],
      reset:o=>copy(o.style.typography,['font','fontTitle'],D.style.typography)},
    {id:'textFx', tab:'textes', at:'hTextFx', sec:['textMore'], name:'Ombre et contour', items:s=>[
      s.style.typography.illusText.shadow!==D.style.typography.illusText.shadow && 'ombre', s.style.typography.illusText.outline!==D.style.typography.illusText.outline && 'contour', s.style.typography.illusText.off!==D.style.typography.illusText.off && 'décalage de l\'ombre'],
      reset:o=>copy(o.style.typography.illusText,['shadow','outline','off'],D.style.typography.illusText)},
    {id:'textPos', tab:'textes', at:'hTextPos', name:'Positions des textes', items:s=>{ const p=tpos(s), d=dpos(s); return [
      (p.free || p.pos!==d.pos) && (p.free ? 'titre placé à la main' : 'titre déplacé'),
      (p.ffree || p.fpos!==d.fpos) && (p.ffree ? 'lignes du bas placées à la main' : 'lignes du bas déplacées'),
      !!p.zone && !same(p.zone,d.zone) && 'textes posés sur la carte ou sur toute l\'affiche',   // Carte + illustration (#86)
      !same(p.deco,d.deco) && 'présentation des textes', (p.ftpl||'classic')!==d.ftpl && 'mise en forme des lignes du bas'];  },
      reset:o=>{ const p=tpos(o), d=dpos(o); copy(p,['pos','free','fpos','ffree','deco','ftpl',...(p.zone?['zone']:[])],d); }},
    {id:'textMore', tab:'textes', at:'hPlate', sec:['textMore'], name:'Plaques (fond et trait) et ordre des lignes', items:s=>[
      !same(s.style.typography.illusText.plate,D.style.typography.illusText.plate) && 'plaques (fond, opacité, trait ou éloignement)', !!s.style.typography.lineOrder && 'ordre des lignes'],
      reset:o=>{ o.style.typography.illusText.plate=structuredClone(D.style.typography.illusText.plate); o.style.typography.lineOrder=null; }},
    {id:'textSize', tab:'textes', at:'hTextSize', name:'Taille de tous les textes', items:s=>[s.style.typography.textScaleAll!==D.style.typography.textScaleAll && 'tous les textes à '+pct(s.style.typography.textScaleAll)],
      reset:o=>copy(o.style.typography,['textScaleAll'],D.style.typography)},
    {id:'lineSizes', tab:'textes', at:'hLineSizes', sec:['textMore'], name:'Taille de chaque ligne', items:s=>{
      const n=keysOf(D.style.typography.textScale).filter(k=>s.style.typography.textScale[k]!==D.style.typography.textScale[k]).length;
      return [n>0 && (n>1 ? n+' lignes redimensionnées' : '1 ligne redimensionnée')]; },
      reset:o=>copy(o.style.typography,['textScale'],D.style.typography)},
    {id:'lines', tab:'textes', at:'hLines', name:'Lignes', items:s=>{ const off=keysOf(D.style.typography.show).filter(k=>s.style.typography.show[k]!==D.style.typography.show[k]); return [
      off.length>0 && (off.length>1?'masquées : ':'masquée : ')+off.map(k=>LINES[k]||k).join(', '), !!s.texts.coordsManual && 'coordonnées saisies à la main']; },
      reset:o=>{ copy(o.style.typography,['show'],D.style.typography); copy(o.texts,['coordsManual'],D.texts); }},
    {id:'lineOpts', tab:'textes', at:'hLineOpts', sec:['textMore'], name:'Dédicace et coordonnées', items:s=>[
      s.style.typography.dedWrap!==D.style.typography.dedWrap && 'coupure de la dédicace imposée', s.style.typography.coordFormat!==D.style.typography.coordFormat && 'coordonnées en degrés, minutes, secondes'],
      reset:o=>copy(o.style.typography,['coordFormat','dedWrap'],D.style.typography)},
    {id:'paper', tab:'style', at:'hPaper', name:'Papier et dorure', items:s=>[
      s.style.texture!==D.style.texture && `papier « ${nm(TEXTURES,s.style.texture)} »`, s.style.folds && lab('style.folds'),
      s.kind!=='map' && s.illustration.paper && lab('illustration.paper'), s.style.effects.foil && lab('style.effects.foil')],
      reset:o=>{ copy(o.style,['texture','folds'],D.style); o.illustration.paper=D.illustration.paper; o.style.effects.foil=D.style.effects.foil; }},
    {id:'colors', tab:'style', at:'colorsBox', sec:['styleMore','colorsBox'], on:onMap, name:'Couleurs', items:s=>{
      const t=THEMES[s.style.theme], n=t ? keysOf(s.style.colors).filter(k=>s.style.colors[k]!==(t.c as unknown as Record<string,string>)[k as string]).length : 0;
      return [n>0 && (n>1 ? n+' teintes personnalisées' : '1 teinte personnalisée')+(t?` (thème « ${t.name} »)`:'')]; },
      reset:o=>{ const t=THEMES[o.style.theme]; if(t) o.style.colors={...t.c}; }},
    {id:'fx', tab:'style', at:'hFx', sec:['styleMore'], on:onMap, name:'Effets de tracé', items:s=>[
      ...FX.map(k=>s.style.effects[k] && lab('style.effects.'+k)), (s.style.effects.halo||s.style.effects.quarter) && s.style.focusRadius!==D.style.focusRadius && 'rayon '+pct(s.style.focusRadius)],
      reset:o=>{ for(const k of FX) o.style.effects[k]=D.style.effects[k]; o.style.focusRadius=D.style.focusRadius; }},
    {id:'orn', tab:'style', at:'hOrn', sec:['styleMore'], on:onMap, name:'Ornements', items:s=>keysOf(D.style.ornaments).map(k=>s.style.ornaments[k]!==D.style.ornaments[k] && lab('style.ornaments.'+k)),
      reset:o=>copy(o.style,['ornaments'],D.style)},
    {id:'sky', tab:'style', at:'hSky', sec:['styleMore'], on:s=>onMap(s) && s.style.layout==='sky', name:'Ciel du jour J', items:s=>[
      !!s.places.sky.when && 'ciel du '+fmtWhen(s.places.sky.when), s.places.sky.tz!=='auto' && 'fuseau choisi',
      (['lines','grid','moon','planets','milky'] as const).some(k=>s.style.sky[k]!==D.style.sky[k]) && 'options du ciel'],
      reset:o=>{ copy(o.style,['sky'],D.style); copy(o.places,['sky'],D.places); }},
    {id:'trace', tab:'style', at:'hTrace', sec:['styleMore'], on:onMap, name:'Tracé, calques et mise en page', items:s=>[
      s.style.stroke!==D.style.stroke && 'trait '+pct(s.style.stroke*100), s.style.waterScale!==D.style.waterScale && 'eau '+pct(s.style.waterScale*100),
      ...keysOf(D.style.layers).map(k=>s.style.layers[k]!==D.style.layers[k] && `sans « ${lab('style.layers.'+k)} »`),
      s.style.margin!==D.style.margin && 'marge '+String(s.style.margin).replace('.',',')+' %', s.style.ring!==D.style.ring && 'sans contour de la forme',
      s.style.attribution!==D.style.attribution && 'mention des sources abrégée'],
      reset:o=>copy(o.style,['stroke','waterScale','layers','margin','ring','attribution'],D.style)},
    {id:'export', tab:'export', at:'hRender', name:'Rendu', items:s=>[
      s.output.format!==D.output.format && nm(FORMATS,s.output.format), s.output.orientation!==D.output.orientation && !(s.kind==='map-illustration' && s.illustration.mix.compo==='side-by-side') && 'paysage',
      s.output.fileType!==D.output.fileType && 'document PDF'],
      reset:o=>{ copy(o.output,['format','fileType'],D.output); if(!(o.kind==='map-illustration' && o.illustration.mix.compo==='side-by-side')) o.output.orientation=D.output.orientation; }},
  ];
  const tabOn=(t: string)=>{ const b=$('tb-'+t); return !!b && !b.hidden; };
  /** Parties modifiées dans le contexte courant : [{g, items}] */
  function list(s=doc){
    const out: {g: Group; items: string[]}[]=[];
    for(const g of GROUPS){
      if(!tabOn(g.tab) || (g.on && !g.on(s))) continue;
      const items=g.items(s).filter((x): x is string=>!!x); if(items.length) out.push({g,items});
    }
    return out;
  }
  function reveal(g: Group){
    showTab(g.tab); if(isSheet() && ui.sheet==='peek') setSheet('half');
    if(g.step) document.querySelector<HTMLElement>(`#illusStepSeg [data-v="${g.step}"]`)?.click();
    const el=$(g.at); if(!el) return;
    for(let d=el.closest('details'); d; d=d.parentElement!.closest('details')) d.open=true;
    if(el instanceof HTMLDetailsElement) el.open=true;
    setTimeout(()=>panelScroll.to(el,'start',true),60);
  }
  function reset(id: string){
    const g=GROUPS.find(x=>x.id===id); if(!g) return false;
    compareBefore(false); cancelSave(); recordHistory();
    const o=snapshotDoc(); g.reset(o);
    const s=JSON.stringify(o); if(s===hist.cur) return false;
    hist.past.push(hist.cur!); hist.future=[]; trimHistory();
    applySnap(s); hist.quietUntil=Date.now()+1500;
    toast(`${g.name} : réglages par défaut rétablis · « Annuler » pour revenir en arrière`);
    update(); return true;
  }
  let sig='';
  function update(){
    const L=list(), per: Record<string, string[]>={}, secs: Record<string, number>={};
    for(const {g,items} of L){ (per[g.tab]=per[g.tab]||[]).push(g.name+' : '+items.join(', ')); for(const k of g.sec||[]) secs[k]=(secs[k]||0)+items.length; }
    // pastilles des onglets
    document.querySelectorAll<HTMLElement>('#tabs button').forEach(b=>{
      const t=b.dataset.tab!, d=b.querySelector<HTMLElement>('.tbd'), txt=per[t] ? 'Réglages modifiés : '+per[t].join(' ; ') : '';
      if(d) d.hidden=!txt;
      const desc=$('tbdesc-'+t); if(desc && desc.textContent!==txt) desc.textContent=txt;
      if(txt) b.setAttribute('aria-describedby','tbdesc-'+t); else b.removeAttribute('aria-describedby');
      b.title=txt;
    });
    // comptes des sections repliables
    document.querySelectorAll<HTMLElement>('summary .chg').forEach(c=>{ const n=secs[c.id.slice(4)]||0, t=n ? n+(n>1?' modifiés':' modifié') : '';
      c.hidden=!n; if(c.textContent!==t) c.textContent=t; });
    // relecture (onglet Export) : reconstruite seulement si elle change (le focus reste en place)
    const s=J(L.map(x=>[x.g.id,x.items])); if(s===sig) return; sig=s;
    const ul=$('changesList'), had=ul.contains(document.activeElement);
    ul.textContent='';
    for(const {g,items} of L){
      const bView=h('button',{type:'button',className:'btn sm','aria-label':'Voir : '+g.name},'Voir'); bView.onclick=()=>reveal(g);
      const bReset=h('button',{type:'button',className:'btn sm','aria-label':'Réinitialiser : '+g.name},'Réinitialiser'); bReset.dataset.reset=g.id;
      bReset.onclick=()=>reset(g.id);
      ul.appendChild(h('li',{},h('div',{className:'cg'},h('span',{className:'ctab'},TABS[g.tab]),h('b',{},g.name),h('small',{},items.join(' · '))),
        h('div',{className:'acts'},bView,bReset)));
    }
    $('changesEmpty').hidden=L.length>0;
    if(had) (ul.querySelector<HTMLElement>('button[data-reset]')||$('bReset')).focus({preventScroll:true});
  }
  let raf=0; const schedule=()=>{ if(!raf) raf=requestAnimationFrame(()=>{ raf=0; update(); }); };
  function init(){
    document.querySelectorAll<HTMLElement>('#tabs button').forEach(b=>{
      b.appendChild(h('i',{className:'tbd',hidden:true,'aria-hidden':'true'}));
      $('panel').appendChild(h('span',{id:'tbdesc-'+b.dataset.tab,hidden:true}));
    });
    on('state:saved',schedule); on('state:synced',schedule); on('tab:shown',schedule);
    $('panel').addEventListener('input',schedule); $('panel').addEventListener('click',schedule);
    new MutationObserver(schedule).observe($('tabs'),{subtree:true,attributes:true,attributeFilter:['hidden']});
    update();
  }
  return {init, update, list, reset, groups:GROUPS.map(g=>g.id)};
})();
function initSheet(){
  const g=$('grab'); let drag: {y: number; h: number; moved: boolean} | null=null, dragged=false;
  g.addEventListener('pointerdown',e=>{ if(!isSheet()) return; g.setPointerCapture(e.pointerId);
    drag={y:e.clientY, h:$('panel').getBoundingClientRect().height, moved:false}; });
  g.addEventListener('pointermove',e=>{ if(!drag) return; const dy=e.clientY-drag.y;
    if(Math.abs(dy)>6 && !drag.moved){ drag.moved=true; app.classList.add('dragging'); app.dataset.sheet='half'; }
    if(drag.moved) applySheet(drag.h-dy); });
  const end=()=>{ if(!drag) return; const d=drag; drag=null; app.classList.remove('dragging');
    // Un simple toucher est traité au « click » : changer le panneau dès pointerup ferait tomber le clic sur la carte, désormais sous le doigt
    if(!d.moved) return;
    dragged=true; setTimeout(()=>dragged=false,400);
    // cran le plus proche, avec une préférence pour le sens du geste
    const H=sheetHeights(), h=$('panel').getBoundingClientRect().height, dir=Math.sign(d.h-h);
    let best='half', bd=1e9;
    for(const k of ['peek','half','full'] as const){ const dist=Math.abs(H[k]-h)-(Math.sign(d.h-H[k])===dir&&dir?40:0); if(dist<bd){ bd=dist; best=k; } }
    ui.sheetBefore=null; setSheet(best); };
  g.addEventListener('pointerup',end); g.addEventListener('pointercancel',end);
  g.addEventListener('click',()=>{ if(dragged || !isSheet()){ dragged=false; return; } ui.sheetBefore=null; setSheet(ui.sheet==='peek'?'half':ui.sheet==='half'?'full':'half'); });
  g.addEventListener('keydown',e=>{ if(e.key==='ArrowUp'){ e.preventDefault(); setSheet(ui.sheet==='peek'?'half':'full'); } if(e.key==='ArrowDown'){ e.preventDefault(); setSheet(ui.sheet==='full'?'half':'peek'); } });
  // Saisie d'un texte : le panneau se déplie (clavier + champ visibles), puis reprend sa place
  let restoreT=0, before: string | null=null;
  $('panel').addEventListener('focusin',e=>{ if(!isSheet() || !(e.target as HTMLInputElement).matches('input[type=text],input[type=search]')) return;
    clearTimeout(restoreT); if(before==null && ui.sheet!=='full'){ before=ui.sheet; setSheet('full'); }
    setTimeout(()=>panelScroll.to(e.target as Element,'nearest'),50); });
  $('panel').addEventListener('focusout',()=>{ clearTimeout(restoreT); restoreT=setTimeout(()=>{
    if(before!=null && !document.activeElement?.matches?.('input[type=text],input[type=search]')){ setSheet(before); before=null; } },200); });
  $('shield').onclick=e=>editIntent.enterAt(e.clientX,e.clientY);   // la zone touchée (carte ou illustration) donne le choix de départ
  $('bEdit').onclick=()=>setFraming(!ui.framing);
  editIntent.init();
  TWO_COL.addEventListener('change',()=>{ setFraming(false); setPlacing(false); ui.sheetBefore=null; setSheet(ui.sheet); stageMode(); });
  cleanView.init();
  setSheet('half'); stageMode();
}

export {changesPanel, initSheet};
