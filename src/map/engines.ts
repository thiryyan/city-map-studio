/* City Map Studio — Moteurs cartographiques : données OSM + Canvas (moteur Fichier), effets de tracé, MapLibre + OpenFreeMap.
 * Module ES (#102), importé par src/app/main.ts ; réuni en un seul script par le build (scripts/build.mjs). */
import {COAST_GAP, COAST_INK, COAST_W, AURA_ALPHA, AURA_INK, AURA_W, FX_GRAIN, WASH_ALPHA, WASH_OFF, BRIDGE_EDGE, BRIDGE_GAP, BRIDGE_INK, TRANSIT_INK, FERRY_DASH, FERRY_INK, FERRY_W, TRANSIT_W, TUNNEL_DASH, FX_CROSS, FX_DOTS, FX_HATCH, GLOW, OUTLINE_W, PARK_OUTLINE_W, WATER_OUTLINE_INK, WATER_OUTLINE_W, PENCIL, PENCIL_ALPHA, PENCIL_W, QUARTER_W, RISO, RISO_ALPHA, VEC_CACHE_MAX, VEC_CELL, WL_GAP, WL_N, WL_W, drawVectors, fxInk, hatchTile, patTile, vecCache, wlAlpha} from '../render/vectors.js';
import {TEST_HOOKS} from '../core/cms.js';
import {LAYER_ORDER} from '../content/enums.js';
import {labelsFromOsm, labelsFromTiles, type MapLabel} from '../render/map-labels.js';
import {labelsOn, mlFrame, mlLive, mlPixelRatio, mlRefreshLabels, mlZoom, toneLive} from './live-extras.js';
import {GL_TILE_MAX, HW_CLASS, REF_W, ROADS, WATERWAY_W} from '../content/config.js';
import {omtSource, packActive} from './offline-source.js';
import {capJoin, tracedRoads} from '../render/trace.js';
import {shade} from '../core/color.js';
import {DEFAULT_HEIGHT, heightOf, metersToPx, SHADOW_BUCKETS, SHADOW_SHADE, SHADOW_STEPS} from '../render/shadows.js';
import {extraColors, layerColors, toned, treatmentOf} from '../render/layer-paint.js';
import {D2R, focusRadius, imerc, type LatLon, merc, rotExtent, tiltExtent, type View, worldSize, zoomFactor} from '../core/geo/geo.js';
import {$, setStatus} from '../core/dom.js';
import {netMsg} from '../services/network.js';
import {placeAt, renderMap, runDiagnostics, scheduleOver, showBanner} from '../core/port.js';
import {update} from '../core/doc/store.js';
/** Point OSM ; objet tracé (anneaux en [lon, merc(lat)], boîte englobante [x0, y0, x1, y1]) ; emprise en degrés */
type LL = {lat: number; lon: number};
export type {Extent, Feature, OsmData} from '../core/osm-types.js';
import type {Extent, Feature, OsmData} from '../core/osm-types.js';
import {perf} from '../core/perf.js';
import {maskStyle, type MapMask} from '../render/mask-style.js';
import {maplibre} from './maplibre-loader.js';
import {renderTilted} from '../render/tilt.js';
import {mapColors} from '../render/night-city.js';
import {needConsent} from '../services/consent.js';
import {type MlMap, mlFailMsg, mlLib, mlMap, osmData, setMlSource, setMlFailMsg, setMlLib, setMlMap} from './map-state.js';
import {saveState} from '../storage/documents.js';
import {doc, ui} from '../core/doc/state.js';
/** Vue avec son repère ; style MapLibre (objets et expressions JSON, non typés) */
type MapView = View & {marker: LatLon};
type Json = any;
// Module engines : tout ce fichier lui est privé, sauf les fonctions reprises en fin de fichier (utilisées par les autres fichiers ou par les tests).
const ENGINES = (() => {
// ---------- Données OSM + Canvas (moteur Fichier) ----------
function toPts(geo: (LL | null)[]){const a: number[][]=[];for(const p of geo) if(p) a.push([p.lon,merc(p.lat)]);return a}   // points null (hors cadre) ignorés
/** Coupe une géométrie aux points null (points hors de la zone extraite) */
function splitNull(geo: (LL | null)[]){ const out: LL[][]=[]; let cur: LL[]=[]; for(const p of geo){ if(p) cur.push(p); else { if(cur.length>1) out.push(cur); cur=[]; } } if(cur.length>1) out.push(cur); return out; }
function bboxOf(rings: number[][][]){let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(const r of rings)for(const p of r){if(p[0]<x0)x0=p[0];if(p[0]>x1)x1=p[0];if(p[1]<y0)y0=p[1];if(p[1]>y1)y1=p[1]}return [x0,y0,x1,y1]}
/** Assemble des segments de ways (membres de relation) en anneaux fermés */
function stitch(segs: LL[][]){
  const key=(p: LL)=>p.lon+','+p.lat, rings: LL[][]=[], open: LL[][]=[];
  for(const s of segs){ if(s.length<2) continue; (key(s[0])===key(s[s.length-1])?rings:open).push(s.slice()); }
  while(open.length){
    let cur=open.pop()!, guard=0;
    while(key(cur[0])!==key(cur[cur.length-1]) && guard++<10000){
      const end=key(cur[cur.length-1]); let i=open.findIndex(s=>key(s[0])===end), rev=false;
      if(i<0){ i=open.findIndex(s=>key(s[s.length-1])===end); rev=true; }
      if(i<0) break;
      const s=open.splice(i,1)[0]; if(rev) s.reverse(); cur=cur.concat(s.slice(1));
    }
    rings.push(cur);
  }
  return rings;
}
/** Complète la géométrie des chemins et des membres de relation décrits par des références de nœuds (fichier .osm, JSON OSM) */
function normalizeElements(els: any[]){
  const nodes=new Map<number, LL>(), ways=new Map<number, LL[]>();
  for(const e of els){ if(e.type==='node') nodes.set(e.id,{lat:e.lat,lon:e.lon}); }
  for(const e of els){
    if(e.type!=='way') continue;
    if(!e.geometry && e.nodes){ const g=e.nodes.map((id: number)=>nodes.get(id)).filter(Boolean); if(g.length>1) e.geometry=g; }
    if(e.geometry) ways.set(e.id,e.geometry);
  }
  for(const e of els){
    if(e.type!=='relation'||!e.members) continue;
    for(const m of e.members){ if(m.type==='way' && !m.geometry && ways.has(m.ref)) m.geometry=ways.get(m.ref); }
  }
  return els;
}
/** Métro et tramway (#187, lot 4) : voies urbaines guidées, hors grandes lignes */
const TRANSIT=['subway','tram','light_rail','monorail'];   // classe « transit » des tuiles OpenMapTiles
/** Nature (#187, lot 4) : zones humides et terres agricoles (les bois et prairies restent dans les parcs, comme avant) */
const NATURE=(t: Record<string, string>)=>t.natural==='wetland'||['farmland','orchard','vineyard','farmyard','allotments'].includes(t.landuse);
function parseOsm(json: {elements?: any[]}): OsmData {
  normalizeElements(json.elements||[]);
  const d: OsmData={water:[],waterLines:[],parks:[],buildings:[],rails:[],transit:[],nature:[],ferries:[],roads:{},count:0,extent:null,named:[]};
  ROADS.forEach(([k])=>d.roads[k]=[]);
  const add=(arr: Feature[],rings: (LL | null)[][],extra?: Partial<Feature>)=>{const pr=rings.map(toPts);arr.push({rings:pr,bb:bboxOf(pr),...extra})};
  for(const el of json.elements||[]){
    const t=el.tags||{};
    if(el.type==='way' && el.geometry){
      const g=[el.geometry];
      if(t.building) add(d.buildings,g,{h:heightOf(t)});
      else if(t.natural==='water'||t.waterway==='riverbank') add(d.water,g);
      else if(WATERWAY_W[t.waterway]) add(d.waterLines,g,{cls:t.waterway});
      else if(t.leisure==='park'||t.leisure==='garden'||t.natural==='wood'||['grass','forest','meadow','recreation_ground'].includes(t.landuse)) add(d.parks,g);
      else if(NATURE(t)) add(d.nature,g);
      else if(t.railway==='rail') add(d.rails,g,{tunnel:t.tunnel&&t.tunnel!=='no'});
      else if(TRANSIT.includes(t.railway)) add(d.transit,g,{tunnel:t.tunnel&&t.tunnel!=='no'});
      else if(t.route==='ferry') add(d.ferries,g);
      else if(HW_CLASS[t.highway] && t.area!=='yes') add(d.roads[HW_CLASS[t.highway]],g,{tunnel:t.tunnel&&t.tunnel!=='no',bridge:!!t.bridge&&t.bridge!=='no'});
    } else if(el.type==='relation' && el.members){
      const segs=el.members.filter((m: any)=>m.type==='way'&&m.geometry&&m.geometry.length).flatMap((m: any)=>splitNull(m.geometry));
      if(!segs.length) continue;
      const rings=stitch(segs);
      if(t.natural==='water'||t.waterway==='riverbank') add(d.water,rings);
      else if(t.leisure==='park') add(d.parks,rings);
      else if(NATURE(t)) add(d.nature,rings);
    }
  }
  d.count=[d.water,d.waterLines,d.parks,d.buildings,d.rails,d.transit,d.nature,d.ferries,...Object.values(d.roads)].reduce((a,x)=>a+x.length,0);
  d.extent=dataExtent(d);
  // Éléments nommés (monuments, cours d'eau, sommets…) et paysages : pistes pour le prompt des modes illustrés (l'illustration (src/ui/illustration.ts))
  const KEEP=['name','name:fr','historic','amenity','tourism','man_made','waterway','natural','landuse','leisure','building','water','place'];
  d.named=[]; d.labels=labelsFromOsm(json.elements||[]);   // noms sur la carte (#187, lot 11)
  for(const el of json.elements||[]){
    const t=el.tags; if(!t || !(t.name || t.landuse==='vineyard' || t.natural==='coastline' || t.leisure==='marina' || t.landuse==='harbour')) continue;
    const p=el.type==='node' ? {lat:el.lat,lon:el.lon} : el.geometry?.[0] || el.members?.find((m: any)=>m.geometry)?.geometry?.[0];
    if(!p || !Number.isFinite(p.lat)) continue;
    const k: Record<string, string>={}; for(const x of KEEP) if(typeof t[x]==='string') k[x]=t[x].slice(0,120);
    d.named.push({t:k,lat:p.lat,lon:p.lon}); if(d.named.length>=5000) break;
  }
  return d;
}
function dataExtent(d: OsmData): Extent | null {
  let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
  for(const arr of [d.water,d.waterLines,d.parks,d.buildings,d.rails,d.transit||[],d.nature||[],d.ferries||[],...Object.values(d.roads)]) for(const f of arr){
    if(f.bb[0]<x0)x0=f.bb[0]; if(f.bb[1]<y0)y0=f.bb[1]; if(f.bb[2]>x1)x1=f.bb[2]; if(f.bb[3]>y1)y1=f.bb[3]; }
  return x0>x1?null:{w:x0,e:x1,s:imerc(y0),n:imerc(y1)};
}
/** Bandeau du moteur Fichier : invite à importer tant qu'aucune donnée n'est chargée */
function checkDataBanner(){
  if(ui.engine==='file') showBanner(!osmData,'Aucun fichier importé','Importer',()=>$('file-in').click());
}
/** Identifiant d'un motif MapLibre : contient tout ce qu'il faut pour le recréer à la demande (styleimagemissing) */
const patId=(kind: string,N: number,scale: number,pr: number,a: string,b: string)=>`pat:${kind}:${(N*scale).toFixed(3)}:${pr.toFixed(3)}:${a}:${b}`;
function onImageMissing(map: Json,e: {id: string}){
  const m=/^pat:(hatch|dots|cross|grain):([\d.]+):([\d.]+):(#[0-9A-Fa-f]{6}):(#[0-9A-Fa-f]{6})$/.exec(e.id); if(!m || map.hasImage(e.id)) return;
  const css=+m[2], dev=Math.max(2,Math.round(css*+m[3])), d=patTile(m[1],dev,m[4],m[5]).getContext('2d')!.getImageData(0,0,dev,dev);
  map.addImage(e.id,{width:dev,height:dev,data:new Uint8Array(d.data.buffer)},{pixelRatio:dev/css});
}
/** Disque autour du repère d'une vue (polygone géographique, 64 côtés) : filtre `within` du quartier en relief */
function focusPolygon(view: MapView){
  const S=worldSize(REF_W,view.zoom), R=focusRadius(REF_W), m0=merc(view.marker.lat), ring: number[][]=[];
  for(let i=0;i<=64;i++){ const a=i/64*2*Math.PI; ring.push([view.marker.lon+Math.cos(a)*R/S*360, imerc(m0-Math.sin(a)*R*2*Math.PI/S)]); }
  return {type:'Polygon',coordinates:[ring]};
}

// ---------- Moteur 1 : MapLibre + OpenFreeMap ----------
/** k : facteur d'épaisseur ; scale : largeur du cadre / 800 ; pr : densité de pixels de la carte (motifs) ; view : vue dessinée ;
 *  live : carte interactive ({off : zoom de la carte − zoom de l'affiche}). Avec live, les épaisseurs suivent le zoom de la carte
 *  par des expressions (interpolation exponentielle de base √2 entre les paliers 12 et 16 = zoomFactor, borné entre 0,5 et 2,
 *  exact pour toute épaisseur affine en k) : les gestes ne reconstruisent plus le style. Sans live, valeurs figées (exports). */
function buildStyle(k: number, scale=k/(doc.style.stroke*zoomFactor(doc.places.zoom)), pr=window.devicePixelRatio||1, view: MapView=doc.places, live: {off: number} | null=null, colors?: typeof doc.style.colors){
  const c=layerColors(colors||mapColors(doc),doc.style.layerTone), L: Json[]=[], fx=doc.style.effects||{}, kz=k/zoomFactor(view.zoom);
  /** Valeur dépendant de l'épaisseur K : f(K) figée, ou expression de zoom */
  const Z=(f: (K: number)=>Json): Json=>live ? ['interpolate',['exponential',Math.SQRT2],['zoom'],12+live.off,f(kz*0.5),16+live.off,f(kz*2)] : f(k);
  const ZA=(f: (K: number)=>Json)=>live ? Z(K=>['literal',f(K)]) : f(k);   // tableau de nombres (line-translate) : littéral dans une expression
  const wkOf=(K: number)=>K/doc.style.stroke*doc.style.waterScale;
  const lineGeom=['in',['geometry-type'],['literal',['LineString','MultiLineString']]];
  const wwFilter=['in',['get','class'],['literal',['river','canal','stream']]], wwWidth=(add=0)=>Z((K: number)=>{ const wk=wkOf(K); return ['match',['get','class'],'river',3*wk+add,'canal',2*wk+add,0.8*wk+add]; });
  const waterFilter=['!=',['coalesce',['get','intermittent'],0],1];
  L.push({id:'bg',type:'background',paint:{'background-color':c.land}});
  if(fx.waterlines){   // lignes d'eau : deux traits parallèles (line-gap-width) de part et d'autre du contour ; le côté eau est recouvert
    const g=WL_GAP*scale, lw=WL_W*scale, ink=fxInk(c.water,0.32);
    for(let i=WL_N;i>=1;i--){ const gap=2*i*g-lw, p={'line-color':ink,'line-width':lw,'line-opacity':wlAlpha(i)};
      L.push({id:`waterline-${i}`,type:'line',source:'omt','source-layer':'water',filter:waterFilter,layout:{'line-join':'round'},paint:{...p,'line-gap-width':gap}});
      L.push({id:`waterwayline-${i}`,type:'line',source:'omt','source-layer':'waterway',filter:wwFilter,layout:{'line-cap':'round','line-join':'round'},paint:{...p,'line-gap-width':wwWidth(gap)}}); }
  }
  const tParks=treatmentOf(fx,'parks'), tWater=treatmentOf(fx,'water');   // traitement de chaque calque (#187) : le contour l'emporte sur le motif
  const ly=doc.style.layers, raw=colors||mapColors(doc), cx2=()=>extraColors(raw,doc.style.layerTone,h=>fxInk(h,TRANSIT_INK));   // encres calculées seulement pour un calque affiché
  const seg: [string,number][]=[], mark=(g: string)=>{ seg.push([g,L.length]); };   // ordre des calques (#187, lot 9) : début de chaque groupe
  mark('parks');
  if(ly.nature) L.push({id:'nature',type:'fill',source:'omt','source-layer':'landcover',filter:['in',['get','class'],['literal',['farmland','wetland']]],   // sous les parcs (#187, lot 4)
    paint:{'fill-color':cx2().nature,'fill-antialias':false}});
  /** Aquarelle (#187, lot 7) : lavis en deux passes décalées, auréole le long des bords, granulation ; mêmes constantes que le moteur Fichier */
  const wash=(id: string,src: string,filter: Json | null,color: string)=>{ const f=filter?{filter}:{}, base={source:'omt','source-layer':src,...f};
    return [{...base,id,type:'fill',paint:{'fill-color':color,'fill-opacity':WASH_ALPHA,'fill-antialias':false}},
      {...base,id:id+'-wash',type:'fill',paint:{'fill-color':color,'fill-opacity':WASH_ALPHA,'fill-antialias':false,'fill-translate':ZA((K: number)=>[WASH_OFF[0]!*K,WASH_OFF[1]!*K])}},
      {...base,id:id+'-aura',type:'line',layout:{'line-join':'round'},paint:{'line-color':fxInk(color,AURA_INK),'line-opacity':AURA_ALPHA,'line-width':Z((K: number)=>AURA_W*K)}},
      {...base,id:id+'-grain',type:'fill',paint:{'fill-pattern':patId('grain',FX_GRAIN,scale,pr,color,c.land)}}]; };
  if(doc.style.layers.parks){
    const lcFilter=['in',['get','class'],['literal',['grass','wood']]];
    if(tParks==='outline'){ const paint={'line-color':c.park,'line-width':Z((K: number)=>PARK_OUTLINE_W*K)};
      L.push({id:'landcover',type:'line',source:'omt','source-layer':'landcover',filter:lcFilter,layout:{'line-join':'round'},paint});
      L.push({id:'park',type:'line',source:'omt','source-layer':'park',layout:{'line-join':'round'},paint}); }
    else if(tParks==='solid' && fx.watercolor) L.push(...wash('landcover','landcover',lcFilter,c.park),...wash('park','park',null,c.park));
    else { const paint = tParks==='hatch' ? {'fill-pattern':patId('cross',FX_CROSS,scale,pr,c.park,c.land)} : {'fill-color':c.park,'fill-antialias':false};
      L.push({id:'landcover',type:'fill',source:'omt','source-layer':'landcover',filter:lcFilter,paint});
      L.push({id:'park',type:'fill',source:'omt','source-layer':'park',paint}); }
  }
  const water=(id: string,tr?: number[])=>[
    {id:'waterway'+id,type:'line',source:'omt','source-layer':'waterway',filter:wwFilter,layout:{'line-cap':'round','line-join':'round'},
      paint:{'line-color':c.water,'line-width':wwWidth(),...(tr?{'line-translate':tr,'line-opacity':RISO_ALPHA}:{})}},
    tWater==='outline'
      ? {id:'water'+id,type:'line',source:'omt','source-layer':'water',filter:waterFilter,layout:{'line-join':'round'},
          paint:{'line-color':fxInk(c.water,WATER_OUTLINE_INK),'line-width':Z((K: number)=>WATER_OUTLINE_W*K),...(tr?{'line-translate':tr,'line-opacity':RISO_ALPHA}:{})}}
      : {id:'water'+id,type:'fill',source:'omt','source-layer':'water',filter:waterFilter,
          paint:{...(tWater==='hatch' ? {'fill-pattern':patId('hatch',FX_HATCH,scale,pr,c.water,c.land)} : {'fill-color':c.water}),...(tr?{'fill-translate':tr,'fill-opacity':RISO_ALPHA}:{})}}];
  const cwf=fx.riso || tWater==='outline' ? 0 : (doc.style.coast?.width||0)*COAST_W, coastInk=()=>fxInk(c.water,COAST_INK);   // ligne de côte (#187, lot 8)
  const coastLine=(id: string,color: string,w: (K: number)=>number)=>({id,type:'line',source:'omt','source-layer':'water',filter:waterFilter,layout:{'line-join':'round'},paint:{'line-color':color,'line-width':Z(w)}});
  mark('water');
  if(cwf>0 && doc.style.coast.double) L.push(coastLine('coast-outer',coastInk(),K=>2*(COAST_GAP*K+cwf*K)+cwf*K),coastLine('coast-gap',c.land,K=>2*COAST_GAP*K+cwf*K));
  if(!fx.riso) L.push(...(tWater==='solid' && fx.watercolor ? [water('')[0],...wash('water','water',waterFilter,c.water)] : water('')));
  if(cwf>0) L.push(coastLine('coast',coastInk(),K=>cwf*K));   // aquarelle : sauf avec le riso, qui imprime l'eau à part
  if(ly.ferry) L.push({id:'ferry',type:'line',source:'omt','source-layer':'transportation',filter:['all',lineGeom,['==',['get','class'],'ferry']],layout:{'line-cap':'butt'},
    paint:{'line-color':toned(fxInk(raw.water,FERRY_INK),c.land,doc.style.layerTone?.ferry),'line-width':Z((K: number)=>FERRY_W*K),'line-dasharray':FERRY_DASH.map(x=>x/FERRY_W)}});
  mark('buildings');
  if(fx.shadows && doc.style.layers.buildings){   // ombres portées (#187, lot 5) : une couche par tranche de hauteur et par pas du balayage
    const sh=doc.style.shadow||{dir:135,length:1}, a=sh.dir*D2R, hOf=['coalesce',['get','render_height'],DEFAULT_HEIGHT], E=2**24;
    SHADOW_BUCKETS.forEach(([lo,hi,h],b)=>{ const d0=metersToPx(h*sh.length,512,view.center.lat);   // au zoom 0 de la carte ; × 2^zoom ensuite
      const filter=['all',['>=',hOf,lo],...(Number.isFinite(hi)?[['<',hOf,hi]]:[])];
      for(let i=1;i<=SHADOW_STEPS;i++){ const f=d0*i/SHADOW_STEPS, v=[f*Math.sin(a),-f*Math.cos(a)];
        L.push({id:`shadow-${b}-${i}`,type:'fill',source:'omt','source-layer':'building',filter,
          paint:{'fill-color':shade(c.land,SHADOW_SHADE),'fill-antialias':false,'fill-translate-anchor':'map',
            'fill-translate':['interpolate',['exponential',2],['zoom'],0,['literal',v],24,['literal',v.map(x=>x*E)]]}}); } });
  }
  if(doc.style.layers.buildings) L.push(fx.outline
    ? {id:'building',type:'line',source:'omt','source-layer':'building',paint:{'line-color':toned(c.roadMinor,c.land,doc.style.layerTone?.buildings),'line-width':Z((K: number)=>OUTLINE_W*K),'line-opacity':0.8}}
    : {id:'building',type:'fill',source:'omt','source-layer':'building',paint:fx.dots ? {'fill-pattern':patId('dots',FX_DOTS,scale,pr,c.building,c.land)} : {'fill-color':c.building,'fill-antialias':false}});
  mark('rail');
  if(doc.style.layers.rail) L.push({id:'rail',type:'line',source:'omt','source-layer':'transportation',filter:['all',lineGeom,['==',['get','class'],'rail']],
    paint:{'line-color':c.rail,'line-width':Z((K: number)=>0.8*K),'line-dasharray':[3,2]}});
  const TUN=doc.style.trace?.tunnels||'faded', BRI=!!doc.style.trace?.bridges;   // ponts et tunnels (#187, lot 4)
  const isTun=['==',['get','brunnel'],'tunnel'], isBri=['==',['get','brunnel'],'bridge'];
  if(ly.transit){ const tf=['all',lineGeom,['==',['get','class'],'transit']];   // métro et tramway : trait plein et fin à la teinte des voies ferrées
    const tc=cx2().transit, tp=(extra: Json)=>({'line-color':tc,'line-width':Z((K: number)=>TRANSIT_W*K),...extra});
    if(TUN==='faded') L.push({id:'transit',type:'line',source:'omt','source-layer':'transportation',filter:tf,paint:tp({'line-opacity':['case',isTun,0.4,1]})});
    else { L.push({id:'transit',type:'line',source:'omt','source-layer':'transportation',filter:[...tf,['!',isTun]],paint:tp({})});
      if(TUN==='dashed') L.push({id:'transit-tunnel',type:'line',source:'omt','source-layer':'transportation',filter:[...tf,isTun],layout:{'line-cap':'butt'},
        paint:tp({'line-dasharray':TUNNEL_DASH.map(x=>x/TRANSIT_W)})}); } }
  const tunnel=(a: number)=>TUN==='faded' ? ['case',isTun,0.4*a,a] : a;   // tunnels estompés : rendu d'avant
  const RD=tracedRoads(doc.style.trace), CJ=capJoin(doc.style.trace?.cap), roadLayout={'line-cap':CJ.cap,'line-join':CJ.join};   // hiérarchie du tracé (#187)
  /** Rues d'une famille de voies, en une couche (ou une par passe du trait crayon) ; o.only : filtre de plus (tunnels, ponts),
   *  o.color / o.wAdd : filets et jour des ponts, o.dash : tunnels en pointillés */
  const roadLayers=(id: string,cls: string,w: number,col: keyof typeof c,wMul: number,extra: Json[],o: {only?: Json[]; color?: string | null; wAdd?: number; dash?: boolean}={})=>{
    const f = cls==='path' ? ['in',['get','class'],['literal',['path','track']]] : ['==',['get','class'],cls];
    const layout = o.dash ? {...roadLayout,'line-cap':'butt'} : roadLayout;
    const base={type:'line',source:'omt','source-layer':'transportation',filter:['all',lineGeom,f,...extra,...(o.only||[])],layout};
    const wf=fx.pencil ? PENCIL_W : 1, dash=o.dash ? {'line-dasharray':TUNNEL_DASH.map(x=>x/(w*wf*wMul))} : {}, wAdd=o.wAdd||0;
    if(fx.pencil) PENCIL.forEach(([dx,dy],i)=>L.push({...base,id:`${id}-${i}`,
      paint:{'line-color':o.color||c[col],'line-width':Z((K: number)=>w*K*PENCIL_W*wMul+wAdd*K),'line-translate':ZA((K: number)=>[dx*K,dy*K]),'line-opacity':tunnel(PENCIL_ALPHA),...dash}}));
    else L.push({...base,id,paint:{'line-color':o.color||c[col],'line-width':Z((K: number)=>w*K*wMul+wAdd*K),'line-opacity':tunnel(1),...dash}});
  };
  const roads=(pre: string,color: string | null,wMul: number,extra: Json[]=[],deco=false)=>{
    const lift=deco&&BRI, only=[...(TUN==='faded'?[]:[['!',isTun]]),...(lift?[['!',isBri]]:[])];
    for(const [cls,w,col] of RD) roadLayers(pre+cls,cls,w,col,wMul,extra,{only,color});
    if(TUN==='dashed') for(const [cls,w,col] of RD) roadLayers(pre+cls+'-tunnel',cls,w,col,wMul,extra,{only:[isTun],color,dash:true});
    if(lift) for(const [cls,w,col] of RD){   // ponts soulignés : après toutes les rues, entre deux filets
      roadLayers('bridge-case-'+cls,cls,w,col,wMul,extra,{only:[isBri],color:fxInk(c.land,BRIDGE_INK),wAdd:2*(BRIDGE_GAP+BRIDGE_EDGE)});   // filets
      roadLayers('bridge-gap-'+cls,cls,w,col,wMul,extra,{only:[isBri],color:c.land,wAdd:2*BRIDGE_GAP});   // jour entre filets et chaussée
      roadLayers(pre+'bridge-'+cls,cls,w,col,wMul,extra,{only:[isBri],color}); }
  };
  mark('roads');
  if(fx.glow||fx.night) GLOW.forEach(([wf,a],i)=>{ for(const [cls,w,col] of RD){   // lueur : traits larges, flous et pâles sous les rues
    const f = cls==='path' ? ['in',['get','class'],['literal',['path','track']]] : ['==',['get','class'],cls];
    L.push({id:`glow-${i}-${cls}`,type:'line',source:'omt','source-layer':'transportation',filter:['all',lineGeom,f,...(TUN==='hidden'?[['!',isTun]]:[])],layout:{'line-cap':'round','line-join':'round'},
      paint:{'line-color':c[col],'line-width':Z((K: number)=>w*K*wf),'line-blur':Z((K: number)=>w*K*wf*0.5),'line-opacity':TUN==='faded'?['case',isTun,0.4*(a*1.3),a*1.3]:a*1.3}}); } });
  roads('road-',null,1,[],true);
  if(fx.quarter) roads('quarter-',c.marker,QUARTER_W,[['within',focusPolygon(view)]]);   // rues entièrement dans le rayon du repère
  mark('end');
  const part=(g: string)=>{ const i=seg.findIndex(([n])=>n===g); return L.slice(seg[i]![1],seg[i+1]![1]); };
  L.splice(seg[0]![1],seg.at(-1)![1]-seg[0]![1],...(doc.style.layerOrder||LAYER_ORDER).flatMap(part));
  if(fx.riso) L.push(...water('-plate',[RISO[0]*scale,RISO[1]*scale]));   // plaque d'eau décalée, par-dessus (fondu approché par l'opacité)
  return {version:8,sources:{omt:omtSource()},layers:L};
}
/** Charge MapLibre (src/map/maplibre-loader.ts) et reporte son état dans mlLib / mlSource */
async function loadMaplibre(){
  if(mlLib!=='ok') setMlLib('loading');
  const ok=await maplibre.load();
  setMlLib(maplibre.state); setMlSource(maplibre.source);
  return ok;
}
/** Librairie arrivée après l'échec de toutes les sources (réseau lent) : la carte est relancée */
addEventListener('cms:maplibre-ready',()=>{
  setMlLib('ok'); setMlSource(maplibre.source); setMlFailMsg(''); showBanner(false);
  if(ui.engine==='maplibre') renderMap(true);
});
function mlFail(msg: string){
  if(ui.engine!=='maplibre' || mlFailMsg) return;   // moteur Fichier : une erreur tardive des tuiles (carte créée avant le changement de moteur) n'écrase pas son état ; les prochaines erreurs seront signalées au retour du GPU
  setMlFailMsg(msg);
  setStatus(msg,'err');
  showBanner(true,'Carte indisponible','Diagnostiquer',runDiagnostics);
}
let mlSync=false;
/** Noms des tuiles d'une vue, pour l'export et la vue figée du second lieu : carte hors écran couvrant le cadre (tourné compris) */
async function mlLabels(view: MapView, cssW: number, cssH: number): Promise<MapLabel[] | null> {
  if(!labelsOn()) return null;
  const t=tiltExtent(cssW/2,cssH/2,view.pitch), e=rotExtent(t.hw,Math.max(t.top,t.bot),view.bearing||0), w=Math.ceil(2*e.hw)+16, h=Math.ceil(2*e.hh)+16;
  return (await mlQuery({...view,bearing:0,pitch:0},map=>labelsFromTiles(map),w,h)) ?? null;
}
function initMaplibre(){
  if(mlMap || mlLib!=='ok') return !!mlMap;
  if(!packActive() && !needConsent()){ setStatus('Carte en attente de votre accord','wait'); return false; }
  let map: MlMap;
  try{
    mlFrame(); const pr=mlPixelRatio(); mlStyledPr=pr;
    map=new maplibre.lib!.Map({container:'ml-map',style:liveStyle(pr),center:[doc.places.center.lon,doc.places.center.lat],zoom:mlZoom(),bearing:doc.places.bearing,pitch:doc.places.pitch,
      pixelRatio:pr,attributionControl:false,dragRotate:false,pitchWithRotate:false,touchPitch:false,maxPitch:45,fadeDuration:0,renderWorldCopies:false});
    setMlMap(map);
  }catch(e){ console.error(e); setMlMap(null); return false; }
  map.touchZoomRotate.disableRotation(); map.keyboard.disableRotation();
  // carte masquée (mode Illustration) : cadre de largeur nulle, le zoom ne doit pas en être déduit
  map.on('move',()=>{ if(mlSync || doc.kind==='illustration' || !(ui.slotCss.w>0)) return; const cc=map.getCenter(); update(_s=>(_s.places.center={lat:cc.lat,lon:cc.lng})); update(_s=>(_s.places.zoom=map.getZoom())); scheduleOver(); });
  map.on('styleimagemissing',(e: {id: string})=>onImageMissing(map,e));
  map.on('render',()=>toneLive(map));
  map.on('idle',()=>{ if(labelsOn()){ mlLive.labels=labelsFromTiles(map as never); scheduleOver(); } });   // noms sur la carte (#187, lot 11) : relus une fois les tuiles chargées   // tirage (#187, lot 10) : copie retaillée de chaque image, posée sur la carte
  // Fin de geste : les épaisseurs suivent le zoom par expressions ; seul le disque du quartier (rayon en px de l'affiche) est recalculé
  map.on('moveend',()=>{ mlUpdateQuarter(); saveState(); });
  map.on('click',(e)=>{ if(ui.placing){ placeAt(e.lngLat.lat,e.lngLat.lng); } });
  // Perte du contexte WebGL (mémoire graphique saturée, onglet en arrière-plan sur mobile) : MapLibre le rétablit seul,
  // l'interface le signale et l'export attend
  map.on('webglcontextlost',()=>{ ui.glLost=true; if(ui.engine==='maplibre') setStatus('Carte GPU suspendue (mémoire graphique) : rétablissement…','wait'); });
  map.on('webglcontextrestored',()=>{ ui.glLost=false; mlRestyle(); if(ui.engine==='maplibre') setStatus('Prêt · Vectoriel GPU (OpenFreeMap)'); });
  // Messages du moteur GPU seulement quand il est actif : sinon ils écraseraient l'état du moteur Fichier
  map.on('dataloading',()=>{ if(ui.engine==='maplibre') setStatus('Chargement des tuiles…','busy'); });
  map.on('idle',()=>{ if(ui.engine==='maplibre') setStatus('Prêt · Vectoriel GPU (OpenFreeMap)'); perf.ready('carte GPU affichée'); perf.end('reglage','carte'); perf.end('decrire-adoption','carte'); });
  let gotTiles=false;
  map.on('data',(e)=>{ if(e.dataType==='source' && e.sourceId==='omt' && e.isSourceLoaded){ gotTiles=true; if(mlFailMsg){ setMlFailMsg(''); showBanner(false); } } });
  map.on('error',(e)=>{ const m=(e&&e.error&&e.error.message)||''; console.warn('MapLibre',m);
    if(!gotTiles && /fetch|network|AJAX|status|blocked|Load failed|CORS/i.test(m)) mlFail('Tuiles OpenFreeMap inaccessibles ('+netMsg(e.error)+')'); });
  setTimeout(()=>{ if(!gotTiles && mlMap && ui.engine==='maplibre') mlFail('Les tuiles OpenFreeMap ne se chargent pas (15 s).'); },15000);
  return true;
}
/** Moteur Fichier : la carte MapLibre (contexte WebGL, mémoire GPU) est libérée après ML_RELEASE_MS, recréée au retour */
const ML_RELEASE_MS=30000;
let mlReleaseT=0;
function mlKeepAlive(active: boolean){
  if(active){ clearTimeout(mlReleaseT); mlReleaseT=0; return; }
  if(!mlMap || mlReleaseT) return;
  const ms=(typeof TEST_HOOKS!=='undefined' && TEST_HOOKS && globalThis.__cmsTestConfig?.mlRelease) || ML_RELEASE_MS;
  mlReleaseT=setTimeout(()=>{ mlReleaseT=0;
    if(ui.engine==='maplibre' || !mlMap) return;
    try{ mlMap.remove(); }catch(e){ console.warn('MapLibre',e); }
    setMlMap(null); ui.glLost=false;
  },ms);
}
function mlUpdateView(){
  if(!mlMap) return;
  mlSync=true; mlFrame(); const pr=mlPixelRatio();
  if(Math.abs(pr-mlMap.getPixelRatio())>1e-3) mlMap.setPixelRatio(pr); else mlMap.resize();
  mlMap.jumpTo({center:[doc.places.center.lon,doc.places.center.lat],zoom:mlZoom(),bearing:doc.places.bearing,pitch:doc.places.pitch}); mlSync=false;
  if(Math.abs(pr-mlStyledPr)>1e-3) mlRestyle();   // cadre redimensionné : motifs refaits à la nouvelle densité
  else mlUpdateQuarter();
}
/** Style de la carte interactive à la densité pr (épaisseurs en expressions de zoom, motifs à la densité de la carte) */
const liveStyle=(pr: number)=>buildStyle(doc.style.stroke*zoomFactor(doc.places.zoom),1,pr,doc.places,{off:0});
let mlStyledPr=0, mlQuarterKey='';
function mlRestyle(){ if(!mlMap) return; mlStyledPr=mlPixelRatio(); mlQuarterKey=''; mlMap.setStyle(liveStyle(mlStyledPr));
  mlMap.triggerRepaint(); }   // tirage changé (#189) : le style est le même, MapLibre ne redessinerait rien ; l'image suivante est retaillée (toneLive)
/** Quartier en relief : filtre `within` mis à jour sur place quand le zoom ou le repère change (pas de setStyle) */
function mlUpdateQuarter(){
  if(!mlMap || !doc.style.effects?.quarter) return;
  const key=JSON.stringify([doc.places.zoom.toFixed(4),doc.places.marker,doc.style.focusRadius]); if(key===mlQuarterKey) return; mlQuarterKey=key;
  const poly=focusPolygon(doc.places);
  for(const l of mlMap.getStyle()?.layers||[]) if(l.id.startsWith('quarter-')) mlMap.setFilter(l.id,[...l.filter.slice(0,-1),['within',poly]]);
}
/** Côté maximal d'un canevas WebGL sur cet appareil (GL_TILE_MAX au plus : limite courante des mobiles) */
let glMaxCache=0;
const setGlMaxTest=(v: number)=>{ glMaxCache=v; };   // tests : côté maximal simulé
function glMax(){
  if(glMaxCache) return glMaxCache;
  let m=GL_TILE_MAX;
  try{ const gl=document.createElement('canvas').getContext('webgl');
    if(gl){ const v=gl.getParameter(gl.MAX_VIEWPORT_DIMS); m=Math.min(m,gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),gl.getParameter(gl.MAX_TEXTURE_SIZE),v[0],v[1]);
      const lose=gl.getExtension('WEBGL_lose_context'); if(lose) lose.loseContext(); } }catch(e){}
  return glMaxCache=Math.max(1024,m||GL_TILE_MAX);
}
// Projection de Mercator en pixels CSS au zoom de la carte (tuiles de 512 px, comme MapLibre)
const mercX=(lon: number,ws: number)=>(lon+180)/360*ws;
const mercY=(lat: number,ws: number)=>{ const s=Math.sin(lat*Math.PI/180); return (0.5-Math.log((1+s)/(1-s))/(4*Math.PI))*ws; };
const unmercX=(x: number,ws: number)=>x/ws*360-180;
const unmercY=(y: number,ws: number)=>180/Math.PI*Math.atan(Math.sinh(Math.PI-2*Math.PI*y/ws));
/** File d'attente des rendus MapLibre hors écran (vue figée, export, tuiles) : un seul contexte WebGL hors écran à la fois */
const gpuQueue=(()=>{ let tail: Promise<unknown>=Promise.resolve(); return <T,>(fn: ()=>Promise<T>)=>{ const run=tail.then(()=>fn()); tail=run.catch(()=>{}); return run; }; })();
const SNAP_TIMEOUT=45000;
/** Une carte MapLibre hors écran (cssW × cssH px CSS, densité pr) ; draw(canevas WebGL) est appelé une fois la carte prête.
 *  Échec immédiat si le contexte WebGL est perdu ou si le rendu échoue ; au bout de SNAP_TIMEOUT, la carte est livrée telle quelle (warn). */
type SnapOpts={mask?: MapMask; colors?: typeof doc.style.colors};
/** Style d'un rendu hors écran : celui de l'affiche, ou son masque d'effet (eau, lumières, #169), ou ses couleurs de nuit */
const snapStyle=(pr: number,view: MapView,o?: SnapOpts)=>{ const st=buildStyle(doc.style.stroke*zoomFactor(view.zoom),1,pr,view,null,o?.colors); return o?.mask ? maskStyle(st as never,o.mask) : st; };
function mlSnapshot(cssW: number,cssH: number,pr: number,center: LatLon,view: MapView,draw: (cv: HTMLCanvasElement, map: Json)=>void,opts?: SnapOpts){
  return gpuQueue(()=>new Promise<boolean>((resolve,reject)=>{
    const rkey=`${cssW}x${cssH}@${pr}`;
    let div: HTMLElement | null=null, map: Json=null, done=false, timer=0;
    const kept=()=>reuse.on && map && map===reuse.map;   // carte conservée pour le rendu suivant (#127)
    const cleanup=()=>{ clearTimeout(timer); if(kept()) return; try{ map?.remove(); }catch(_){} div?.remove(); };
    const fail=(e: unknown)=>{ if(done) return; done=true; if(map && map===reuse.map) dropReuse(); cleanup(); reject(e); };
    const finish=(warn: boolean)=>{ if(done) return; done=true;
      try{ draw(map.getCanvas(),map); cleanup(); resolve(warn); } catch(e){ cleanup(); reject(e); } };
    // Une carte déjà créée à la même taille : nouveau style et nouvelle vue au lieu d'un nouveau contexte WebGL
    if(reuse.on && reuse.map && reuse.key===rkey){
      map=reuse.map; div=reuse.div; reuseStats.reused++;
      try{
        map.once('idle',()=>finish(false));
        map.setStyle(snapStyle(pr,view,opts));
        map.jumpTo({center:[center.lon,center.lat],zoom:view.zoom}); map.triggerRepaint();
      }catch(e){ fail(e); return; }
      timer=setTimeout(()=>finish(true),SNAP_TIMEOUT);
      return;
    }
    if(reuse.on) dropReuse();
    div=document.createElement('div');
    div.className='ml-offscreen';
    div.style.cssText=`position:fixed;left:-20000px;top:0;width:${cssW}px;height:${cssH}px;pointer-events:none`;
    document.body.appendChild(div);
    try{
      map=new maplibre.lib!.Map({container:div,style:snapStyle(pr,view,opts),center:[center.lon,center.lat],zoom:view.zoom,
        pixelRatio:pr,interactive:false,preserveDrawingBuffer:true,fadeDuration:0,attributionControl:false,renderWorldCopies:false,maxCanvasSize:[8192,8192]});
    }catch(e){ fail(e); return; }
    reuseStats.created++;
    if(reuse.on){ reuse.map=map; reuse.div=div; reuse.key=rkey; }
    map.on('styleimagemissing',(e: {id: string})=>onImageMissing(map,e));
    map.on('webglcontextlost',()=>fail(new Error('contexte WebGL perdu (mémoire graphique saturée) : réessayez')));
    // Erreurs de rendu (pas celles d'une tuile ou d'une source : « idle » ou le délai tranchent)
    map.on('error',(e: Json)=>{ const m=e?.error?.message||''; if(!e?.sourceId && !e?.tile && /WebGL|context|shader/i.test(m)) fail(e.error); });
    map.once('idle',()=>finish(false));
    timer=setTimeout(()=>finish(true),SNAP_TIMEOUT);
  }));
}
// ---------- Carte conservée entre deux rendus (Variantes, #127) ----------
/** Tant que la session est ouverte, une seule carte hors écran sert à tous les rendus de même taille (setStyle entre deux variantes) :
 *  pas de nouveau contexte WebGL ni de tuiles rechargées. Fermée, la carte est détruite. */
const reuse: {on: boolean; map: Json; div: HTMLElement | null; key: string}={on:false,map:null,div:null,key:''};
const reuseStats={created:0,reused:0};
function dropReuse(){ try{ reuse.map?.remove(); }catch(_){} reuse.div?.remove(); reuse.map=null; reuse.div=null; reuse.key=''; }
/** Ouvre ou ferme la session de réutilisation ; renvoie le décompte (cartes créées, rendus réutilisés) depuis l'ouverture */
function mlReuse(on: boolean){
  if(on){ reuseStats.created=0; reuseStats.reused=0; reuse.on=true; return {...reuseStats}; }
  reuse.on=false; const r={...reuseStats}; gpuQueue(async()=>{ dropReuse(); }); return r;
}
/** Rendu MapLibre hors écran à pleine résolution pour l'export.
 *  Au-delà du côté maximal d'un canevas WebGL (glMax : 4096 px sur la plupart des mobiles), la carte serait rendue
 *  en basse définition puis agrandie : elle est alors rendue en tuiles (même zoom, centres décalés en Mercator),
 *  chacune débordant un peu sur ses voisines (pas d'effet de bord sur les traits), puis recollées sans raccord. */
/** Carte hors écran du lieu (sans la dessiner) : fn(map) une fois les tuiles chargées, pour en lire les éléments
 *  (pistes du prompt). Même file d'attente que les rendus d'export ; tuiles OpenFreeMap (déjà autorisées). */
async function mlQuery<T>(view: MapView, fn: (map: Json)=>T, w=900, h=900): Promise<T | undefined> {
  let out: T | undefined; await mlSnapshot(w,h,1,view.center,view,(_cv,map)=>{ out=fn(map); }); return out;
}
async function renderMaplibreOffscreen(wPx: number,hPx: number,view: MapView=doc.places,opts?: SnapOpts){
  const pr=wPx/REF_W;
  if(view.pitch) return renderTilted(wPx,hPx,view,(w,h,v)=>renderFlat(w,h,v,pr,opts));   // perspective (#187, lot 13)
  return renderFlat(wPx,hPx,view,pr,opts);
}
async function renderFlat(wPx: number,hPx: number,view: MapView,pr: number,opts?: SnapOpts){
  if(!view.bearing) return renderUpright(wPx,hPx,view,pr,opts);
  // Carte tournée (#187) : carte nord en haut sur l'emprise du cadre tourné (même échelle), puis tournée dans le cadre
  const e=rotExtent(wPx/2,hPx/2,view.bearing), W2=Math.ceil(2*e.hw)+2, H2=Math.ceil(2*e.hh)+2;
  const up=await renderUpright(W2,H2,{...view,bearing:0},pr,opts);
  const out=document.createElement('canvas'); out.width=wPx; out.height=hPx; const o=out.getContext('2d')!;
  o.translate(wPx/2,hPx/2); o.rotate(-view.bearing*D2R); o.drawImage(up.canvas,-W2/2,-H2/2);
  up.canvas.width=up.canvas.height=0;
  return {canvas:out,warn:up.warn};
}
/** Carte nord en haut de wPx × hPx px, à pr px de sortie par px CSS (largeur de référence REF_W en px CSS = largeur du cadre) */
async function renderUpright(wPx: number,hPx: number,view: MapView,pr: number,opts?: SnapOpts){
  const out=document.createElement('canvas'); out.width=wPx; out.height=hPx; const o=out.getContext('2d')!;
  const max=glMax(), B=Math.ceil(8*pr), nx=Math.ceil(wPx/(max-2*B-4*pr)), ny=Math.ceil(hPx/(max-2*B-4*pr));
  if(nx*ny===1){   // cas courant (A4) : une seule carte, étirée au pixel près
    const warn=await mlSnapshot(Math.round(wPx/pr),Math.round(hPx/pr),pr,view.center,view,c=>o.drawImage(c,0,0,wPx,hPx),opts);
    return {canvas:out,warn};
  }
  const ws=512*2**view.zoom, cx=mercX(view.center.lon,ws), cy=mercY(view.center.lat,ws);
  let warn=false;
  try{
    for(let j=0;j<ny;j++) for(let i=0;i<nx;i++){
      const x0=Math.round(i*wPx/nx), x1=Math.round((i+1)*wPx/nx), y0=Math.round(j*hPx/ny), y1=Math.round((j+1)*hPx/ny);
      const cw=Math.ceil((x1-x0+2*B)/pr), ch=Math.ceil((y1-y0+2*B)/pr);   // taille CSS entière de la tuile (débord compris)
      const mx=(x0+x1)/2, my=(y0+y1)/2;                                    // centre de la tuile (px de sortie)
      const center={lon:unmercX(cx+(mx-wPx/2)/pr,ws), lat:unmercY(cy+(my-hPx/2)/pr,ws)};
      warn = await mlSnapshot(cw,ch,pr,center,view,c=>{
        o.save(); o.beginPath(); o.rect(x0,y0,x1-x0,y1-y0); o.clip();
        o.drawImage(c,0,0,c.width,c.height,mx-cw*pr/2,my-ch*pr/2,cw*pr,ch*pr); o.restore();
      },opts) || warn;
    }
  }catch(e){ out.width=out.height=0; throw e; }
  return {canvas:out,warn};
}

return {mlLabels, stitch, normalizeElements, parseOsm, vecCache, VEC_CACHE_MAX, VEC_CELL, drawVectors, checkDataBanner, patTile, hatchTile, buildStyle, loadMaplibre, initMaplibre, mlKeepAlive, mlUpdateView, mlRestyle, renderMaplibreOffscreen, setGlMaxTest, mlQuery, mlReuse};
})();
const {mlLabels, stitch, parseOsm, checkDataBanner, buildStyle, loadMaplibre, initMaplibre, mlKeepAlive, mlUpdateView, mlRestyle, renderMaplibreOffscreen, setGlMaxTest, mlQuery, mlReuse} = ENGINES;


export {mlRefreshLabels, mlLive, mlLabels, toneLive, mlQuery, mlReuse, buildStyle, checkDataBanner, drawVectors, hatchTile, initMaplibre, loadMaplibre, mlKeepAlive, mlRestyle, mlUpdateView, mlZoom, parseOsm, patTile, renderMaplibreOffscreen, setGlMaxTest, stitch, VEC_CACHE_MAX, vecCache};