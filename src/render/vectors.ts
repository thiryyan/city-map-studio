/* City Map Studio — Tracé des vecteurs du moteur Fichier et effets de tracé (extrait de map/engines.ts, #119).
 * Dans le noyau de rendu : le même code trace l'aperçu, l'export et, dans un Worker, l'export hors du fil principal. */
import {drawTilted} from './tilt.js';
import {mapColors} from './night-city.js';
import {REF_W, ROADS, WATERWAY_W} from '../content/config.js';
import {LAYER_ORDER} from '../content/enums.js';
import {capJoin, tracedRoads} from './trace.js';
import {extraColors, layerColors, toned, treatmentOf} from './layer-paint.js';
import {bucketOf, DEFAULT_HEIGHT, SHADOW_BUCKETS, SHADOW_SHADE, SHADOW_STEPS, shadowVector} from './shadows.js';
import {doc} from '../core/scene.js';
import {D2R, focusRadius, merc, project, type Rect, rotExtent, worldSize, zoomFactor} from '../core/geo/geo.js';
import {lum, mix, shade, tint} from '../core/color.js';
import {context2d, createCanvas} from '../core/canvas.js';
import type {Feature, OsmData} from '../core/osm-types.js';
import type {Ctx, MapView} from './poster-types.js';

/** Cache des tracés : des Path2D par classe, en pixels « monde » relatifs au centre des données, pour une taille
 *  de monde S donnée (zoom et largeur du cadre). Pendant un déplacement, seule la translation change : les
 *  géométries ne sont plus reprojetées à chaque image. Reconstruit si S ou les données changent ; quelques tailles
 *  sont gardées (aperçu, seconde vue, export) pour ne pas reconstruire à chaque alternance.
 *  Les classes nombreuses (bâtiments, voies) sont regroupées par carreau de VEC_CELL px : seuls les carreaux
 *  visibles sont tracés, comme l'élagage objet par objet d'avant. */
/** Tracés en cache pour une taille de monde (vecPaths) */
export type Cell = {bb: number[]; path: Path2D};
export type Paths = {ox: number; oy: number; parks: Cell[]; water: Cell[]; waterLines: [string, Cell[]][]; buildings: Cell[]; rails: Cell[];
  transit: {tun: Cell[]; open: Cell[]}; nature: Cell[]; ferries: Cell[]; shadows: Cell[][]; roads: Record<string, {tun: Cell[]; open: Cell[]; bri: Cell[]}>};
