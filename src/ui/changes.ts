/* City Map Studio — Réglages modifiés : pastilles, comptes et relecture (#118, issu de features.ts). */
import {$, toast} from '../core/dom.js';
import {DUOS, FORMATS, MARKERS, TEXTURES, THEMES} from '../content/config.js';
import {shadowDirText} from '../render/shadows.js';
import {ringCount} from '../render/rings.js';
import {COMPASS_STYLE_LABELS, PRINT_BOOST_LABELS, PRINT_TONE_LABELS, LAYER_ORDER_LABELS, DENSITY_LABELS, LINE_CAP_LABELS, TUNNEL_LABELS} from '../content/enums.js';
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
import {moreCounts, stepNotes} from './state.js';
import {needsPlace2, needsSky} from '../content/layouts/index.js';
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
  const LAYER_LABELS: Record<string, string>={parks:'Parcs et espaces verts',buildings:'Bâtiments',rail:'Voies ferrées',transit:'Métro et tramway',nature:'Nature',ferry:'Ferries'}, TONE_LABELS: Record<string, string>={water:'eau',parks:'parcs',buildings:'bâtiments',rail:'voies ferrées',transit:'métro et tramway',nature:'nature',ferry:'ferries'};
  const lab=(k: string)=>{ const el=document.querySelector<HTMLElement>(`[data-k="${k}"]`), l=el && el.closest('label');
    return l ? [...l.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join('').replace(/\s*\(.*$/,'').trim() || k : k; };
  const nm=(list: readonly (readonly unknown[])[],k: string)=>(list.find(x=>x[0]===k)||[,k])[1] as string;
  const pct=(v: number)=>Math.round(v)+' %', signed=(v: number)=>(v>0?'+':'')+v;
  const LINES: Record<string, string>={title:'titre',subtitle:'sous-titre',coords:'coordonnées',dedication:'dédicace',names:'noms',date:'date'};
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
    {id:'marker', tab:'place', at:'h-marker', name:'Repère', items:s=>[
      s.style.markerStyle!==D.style.markerStyle && `« ${nm(MARKERS,s.style.markerStyle)} »`, s.style.markerFill!==D.style.markerFill && 'contour seul',
      s.style.markerSize!==D.style.markerSize && 'taille '+pct(s.style.markerSize), s.style.markerOpacity!==D.style.markerOpacity && 'opacité '+pct(s.style.markerOpacity*100),
      !!s.places.markerLabel && 'nom du lieu', s.style.rings?.on && ringCount(s.style.rings)+' ondes de distance'],
      reset:o=>{ copy(o.style,['markerStyle','markerFill','markerSize','markerOpacity','rings'],D.style); copy(o.places,['markerLabel'],D.places); }},
    {id:'places', tab:'place', at:'h-places', sec:['fold-places'], name:'Plusieurs lieux', on:s=>!needsPlace2(s.style.layout), items:s=>[
      s.places.markers2.length>0 && (s.places.markers2.length+1)+' lieux', s.places.numbered && 'numérotés', s.places.linkMarkers && 'reliés'],
      reset:o=>copy(o.places,['markerDate','markers2','numbered','linkMarkers','linkStyle'],D.places)},
    {id:'route', tab:'place', at:'h-route', sec:['fold-route'], name:'Itinéraire', items:s=>[
      !!s.places.route && ('GPX actif'+(s.places.route.name?` « ${s.places.route.name} »`:'')+(s.places.route.show===false?' (masqué)':'')),
      !same(s.style.routeStyle,D.style.routeStyle) && 'style du tracé'],
      reset:o=>{ copy(o.places,['route'],D.places); copy(o.style,['routeStyle'],D.style); }},
    {id:'illusCrop', tab:'look', at:'h-illustration-crop', step:'image', name:'Cadrage de l\'image', items:s=>[
      s.illustration.fit!==D.illustration.fit && 'image entière', s.illustration.zoom!==D.illustration.zoom && 'zoom '+pct(s.illustration.zoom),
      !!(s.illustration.ox||s.illustration.oy) && 'image déplacée'],
      reset:o=>copy(o.illustration,['fit','zoom','ox','oy'],D.illustration)},
    {id:'illusFx', tab:'look', at:'h-illustration-fx', step:'image', name:'Retouches de l\'image', items:s=>[
      !!s.illustration.bright && 'luminosité '+signed(s.illustration.bright), !!s.illustration.contrast && 'contraste '+signed(s.illustration.contrast),
      !!s.illustration.satur && 'saturation '+signed(s.illustration.satur),
      s.illustration.vintage!==D.illustration.vintage && 'filtre vintage '+(s.illustration.vintage==='light'?'léger':'marqué'),
      s.illustration.grain && lab('illustration.grain'), s.illustration.flat && lab('illustration.flat'), s.illustration.upscale && lab('illustration.upscale')],
      reset:o=>copy(o.illustration,['bright','contrast','satur','vintage','grain','flat','upscale'],D.illustration)},
    // Onglet Textes (#88) : duos, Vintage et couleur des lettres en vue ; polices détaillées, ombre, tailles par ligne… dans Plus de réglages
    {id:'typo', tab:'look', at:'h-typo', name:'Typographie', items:s=>{ const d=duoOf(s); return [
      d && d[0]!==duoOf(D)?.[0] && `duo « ${d[1]} »`, s.style.typography.illusText.style!==D.style.typography.illusText.style && (s.style.typography.illusText.style==='vintage' ? 'titre Vintage' : 'police du titre fixée'),
      s.style.typography.illusText.color!==D.style.typography.illusText.color && 'couleur des lettres']; },
      reset:o=>{ copy(o.style.typography,['font','fontTitle'],D.style.typography); copy(o.style.typography.illusText,['style','color'],D.style.typography.illusText); }},
    {id:'fonts', tab:'look', at:'h-fonts', sec:['more-look','fold-more-texts'], name:'Polices', items:s=>duoOf(s) ? [] : [
      s.style.typography.fontTitle!==D.style.typography.fontTitle && 'police du titre', s.style.typography.font!==D.style.typography.font && 'police du texte'],
      reset:o=>copy(o.style.typography,['font','fontTitle'],D.style.typography)},
    {id:'textFx', tab:'look', at:'h-text-fx', sec:['more-look','fold-more-texts'], name:'Ombre et contour', items:s=>[
      s.style.typography.illusText.shadow!==D.style.typography.illusText.shadow && 'ombre', s.style.typography.illusText.outline!==D.style.typography.illusText.outline && 'contour', s.style.typography.illusText.off!==D.style.typography.illusText.off && 'décalage de l\'ombre'],
      reset:o=>copy(o.style.typography.illusText,['shadow','outline','off'],D.style.typography.illusText)},
    {id:'textPos', tab:'look', at:'hTextPos', sec:['fold-title-pos','fold-foot-pos'], name:'Positions des textes', items:s=>{ const p=tpos(s), d=dpos(s); return [
      (p.free || p.pos!==d.pos) && (p.free ? 'titre placé à la main' : 'titre déplacé'),
      (p.ffree || p.fpos!==d.fpos) && (p.ffree ? 'lignes du bas placées à la main' : 'lignes du bas déplacées'),
      !!p.zone && !same(p.zone,d.zone) && 'textes posés sur la carte ou sur toute l\'affiche',   // Carte + illustration (#86)
      !same(p.deco,d.deco) && 'présentation des textes', (p.ftpl||'classic')!==d.ftpl && 'mise en forme des lignes du bas'];  },
      reset:o=>{ const p=tpos(o), d=dpos(o); copy(p,['pos','free','fpos','ffree','deco','ftpl',...(p.zone?['zone']:[])],d); }},
    {id:'textMore', tab:'look', at:'h-plate', sec:['more-look','fold-more-texts'], name:'Plaques (fond et trait) et ordre des lignes', items:s=>[
      !same(s.style.typography.illusText.plate,D.style.typography.illusText.plate) && 'plaques (fond, opacité, trait ou éloignement)', !!s.style.typography.lineOrder && 'ordre des lignes'],
      reset:o=>{ o.style.typography.illusText.plate=structuredClone(D.style.typography.illusText.plate); o.style.typography.lineOrder=null; }},
    {id:'textSize', tab:'story', at:'h-text-size', sec:['more-story'], name:'Taille de tous les textes', items:s=>[s.style.typography.textScaleAll!==D.style.typography.textScaleAll && 'tous les textes à '+pct(s.style.typography.textScaleAll)],
      reset:o=>copy(o.style.typography,['textScaleAll'],D.style.typography)},
    {id:'lineSizes', tab:'story', at:'h-line-sizes', sec:['more-story'], name:'Taille de chaque ligne', items:s=>{
      const n=keysOf(D.style.typography.textScale).filter(k=>s.style.typography.textScale[k]!==D.style.typography.textScale[k]).length;
      return [n>0 && (n>1 ? n+' lignes redimensionnées' : '1 ligne redimensionnée')]; },
      reset:o=>copy(o.style.typography,['textScale'],D.style.typography)},
    {id:'lines', tab:'story', at:'h-lines', name:'Lignes', items:s=>{ const off=keysOf(D.style.typography.show).filter(k=>s.style.typography.show[k]!==D.style.typography.show[k]); return [
      off.length>0 && (off.length>1?'masquées : ':'masquée : ')+off.map(k=>LINES[k]||k).join(', '), !!s.texts.coordsManual && 'coordonnées saisies à la main']; },
      reset:o=>{ copy(o.style.typography,['show'],D.style.typography); copy(o.texts,['coordsManual'],D.texts); }},
    {id:'lineOpts', tab:'story', at:'h-line-opts', sec:['more-story'], name:'Dédicace et coordonnées', items:s=>[
      s.style.typography.dedWrap!==D.style.typography.dedWrap && 'coupure de la dédicace imposée', s.style.typography.coordFormat!==D.style.typography.coordFormat && 'coordonnées en degrés, minutes, secondes'],
      reset:o=>copy(o.style.typography,['coordFormat','dedWrap'],D.style.typography)},
    {id:'paper', tab:'look', at:'h-paper', sec:['more-look','fold-more-paper'], name:'Papier et dorure', items:s=>[
      s.style.texture!==D.style.texture && `papier « ${nm(TEXTURES,s.style.texture)} »`, s.style.folds && lab('style.folds'),
      s.style.effects.foil && lab('style.effects.foil')],
      reset:o=>{ copy(o.style,['texture','folds'],D.style); o.style.effects.foil=D.style.effects.foil; }},
    {id:'illusPaper', tab:'look', at:'illus-paper', sec:['fold-look-illus'], on:s=>s.kind!=='map', name:'Papier jauni de l\'illustration', items:s=>[s.illustration.paper && lab('illustration.paper')],
      reset:o=>{ o.illustration.paper=D.illustration.paper; }},
    {id:'colors', tab:'look', at:'colors-box', on:onMap, sec:['more-look','fold-more-colors','colors-box'], name:'Couleurs', items:s=>{
      const t=THEMES[s.style.theme], n=t ? keysOf(s.style.colors).filter(k=>s.style.colors[k]!==(t.c as unknown as Record<string,string>)[k as string]).length : 0;
      return [n>0 && (n>1 ? n+' teintes personnalisées' : '1 teinte personnalisée')+(t?` (thème « ${t.name} »)`:'')]; },
      reset:o=>{ const t=THEMES[o.style.theme]; if(t) o.style.colors={...t.c}; }},
    {id:'fx', tab:'look', at:'h-fx', on:onMap, sec:['more-look','fold-more-fx'], name:'Effets de tracé', items:s=>[
      ...FX.map(k=>s.style.effects[k] && lab('style.effects.'+k)), (s.style.effects.halo||s.style.effects.quarter) && s.style.focusRadius!==D.style.focusRadius && 'rayon '+pct(s.style.focusRadius),
      s.style.effects.shadows && (s.style.shadow.dir!==D.style.shadow.dir || s.style.shadow.length!==D.style.shadow.length) && `ombres ${shadowDirText(s.style.shadow.dir)}, × ${s.style.shadow.length.toFixed(2)}`,
      s.style.effects.halftone && JSON.stringify(s.style.halftone)!==JSON.stringify(D.style.halftone) && `trame ${s.style.halftone.from==='marker' ? 'autour du repère' : 'depuis les bords'}, points × ${s.style.halftone.size.toFixed(2)}, étendue ${pct(s.style.halftone.reach)}`,
      s.style.print!==D.style.print && 'tirage '+PRINT_TONE_LABELS[s.style.print]!.toLowerCase()],
      reset:o=>{ for(const k of FX) o.style.effects[k]=D.style.effects[k]; o.style.focusRadius=D.style.focusRadius; o.style.shadow={...D.style.shadow}; o.style.halftone={...D.style.halftone}; o.style.print=D.style.print; }},
    {id:'orn', tab:'look', at:'h-orn', on:onMap, sec:['more-look','fold-more-fx'], name:'Ornements', items:s=>keysOf(D.style.ornaments).map(k=>s.style.ornaments[k]!==D.style.ornaments[k] && (k==='compassStyle' ? 'rose '+COMPASS_STYLE_LABELS[s.style.ornaments.compassStyle]!.toLowerCase() : lab('style.ornaments.'+k))),
      reset:o=>copy(o.style,['ornaments'],D.style)},
    {id:'sky', tab:'place', at:'h-sky', on:s=>onMap(s) && needsSky(s.style.layout), sec:['fold-sky'], name:'Ciel du jour J', items:s=>[
      !!s.places.sky.when && 'ciel du '+fmtWhen(s.places.sky.when), s.places.sky.tz!=='auto' && 'fuseau choisi',
      (['lines','grid','moon','planets','milky'] as const).some(k=>s.style.sky[k]!==D.style.sky[k]) && 'options du ciel'],
      reset:o=>{ copy(o.style,['sky'],D.style); copy(o.places,['sky'],D.places); }},
    {id:'trace', tab:'look', at:'h-trace', on:onMap, sec:['fold-look-map'], name:'Tracé et mise en page', items:s=>[
      s.style.stroke!==D.style.stroke && 'trait '+pct(s.style.stroke*100), s.style.waterScale!==D.style.waterScale && 'eau '+pct(s.style.waterScale*100),
      s.style.margin!==D.style.margin && 'marge '+String(s.style.margin).replace('.',',')+' %', s.style.ring!==D.style.ring && 'sans contour de la forme',
      s.style.attribution!==D.style.attribution && 'mention des sources abrégée',
      (['major','minor','path'] as const).some(k=>s.style.trace[k]!==D.style.trace[k]) && 'hiérarchie des voies',
      s.style.trace.density!==D.style.trace.density && 'densité '+DENSITY_LABELS[s.style.trace.density]!.toLowerCase(),
      s.style.trace.cap!==D.style.trace.cap && 'bout du trait '+LINE_CAP_LABELS[s.style.trace.cap]!.toLowerCase(),
      s.style.trace.bridges!==D.style.trace.bridges && (s.style.trace.bridges ? 'ponts soulignés' : 'ponts non soulignés'),
      s.style.trace.tunnels!==D.style.trace.tunnels && 'tunnels '+TUNNEL_LABELS[s.style.trace.tunnels]!.toLowerCase(),
      s.style.coast.width!==D.style.coast.width && (s.style.coast.width ? `ligne de côte × ${s.style.coast.width.toFixed(1)}${s.style.coast.double?', double':''}` : 'sans ligne de côte'),
      s.style.overflow.water && `eau qui déborde (${pct(s.style.overflow.reach)})`, s.style.overflow.marker && 'repère qui dépasse',
      JSON.stringify(s.style.mapLabels)!==JSON.stringify(D.style.mapLabels) && ((l=>l.length ? 'noms : '+l.join(', ')+(s.style.mapLabels.size!==1?` × ${s.style.mapLabels.size.toFixed(2)}`:'') : 'sans noms')([s.style.mapLabels.quarters&&'lieux',s.style.mapLabels.water&&'eau',s.style.mapLabels.streets&&'rues'].filter(Boolean) as string[])),
      s.places.bearing!==D.places.bearing && `carte tournée (${Math.abs(s.places.bearing)}° vers l'${s.places.bearing>0?'est':'ouest'})`,
      s.places.pitch>0 && `perspective ${s.places.pitch}°`],
      reset:o=>{ copy(o.style,['stroke','waterScale','margin','ring','attribution','trace','coast','mapLabels','overflow'],D.style); o.places.bearing=D.places.bearing; o.places.pitch=D.places.pitch; }},
    {id:'layers', tab:'look', at:'h-layers', on:onMap, sec:['fold-look-layers'], name:'Calques', items:s=>[
      ...keysOf(D.style.layers).map(k=>s.style.layers[k]!==D.style.layers[k] && (s.style.layers[k] ? `avec « ${LAYER_LABELS[k]} »` : `sans « ${LAYER_LABELS[k]} »`)),
      ...keysOf(D.style.layerTone).map(k=>s.style.layerTone[k]!==D.style.layerTone[k] && `${TONE_LABELS[k]} à ${pct(s.style.layerTone[k]*100)}`),
      s.style.layerOrder.some((g,i)=>g!==D.style.layerOrder[i]) && 'ordre : '+[...s.style.layerOrder].reverse().map(g=>LAYER_ORDER_LABELS[g]!.toLowerCase()).join(' › '),
      !!s.places.zones?.length && `${s.places.zones.length} zone${s.places.zones.length>1?'s':''} teintée${s.places.zones.length>1?'s':''}`,
      !!s.places.notes?.length && `${s.places.notes.length} annotation${s.places.notes.length>1?'s':''}`],
      reset:o=>{ copy(o.style,['layers','layerTone','layerOrder'],D.style); }},
    {id:'export', tab:'object', at:'h-render', name:'Rendu', items:s=>[
      s.output.format!==D.output.format && nm(FORMATS,s.output.format), s.output.orientation!==D.output.orientation && !(s.kind==='map-illustration' && s.illustration.mix.compo==='side-by-side') && 'paysage',
      s.output.fileType!==D.output.fileType && 'document PDF', s.output.boost!==D.output.boost && `renfort pour l'impression : ${PRINT_BOOST_LABELS[s.output.boost]!.toLowerCase()}`],
      reset:o=>{ copy(o.output,['format','fileType','boost'],D.output); if(!(o.kind==='map-illustration' && o.illustration.mix.compo==='side-by-side')) o.output.orientation=D.output.orientation; }},
  ];
  /** Partie sans objet dans le type d'affiche courant : repère, lieux et itinéraire sans carte ; image sans illustration */
  const gone=(g: Group,s: PosterDoc)=>(['marker','places','route'].includes(g.id) && s.kind==='illustration') || (g.id.startsWith('illus') && s.kind==='map');
  /** Parties modifiées dans le contexte courant : [{g, items}] */
  function list(s=doc){
    const out: {g: Group; items: string[]}[]=[];
    for(const g of GROUPS){
      if(gone(g,s) || (g.on && !g.on(s))) continue;
      const items=g.items(s).filter((x): x is string=>!!x); if(items.length) out.push({g,items});
    }
    return out;
  }
  function reveal(g: Group){
    showTab(g.tab); if(isSheet() && ui.sheet==='peek') setSheet('half');
    if(g.step) document.querySelector<HTMLElement>(`#illustration-step-seg [data-v="${g.step}"]`)?.click();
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
  function update(){
    const L=list(), per: Record<string, string[]>={}, secs: Record<string, number>={};
    for(const {g,items} of L){ (per[g.tab]=per[g.tab]||[]).push(g.name+' : '+items.join(', ')); for(const k of g.sec||[]) secs[k]=(secs[k]||0)+items.length; }
    // pastilles des étapes : signal lu par la barre des étapes (src/ui/step-bar.tsx)
    const notes: Record<string, string>={}; for(const t in per) notes[t]='Réglages modifiés : '+per[t].join(' ; ');
    if(JSON.stringify(notes)!==JSON.stringify(stepNotes.value)) stepNotes.value=notes;
    // comptes des sections repliables
    if(JSON.stringify(secs)!==JSON.stringify(moreCounts.value)) moreCounts.value=secs;
    document.querySelectorAll<HTMLElement>('summary .chg[id]').forEach(c=>{ const n=secs[c.id.slice(4)]||0, t=n ? n+(n>1?' modifiés':' modifié') : '';
      c.hidden=!n; if(c.textContent!==t) c.textContent=t; });
  }
  let raf=0; const schedule=()=>{ if(!raf) raf=requestAnimationFrame(()=>{ raf=0; update(); }); };
  function init(){
    on('state:saved',schedule); on('state:synced',schedule); on('tab:shown',schedule);
    $('panel').addEventListener('input',schedule); $('panel').addEventListener('click',schedule);
    update();
  }
  return {init, update, list, reset, reveal, groups:GROUPS.map(g=>g.id)};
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
  $('btn-edit').onclick=()=>setFraming(!ui.framing);
  editIntent.init();
  TWO_COL.addEventListener('change',()=>{ setFraming(false); setPlacing(false); ui.sheetBefore=null; setSheet(ui.sheet); stageMode(); });
  cleanView.init();
  setSheet('half'); stageMode();
}

export {changesPanel, initSheet};