export const vecCache=new WeakMap<OsmData, Map<string, Paths>>(), VEC_CACHE_MAX=3, VEC_CELL=256;
export function vecPaths(data: OsmData,S: number): Paths {
  let byS=vecCache.get(data); if(!byS){ byS=new Map(); vecCache.set(data,byS); }
  const key=S.toPrecision(12); let P=byS.get(key);
  if(P){ byS.delete(key); byS.set(key,P); return P; }   // le plus récent en dernier
  const e=data.extent, ox=e?(e.w+e.e)/2:0, oy=e?merc((e.s+e.n)/2):0, kx=S/360, ky=S/(2*Math.PI);
  const trace=(path: Path2D,ring: number[][],close: boolean)=>{ for(let i=0;i<ring.length;i++){ const q=ring[i], x=(q[0]-ox)*kx, y=(oy-q[1])*ky; i?path.lineTo(x,y):path.moveTo(x,y); } if(close) path.closePath(); };
  // regroupement par carreau (case de la grille contenant le coin bas-gauche de l'objet) ; bb du carreau = union des bb
  const cw=VEC_CELL/kx, ch=VEC_CELL/ky;
  const merged=(arr: Feature[],close: boolean)=>{ const cells=new Map<string, Cell>();
    for(const f of arr){ const id=Math.floor(f.bb[0]/cw)+':'+Math.floor(f.bb[1]/ch); let cell=cells.get(id);
      if(!cell) cells.set(id,cell={bb:[...f.bb],path:new Path2D()});
      else { const b=cell.bb; if(f.bb[0]<b[0])b[0]=f.bb[0]; if(f.bb[1]<b[1])b[1]=f.bb[1]; if(f.bb[2]>b[2])b[2]=f.bb[2]; if(f.bb[3]>b[3])b[3]=f.bb[3]; }
      trace(cell.path,f.rings[0],close); }
    return [...cells.values()]; };
  // surfaces remplies feature par feature (règle evenodd propre à chaque objet : îles, clairières) ; bb gardé pour l'élagage
  const each=(arr: Feature[])=>arr.map(f=>{ const path=new Path2D(); for(const rg of f.rings) trace(path,rg,true); return {bb:f.bb,path}; });
  P={ox,oy,
    parks:each(data.parks), water:each(data.water),
    waterLines:Object.keys(WATERWAY_W).map(cls=>[cls,merged(data.waterLines.filter(f=>f.cls===cls),false)]),
    buildings:merged(data.buildings,true), rails:merged(data.rails,false),
    // #187, lot 4 : métro et tramway (tunnels à part), nature, ferries ; ponts à part des autres tronçons (soulignés à la demande)
    transit:{tun:merged((data.transit||[]).filter(f=>f.tunnel),false),open:merged((data.transit||[]).filter(f=>!f.tunnel),false)},
    nature:each(data.nature||[]), ferries:merged(data.ferries||[],false),
    shadows:SHADOW_BUCKETS.map((_,i)=>merged(data.buildings.filter(f=>bucketOf(f.h??DEFAULT_HEIGHT)===i),true)),   // emprises par tranche de hauteur (#187, lot 5)
    roads:Object.fromEntries(ROADS.map(([cls])=>[cls,{tun:merged(data.roads[cls].filter(f=>f.tunnel),false),
      open:merged(data.roads[cls].filter(f=>!f.tunnel&&!f.bridge),false),bri:merged(data.roads[cls].filter(f=>!f.tunnel&&f.bridge),false)}]))};
  byS.set(key,P); if(byS.size>VEC_CACHE_MAX) byS.delete(byS.keys().next().value as string);
  return P;
}
/** Vecteurs du moteur Fichier dans le cadre r, pour une vue {center, zoom} (par défaut la vue éditée) */
export function drawVectors(ctx: Ctx, r: Rect, data: OsmData, view: MapView=doc.places, mask?: 'water' | 'lights' | 'foil', ext?: {hw: number; hh: number}){
  if(view.pitch){   // perspective (#187, lot 13) : à plat sur l'emprise agrandie, puis bascule ligne à ligne, à la résolution du dessin
    const t=ctx.getTransform(), k=Math.hypot(t.a,t.b)||1, out=drawTilted(Math.max(1,Math.round(r.w*k)),Math.max(1,Math.round(r.h*k)),r.w,r.h,view,(x,rr,v,e)=>drawVectors(x as unknown as Ctx,rr,data,v,mask,e));
    ctx.drawImage(out as CanvasImageSource,r.x,r.y,r.w,r.h); out.width=out.height=0; return;
  }
  const e=ext||{hw:r.w/2,hh:r.h/2};
  if(view.bearing){   // carte tournée (#187) : le canevas tourne autour du centre du cadre, la carte se trace nord en haut sur l'emprise du cadre tourné
    const cx=r.x+r.w/2, cy=r.y+r.h/2;
    ctx.save(); ctx.translate(cx,cy); ctx.rotate(-view.bearing*D2R); ctx.translate(-cx,-cy);
    drawUpright(ctx,r,data,{...view,bearing:0},mask,rotExtent(e.hw,e.hh,view.bearing));
    ctx.restore(); return;
  }
  drawUpright(ctx,r,data,view,mask,e);
}
/** Vecteurs nord en haut ; ext : demi-emprise visible (px) autour du centre du cadre (plus grande que le cadre quand il est tourné) */
function drawUpright(ctx: Ctx, r: Rect, data: OsmData, view: MapView, mask: 'water' | 'lights' | 'foil' | undefined, ext: {hw: number; hh: number}){
  const c=layerColors(mapColors(),doc.style.layerTone), S=worldSize(r.w,view.zoom), cx=r.x+r.w/2, cy=r.y+r.h/2, lon0=view.center.lon, m0=merc(view.center.lat);
  const kx=S/360, ky=S/(2*Math.PI);
  const k=r.w/REF_W*doc.style.stroke*zoomFactor(view.zoom);
  const P=vecPaths(data,S), tx=cx+(P.ox-lon0)*kx, ty=cy+(m0-P.oy)*ky;   // position de l'origine du cache dans le cadre
  // fenêtre visible en coordonnées (lon, merc) pour l'élagage des surfaces
  const vx0=lon0-ext.hw/kx, vx1=lon0+ext.hw/kx, vy0=m0-ext.hh/ky, vy1=m0+ext.hh/ky;
  const vis=(f: Cell)=>!(f.bb[2]<vx0||f.bb[0]>vx1||f.bb[3]<vy0||f.bb[1]>vy1);
  // carreaux visibles réunis en un seul tracé : un croisement entre deux carreaux n'est pas peint deux fois (passes transparentes)
  const visPath=(cells: Cell[])=>{ const path=new Path2D(); for(const f of cells) if(vis(f)) path.addPath(f.path); return path; };
  const strokeCells=(cells: Cell[])=>ctx.stroke(visPath(cells));
  /** Tronçons en tunnel (#187, lot 4) : estompés (rendu d'avant), en pointillés ou masqués ; a : opacité de la passe */
  const tunnels=(cells: Cell[],a: number)=>{ if(!cells.length || TUN==='hidden') return;
    if(TUN==='faded'){ ctx.globalAlpha=0.4*a; strokeCells(cells); return; }
    ctx.save(); ctx.globalAlpha=a; ctx.setLineDash(TUNNEL_DASH.map(x=>x*k)); ctx.lineCap='butt'; strokeCells(cells); ctx.restore(); };
  const fx=doc.style.effects||{}, scale=r.w/REF_W, wk=k/doc.style.stroke*doc.style.waterScale;
  const RD=tracedRoads(doc.style.trace), CJ=capJoin(doc.style.trace?.cap);   // hiérarchie du tracé (#187)
  const TUN=doc.style.trace?.tunnels||'faded', BRI=!!doc.style.trace?.bridges, ly=doc.style.layers;   // ponts et tunnels (#187, lot 4)
  if(mask==='water' || mask==='lights'){   // masque d'effet (#169) : mêmes tracés et mêmes emprises, tout en blanc sur le noir de la terre
    ctx.save(); ctx.translate(tx,ty); ctx.lineCap='round'; ctx.lineJoin='round'; ctx.fillStyle='#fff'; ctx.strokeStyle='#fff';
    if(mask==='water'){
      for(const [cls,cells] of P.waterLines){ ctx.lineWidth=WATERWAY_W[cls]*wk; strokeCells(cells); }
      for(const f of P.water) if(vis(f)) ctx.fill(f.path,'evenodd');
    } else {
      if(data.buildings.length) ctx.fill(visPath(P.buildings));
      ctx.lineCap=CJ.cap; ctx.lineJoin=CJ.join;
      for(const [cls,w] of RD){ if(!data.roads[cls].length) continue; ctx.lineWidth=w*k; strokeCells([...P.roads[cls].open,...P.roads[cls].bri]); if(TUN!=='hidden') strokeCells(P.roads[cls].tun); }
    }
    ctx.restore(); return;
  }
  /** Motif fixé au cadre, pas aux données (pas N en px) */
  const pattern=(kind: string,N: number,a: string,b: string)=>{ const tile=patTile(kind,N*2,a,b), pat=ctx.createPattern(tile,'repeat')!;
    pat.setTransform(new DOMMatrix().translate(r.x-tx,r.y-ty).scale(N/tile.width)); return pat; };
  const waterPaint = fx.hatch ? pattern('hatch',FX_HATCH*scale,c.water,c.land) : c.water;
  ctx.save(); ctx.translate(tx,ty);
  ctx.lineCap='round'; ctx.lineJoin='round';
  if(fx.waterlines){   // lignes d'eau : contours parallèles autour des rives, du plus lointain au plus proche
    const g=WL_GAP*scale, lw=WL_W*scale, ink=fxInk(c.water,0.32), wp=visPath(P.water);
    for(let i=WL_N;i>=1;i--){
      const ring=(w: number)=>{ ctx.lineWidth=w; ctx.stroke(wp); for(const [cls,cells] of P.waterLines){ ctx.lineWidth=WATERWAY_W[cls]*wk+w; strokeCells(cells); } };
      ctx.strokeStyle=ink; ctx.globalAlpha=wlAlpha(i); ring(2*i*g);
      ctx.strokeStyle=c.land; ctx.globalAlpha=1; ring(2*i*g-2*lw);
    }
  }
  const tParks=treatmentOf(fx,'parks'), tWater=treatmentOf(fx,'water');   // traitement de chaque calque (#187) : le contour l'emporte sur le motif
  const cx2=extraColors(mapColors(),doc.style.layerTone,h=>fxInk(h,TRANSIT_INK));
  /** Aquarelle (#187, lot 7) : deux passes de lavis décalées, auréole le long des bords, granulation */
  const wash=(cells: Cell[],color: string)=>{ const vc=cells.filter(vis); if(!vc.length) return;
    ctx.save(); ctx.fillStyle=color; ctx.globalAlpha=WASH_ALPHA;
    for(const [dx,dy] of [[0,0],[WASH_OFF[0]!*k,WASH_OFF[1]!*k]]){ ctx.save(); ctx.translate(dx!,dy!); for(const f of vc) ctx.fill(f.path,'evenodd'); ctx.restore(); }
    ctx.globalAlpha=AURA_ALPHA; ctx.strokeStyle=fxInk(color,AURA_INK); ctx.lineWidth=AURA_W*k; for(const f of vc) ctx.stroke(f.path);
    ctx.globalAlpha=1; ctx.fillStyle=pattern('grain',FX_GRAIN*scale,color,c.land); for(const f of vc) ctx.fill(f.path,'evenodd');
    ctx.restore(); };
  const drawParks=()=>{
  if(ly.nature && P.nature.length){ ctx.fillStyle=cx2.nature; for(const f of P.nature) if(vis(f)) ctx.fill(f.path,'evenodd'); }   // sous les parcs
  if(doc.style.layers.parks){
    if(tParks==='outline'){ ctx.strokeStyle=c.park; ctx.lineWidth=PARK_OUTLINE_W*k; for(const f of P.parks) if(vis(f)) ctx.stroke(f.path); }
    else if(tParks==='solid' && fx.watercolor) wash(P.parks,c.park);
    else { ctx.fillStyle=tParks==='hatch' ? pattern('cross',FX_CROSS*scale,c.park,c.land) : c.park; for(const f of P.parks) if(vis(f)) ctx.fill(f.path,'evenodd'); }
  }
  };
  const coast=doc.style.coast, cw=fx.riso ? 0 : (coast?.width||0)*COAST_W*k, coastInk=fxInk(c.water,COAST_INK);   // ligne de côte (#187, lot 8)
  const drawWater=()=>{
    if(cw>0 && coast.double && tWater!=='outline'){   // second filet, côté rive : trait, jour à la couleur de la terre, puis l'eau par-dessus
      ctx.save(); ctx.strokeStyle=coastInk; ctx.lineWidth=2*(COAST_GAP*k+cw)+cw; for(const f of P.water) if(vis(f)) ctx.stroke(f.path);
      ctx.strokeStyle=c.land; ctx.lineWidth=2*COAST_GAP*k+cw; for(const f of P.water) if(vis(f)) ctx.stroke(f.path); ctx.restore(); }
    ctx.strokeStyle=c.water;
    for(const [cls,cells] of P.waterLines){ ctx.lineWidth=WATERWAY_W[cls]*wk; strokeCells(cells); }
    if(tWater==='outline'){ ctx.save(); ctx.strokeStyle=fxInk(c.water,WATER_OUTLINE_INK); ctx.lineWidth=WATER_OUTLINE_W*k; for(const f of P.water) if(vis(f)) ctx.stroke(f.path); ctx.restore(); }   // rives à l'encre de l'eau, lisibles sur la terre
    else if(tWater==='solid' && fx.watercolor && !fx.riso) wash(P.water,c.water);   // aquarelle : sauf avec le riso, qui imprime l'eau à part
    else { ctx.fillStyle=waterPaint; for(const f of P.water) if(vis(f)) ctx.fill(f.path,'evenodd'); }
    if(cw>0 && tWater!=='outline'){ ctx.save(); ctx.strokeStyle=coastInk; ctx.lineWidth=cw; for(const f of P.water) if(vis(f)) ctx.stroke(f.path); ctx.restore(); }   // trait de rive
  };
  const G: Record<(typeof LAYER_ORDER)[number],()=>void>={parks:drawParks,water:()=>{}, buildings:()=>{}, rail:()=>{}, roads:()=>{}};
  G.water=()=>{
  if(!fx.riso) drawWater();
  if(ly.ferry && P.ferries.length){   // lignes de ferry : tirets à l'encre de l'eau, sur l'eau
    ctx.save(); ctx.strokeStyle=toned(fxInk(mapColors().water,FERRY_INK),c.land,doc.style.layerTone?.ferry); ctx.lineWidth=FERRY_W*k;
    ctx.setLineDash(FERRY_DASH.map(x=>x*k)); ctx.lineCap='butt'; strokeCells(P.ferries); ctx.restore();
  }
  };
  G.buildings=()=>{
  if(fx.shadows && doc.style.layers.buildings && data.buildings.length){   // ombres portées (#187, lot 5) : emprise balayée vers le bout de l'ombre
    const sh=doc.style.shadow||{dir:135,length:1}; ctx.save(); ctx.fillStyle=shade(c.land,SHADOW_SHADE);
    SHADOW_BUCKETS.forEach(([,,h],b)=>{ const cells=P.shadows[b]!; if(!cells.length) return; const v=shadowVector(h,sh.dir,sh.length,S,view.center.lat), path=visPath(cells);
      for(let i=1;i<=SHADOW_STEPS;i++){ ctx.save(); ctx.translate(v.dx*i/SHADOW_STEPS,v.dy*i/SHADOW_STEPS); ctx.fill(path); ctx.restore(); } });
    ctx.restore();
  }
  if(doc.style.layers.buildings && data.buildings.length){
    if(fx.outline){ ctx.save(); ctx.strokeStyle=toned(c.roadMinor,c.land,doc.style.layerTone?.buildings); ctx.lineWidth=OUTLINE_W*k; ctx.globalAlpha=0.8; strokeCells(P.buildings); ctx.restore(); }
    else { ctx.fillStyle=fx.dots ? pattern('dots',FX_DOTS*scale,c.building,c.land) : c.building; ctx.fill(visPath(P.buildings)); }
  }
  };
  G.rail=()=>{
  if(doc.style.layers.rail && data.rails.length){
    ctx.strokeStyle=c.rail; ctx.lineWidth=0.8*k; ctx.setLineDash([3*k,2*k]); ctx.lineCap='butt';
    strokeCells(P.rails); ctx.setLineDash([]); ctx.lineCap='round';
  }
  if(ly.transit && (P.transit.open.length || P.transit.tun.length)){   // métro et tramway : trait plein et fin à la teinte des voies ferrées
    ctx.save(); ctx.strokeStyle=cx2.transit; ctx.lineWidth=TRANSIT_W*k; strokeCells(P.transit.open);
    tunnels(P.transit.tun,1); ctx.restore();
  }
  };
  const roads=(color: string | null,wMul: number,passes: number[][],deco=false)=>{
    ctx.lineCap=CJ.cap; ctx.lineJoin=CJ.join;
    const lift=deco&&BRI;   // ponts soulignés : tracés après toutes les rues, entre deux filets
    for(const [cls,w,col] of RD){
      if(!data.roads[cls].length) continue;
      const R=P.roads[cls]; ctx.strokeStyle=color||c[col];
      for(const [dx,dy,a,wf] of passes){
        ctx.save(); ctx.translate(dx,dy); ctx.lineWidth=w*k*wf*wMul;
        tunnels(R.tun,a);
        ctx.globalAlpha=a; strokeCells(lift ? R.open : [...R.open,...R.bri]);
        ctx.restore();
      }
    }
    if(lift) for(const [cls,w,col] of RD){
      const R=P.roads[cls]; if(!R.bri.length) continue;
      for(const [dx,dy,a,wf] of passes){
        ctx.save(); ctx.translate(dx,dy); ctx.globalAlpha=a;
        ctx.strokeStyle=fxInk(c.land,BRIDGE_INK); ctx.lineWidth=w*k*wf*wMul+2*(BRIDGE_GAP+BRIDGE_EDGE)*k; strokeCells(R.bri);   // filets
        ctx.strokeStyle=c.land; ctx.lineWidth=w*k*wf*wMul+2*BRIDGE_GAP*k; strokeCells(R.bri);   // jour entre filets et chaussée
        ctx.strokeStyle=color||c[col]; ctx.lineWidth=w*k*wf*wMul; strokeCells(R.bri);
        ctx.restore();
      }
    }
    ctx.lineCap='round'; ctx.lineJoin='round';
  };
  G.roads=()=>{
  if(fx.glow || fx.night) for(const [wf,a] of GLOW) roads(null,wf,[[0,0,a,1]]);   // lueur : halos larges et pâles sous les rues ; ville la nuit (#187, lot 16) : réverbères
  const passes = fx.pencil ? PENCIL.map(([dx,dy])=>[dx*k,dy*k,PENCIL_ALPHA,PENCIL_W]) : [[0,0,1,1]];
  roads(null,1,passes,true);
  if(fx.quarter){   // quartier en relief : rues du rayon autour du repère, à la couleur du repère
    const q=project(view.marker.lat,view.marker.lon,r,view);
    ctx.save(); ctx.beginPath(); ctx.arc(q.x-tx,q.y-ty,focusRadius(r.w),0,7); ctx.clip(); roads(c.marker,QUARTER_W,passes); ctx.restore();
  }
  };
  for(const g of doc.style.layerOrder||LAYER_ORDER) G[g]();   // ordre des calques (#187, lot 9), du dessous vers le dessus
  if(fx.riso){   // surimpression : l'eau, imprimée comme une plaque à part, décalée et fondue sur le reste
    ctx.save(); ctx.translate(RISO[0]*scale,RISO[1]*scale); ctx.globalCompositeOperation=lum(c.land)<0.3?'screen':'multiply'; ctx.globalAlpha=RISO_ALPHA;
    drawWater(); ctx.restore();
  }
  ctx.restore();
}

// ---------- Effets de tracé (communs aux deux moteurs, aperçu et export) ----------
// Toutes les mesures sont en px pour un cadre de 800 px (REF_W) puis mises à l'échelle du cadre : même rendu à toute taille.
/** Ligne de côte (#187, lot 8), × k : trait de base (× l'épaisseur réglée), encre de l'eau, jour et second trait du double trait */
export const COAST_W=0.8, COAST_INK=0.45, COAST_GAP=1.2;
export const FX_HATCH=6, FX_DOTS=5, FX_CROSS=7;  // pas des motifs : eau hachurée, bâtiments pointillés, parcs hachurés
/** Aquarelle (#187, lot 7), × k sauf mention : deux passes de lavis semi-transparentes (opacité), décalées (px pour 800) ; auréole le long
 *  des bords (épaisseur, encre, opacité) ; granulation (pas du motif, px pour 800) */
export const WASH_ALPHA=0.5, WASH_OFF=[2.6,-1.8], AURA_W=1.1, AURA_INK=0.3, AURA_ALPHA=0.6, FX_GRAIN=9;
export const PENCIL=[[1.2,-0.9],[-0.9,1.0]];   // trait crayon : deux passes décalées (× k), transparentes
export const PENCIL_ALPHA=0.62, PENCIL_W=0.72, OUTLINE_W=0.35, WATER_OUTLINE_W=1.5, WATER_OUTLINE_INK=0.45, PARK_OUTLINE_W=0.7;
/** Ponts et tunnels, calques du lot 4 (#187), × k : ponts soulignés de deux filets (jour à la couleur de la terre, filet, encre),
 *  tirets des tunnels ; métro et tramway (épaisseur, encre de la teinte des voies ferrées) ; ferries (épaisseur, tirets, encre de l'eau) */
export const BRIDGE_GAP=0.9, BRIDGE_EDGE=0.6, BRIDGE_INK=0.55, TUNNEL_DASH=[2.2,1.6], TRANSIT_W=1, TRANSIT_INK=0.35, FERRY_W=0.9, FERRY_DASH=[2.5,2], FERRY_INK=0.4;
export const GLOW=[[6,0.07],[3.4,0.12],[2,0.2]];  // lueur : [largeur (× trait), opacité] des halos, du plus large au plus serré
export const WL_N=5, WL_GAP=2.4, WL_W=0.45;       // lignes d'eau : nombre, pas et épaisseur
export const wlAlpha=(i: number)=>0.85*(1-(i-1)/WL_N);      // opacité de la ligne de rang i (1 : la plus proche de la rive)
export const RISO=[2.6,-1.6], RISO_ALPHA=0.9;     // surimpression : décalage de la plaque « eau », opacité
export const QUARTER_W=1.25;                      // quartier en relief : rues un peu plus épaisses
/** Encre d'un effet : la teinte assombrie sur papier clair, éclaircie sur papier sombre */
export const fxInk=(hex: string,f: number)=>lum(mapColors().land)<0.3 ? tint(hex,f) : shade(hex,f);
/** Tuile de motif opaque, sans couture : 'hatch' (eau, traits à 45°), 'dots' (bâtiments), 'cross' (parcs, hachures croisées).
 *  a : couleur de l'élément (son encre en est tirée), b : fond (eau et bâtiments sur la terre, parcs sur leur couleur). */
export function patTile(kind: string, T: number, a: string, b: string){
  T=Math.max(2,Math.round(T)); const cv=createCanvas(T,T), c=context2d(cv);
  if(kind==='hatch'){
    c.fillStyle=b; c.fillRect(0,0,T,T); c.strokeStyle=shade(a,0.28); c.lineWidth=T*(lum(a)<0.05?0.16:0.3); c.lineCap='square';   // eau très sombre (Encre) : traits plus fins
    c.beginPath(); for(const o of [-T,0,T]){ c.moveTo(o,T); c.lineTo(o+T,0); } c.stroke();
  } else if(kind==='dots'){
    c.fillStyle=mix(a,b,0.55); c.fillRect(0,0,T,T); c.fillStyle=fxInk(a,0.3);
    for(const [x,y] of [[0.25,0.25],[0.75,0.75]]){ c.beginPath(); c.arc(x*T,y*T,T*0.17,0,7); c.fill(); }
  } else if(kind==='grain'){   // granulation de l'aquarelle : grain de pigment semé (pseudo-aléatoire fixe), fond transparent
    let seed=0x2545F491; const rnd=()=>((seed=Math.imul(seed^(seed>>>15),0x2c1b3c6d)^(seed<<7))>>>0)/4294967296;
    c.fillStyle=fxInk(a,0.35); const n=Math.round(T*T*0.09), s=Math.max(1,T/18);
    for(let i=0;i<n;i++){ c.globalAlpha=0.15+0.3*rnd(); c.fillRect(Math.floor(rnd()*T),Math.floor(rnd()*T),s,s); }
    c.globalAlpha=1;
  } else {
    c.fillStyle=a; c.fillRect(0,0,T,T); c.strokeStyle=fxInk(a,0.22); c.lineWidth=T*0.09; c.lineCap='square';
    c.beginPath(); for(const o of [-T,0,T]){ c.moveTo(o,T); c.lineTo(o+T,0); c.moveTo(o,0); c.lineTo(o+T,T); } c.stroke();
  }
  return cv;
}
/** Tuile de hachures de l'eau (conservée pour les tests et la console) */
export const hatchTile=(T: number,water: string,land: string)=>patTile('hatch',T,water,land);
