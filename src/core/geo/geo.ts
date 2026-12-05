/* City Map Studio — Projection de Mercator et géométrie des gabarits.
 * Module TypeScript (#103), importé par src/app/main.ts ; réuni en un seul script par le build (scripts/build.mjs). */
import type {Ctx2D} from '../canvas.js';
import {CANVAS_MAX_PX, EXPORT_MAX_DPI, FORMATS, REF_W} from '../../content/config.js';
import {doc, ui} from '../scene.js';
/** État de l'affiche (src/core/doc/state.ts) */
/** Rectangle en pixels ; une carte peut avoir une forme (cercle, cœur, arche) */
export interface Rect { x: number; y: number; w: number; h: number; shape?: string | null; circle?: boolean; fade?: boolean }
export interface LatLon { lat: number; lon: number }
/** Vue de carte : centre et zoom de référence (cadre de REF_W px) */
/** `pitch` (#187, lot 13) : perspective en degrés (0 : à plat), caméra de MapLibre */
/** Vue d'une carte ; `bearing` (#187) : orientation en degrés, la direction de la boussole placée en haut (90 : l'est en haut), comme MapLibre */
export interface View { center: LatLon; zoom: number; bearing?: number; pitch?: number }
/** Zone du cartouche */
export interface TextArea { cx: number; maxW: number; y0: number; avail: number; mode: 'top' | 'bottom' | 'center'; x?: number; w?: number }
/** Géométrie d'un gabarit (voir geom) */
export interface Geom {
  m: number; U: number; land: boolean; lay: string;
  map: Rect; places: {rect: Rect, view: View & {marker: LatLon}, main?: boolean}[];
  illus?: Rect; mix?: string; swap?: boolean; textArea?: Rect; band?: {y: number, h: number};
  sky?: Rect; text?: TextArea; box?: Rect; rects?: Rect[]; title?: {y: number}; labels?: number[]; aux?: Record<string, Rect>;
}
export interface ExportSpec { key: string; name: string; dpi: number; W: number; H: number; mm: [number, number] }

// Fonctions de projection, de format et de géométrie des gabarits (testées seules : tests/node/geo.test.ts).
const GEO = Object.freeze((() => {
// ---------- Mathématiques ----------
const D2R = Math.PI/180;
const merc = (lat: number): number => Math.log(Math.tan(Math.PI/4 + lat*D2R/2));
const imerc = (m: number): number => (2*Math.atan(Math.exp(m)) - Math.PI/2)/D2R;
const clamp = (v: number, a: number, b: number): number =>Math.max(a,Math.min(b,v));
const zoomFactor = (z: number): number => clamp(Math.pow(2,(z-14)*0.5),0.5,2);
function worldSize(rectW: number, z: number): number {return 512*Math.pow(2,z)*rectW/REF_W}
/** Décalage à l'écran (dx, dy) d'un décalage du plan de Mercator non tourné, pour une orientation de b degrés (rotation de −b) */
function rot(dx: number, dy: number, b: number): {x: number, y: number} {
  if(!b) return {x:dx, y:dy};
  const c=Math.cos(b*D2R), s=Math.sin(b*D2R); return {x:dx*c+dy*s, y:-dx*s+dy*c};
}
/** Inverse de rot : décalage du plan non tourné d'un décalage à l'écran (gestes de déplacement) */
function unrot(dx: number, dy: number, b: number): {x: number, y: number} {
  if(!b) return {x:dx, y:dy};
  const c=Math.cos(b*D2R), s=Math.sin(b*D2R); return {x:dx*c-dy*s, y:dx*s+dy*c};
}
/** Demi-largeur et demi-hauteur de l'emprise d'un cadre tourné de b degrés */
function rotExtent(hw: number, hh: number, b: number): {hw: number, hh: number} {
  if(!b) return {hw, hh};
  const c=Math.abs(Math.cos(b*D2R)), s=Math.abs(Math.sin(b*D2R)); return {hw:hw*c+hh*s, hh:hw*s+hh*c};
}
/** Perspective (#187, lot 13) : caméra de MapLibre (champ vertical de 36,87°, caméra à 1,5 × la hauteur du cadre de son centre) ;
 *  le plan de la carte bascule autour de l'horizontale du centre du cadre, le haut s'éloigne. tilt : décalage à plat → à l'écran */
const TILT_D = 1.5;
function tilt(dx: number, dy: number, p: number | undefined, h: number): {x: number, y: number} {
  if(!p) return {x:dx, y:dy};
  const s=Math.sin(p*D2R), D=TILT_D*h, z=D-dy*s;
  if(z<D*0.05) return {x:dx<0?-1e7:1e7, y:1e7};   // derrière la caméra : loin hors du cadre
  return {x:dx*D/z, y:dy*Math.cos(p*D2R)*D/z};
}
/** Inverse de tilt : décalage à plat d'un décalage à l'écran (clics, emprise) */
function untilt(x: number, y: number, p: number | undefined, h: number): {x: number, y: number} {
  if(!p) return {x, y};
  const s=Math.sin(p*D2R), c=Math.cos(p*D2R), D=TILT_D*h, dy=y*D/(D*c+y*s);
  return {x:x*(D-dy*s)/D, y:dy};
}
/** Emprise à plat d'un cadre de demi-taille (hw, hh) en perspective : demi-largeur (celle du haut, la plus grande), hauteur au-dessus
 *  et au-dessous du centre */
function tiltExtent(hw: number, hh: number, p: number | undefined): {hw: number, top: number, bot: number} {
  if(!p) return {hw, top:hh, bot:hh};
  const t=untilt(hw,-hh,p,2*hh), b=untilt(hw,hh,p,2*hh); return {hw:t.x, top:-t.y, bot:b.y};
}
function project(lat: number, lon: number, rect: Rect, view: View): {x: number, y: number} {
  const S = worldSize(rect.w, view.zoom);
  const r = rot((lon-view.center.lon)/360*S, -(merc(lat)-merc(view.center.lat))*S/(2*Math.PI), view.bearing||0), d = tilt(r.x, r.y, view.pitch, rect.h);
  return {x: rect.x + rect.w/2 + d.x, y: rect.y + rect.h/2 + d.y};
}
function unproject(px: number, py: number, rect: Rect, view: View): LatLon {
  const S = worldSize(rect.w, view.zoom), t = untilt(px - rect.x - rect.w/2, py - rect.y - rect.h/2, view.pitch, rect.h), d = unrot(t.x, t.y, view.bearing||0);
  const lon = view.center.lon + d.x/S*360;
  const m = merc(view.center.lat) - d.y*2*Math.PI/S;
  return {lat: imerc(m), lon};
}
function viewBounds(view: View, aspect: number, pad=0): {w: number, e: number, s: number, n: number} { // aspect = h/w du cadre ; vue tournée : emprise du cadre tourné
  const t = tiltExtent(REF_W/2, REF_W*aspect/2, view.pitch);   // perspective : l'emprise à plat, plus grande vers le haut (prise des deux côtés)
  const S = worldSize(REF_W, view.zoom), {hw, hh} = rotExtent(t.hw*(1+pad), Math.max(t.top, t.bot)*(1+pad), view.bearing||0);
  const m0 = merc(view.center.lat);
  return {w: view.center.lon - hw/S*360, e: view.center.lon + hw/S*360,
          s: imerc(m0 - hh*2*Math.PI/S), n: imerc(m0 + hh*2*Math.PI/S)};
}
function dms(v: number, pos: string, neg: string): string {
  const a=Math.abs(v); let d=Math.floor(a); const mf=(a-d)*60; let m=Math.floor(mf); let s=Math.round((mf-m)*600)/10;
  if(s>=60){s=0;m++} if(m>=60){m=0;d++}
  return `${d}° ${String(m).padStart(2,'0')}′ ${s.toFixed(1).padStart(4,'0')}″ ${v>=0?pos:neg}`;
}
/** Texte d'une ligne de l'affiche, ou '' si la ligne est masquée */
function textLine(k: string): string {
  if(k==='legend') return legendText();
  if((doc.style.typography.show as Record<string, boolean>)[k]===false || (ui as {textHide?: Set<string>}).textHide?.has(k)) return '';   // ui.textHide : bloc sorti du gabarit (mode Carte, #75)
  return k==='coords' ? coordText() : ((doc.texts as Record<string, string>)[k]||'').trim();
}
/** Légende des lieux numérotés : « 1  Rencontre, 2009   ·   2  Mariage, 2014 » (la date, texte libre, suit le nom ; seule, elle suffit) */
function legendText(): string {
  const ex=doc.places.markers2||[]; if(!doc.places.numbered || !ex.length || doc.kind==='illustration') return '';   // Illustration : ni carte ni repères
  const all=[{label: doc.places.markerLabel, date: doc.places.markerDate}, ...ex];
  return all.map((p: {label: string, date?: string}, i: number)=>{ const t=[(p.label||'').trim(),(p.date||'').trim()].filter(Boolean).join(', '); return t?`${i+1}  ${t}`:''; }).filter(Boolean).join('   ·   ');
}
function placeCoordText(mk: LatLon): string { return doc.style.typography.coordFormat==='dms' ? `${dms(mk.lat,'N','S')}, ${dms(mk.lon,'E','W')}` : `${mk.lat.toFixed(4)}, ${mk.lon.toFixed(4)}`; }
function coordText(): string {
  if(doc.texts.coordsManual.trim()) return doc.texts.coordsManual.trim();
  const {lat,lon}=doc.places.marker;
  return doc.style.typography.coordFormat==='dms' ? `${dms(lat,'N','S')}, ${dms(lon,'E','W')}` : `${lat.toFixed(7)}, ${lon.toFixed(7)}`;
}

/** Export d'un format : dimensions (px) selon l'orientation, résolution (DPI), taille d'impression (mm).
 *  300 DPI si le canevas tient dans CANVAS_MAX_PX, sinon la plus haute résolution qui tient (multiple de 10). */
function exportSpec(s: {format: string, orientation: string}=doc.output): ExportSpec {
  const [key,name,a,b]=(FORMATS.find(f=>f[0]===s.format)||FORMATS[0]) as [string, string, number, number];
  const dpi=Math.min(EXPORT_MAX_DPI, Math.floor(Math.sqrt(CANVAS_MAX_PX/(a*b/645.16))/10)*10);
  const w=Math.round(a/25.4*dpi), h=Math.round(b/25.4*dpi);
  return s.orientation==='landscape' ? {key,name,dpi,W:h,H:w,mm:[b,a]} : {key,name,dpi,W:w,H:h,mm:[a,b]};
}
/** Dimensions d'export (px) selon le format et l'orientation (A4 : 2480 × 3508) */
function posterDims(s: {format: string, orientation: string}=doc.output): {W: number, H: number} { const e=exportSpec(s); return {W:e.W,H:e.H}; }
function ratio(s: {format: string, orientation: string}=doc.output): number { const d=posterDims(s); return d.H/d.W; }

// ---------- Géométrie des gabarits ----------
/** Contour d'une forme de carte en coordonnées locales (0..w, 0..h), au format SVG (Path2D et clip-path CSS) */
const HEART_B=(()=>{ // bornes du cœur unitaire (mêmes courbes que le repère « Cœur »)
  const C=[[[0,-0.42],[-0.15,-0.85],[-1,-0.95],[-1,-0.3]],[[-1,-0.3],[-1,0.2],[-0.38,0.52],[0,0.9]]];
  let y0=1e9,y1=-1e9; for(const [a,b,c,d] of C) for(let t=0;t<=1;t+=0.01){ const u=1-t, y=u*u*u*a[1]+3*u*u*t*b[1]+3*u*t*t*c[1]+t*t*t*d[1]; y0=Math.min(y0,y); y1=Math.max(y1,y); }
  return {y0,y1}; })();
function shapeD(shape: string | undefined, w: number, h: number): string {
  const f=(n: number)=>Math.round(n*100)/100;
  if(shape==='heart'){ const X=(x: number)=>f((x+1)/2*w), Y=(y: number)=>f((y-HEART_B.y0)/(HEART_B.y1-HEART_B.y0)*h);
    return `M${X(0)},${Y(-0.42)} C${X(-0.15)},${Y(-0.85)} ${X(-1)},${Y(-0.95)} ${X(-1)},${Y(-0.3)} C${X(-1)},${Y(0.2)} ${X(-0.38)},${Y(0.52)} ${X(0)},${Y(0.9)} C${X(0.38)},${Y(0.52)} ${X(1)},${Y(0.2)} ${X(1)},${Y(-0.3)} C${X(1)},${Y(-0.95)} ${X(0.15)},${Y(-0.85)} ${X(0)},${Y(-0.42)} Z`; }
  if(shape==='arch'){ const R=w/2; return `M0,${f(h)} L0,${f(R)} A${f(R)},${f(R)} 0 0 1 ${f(w)},${f(R)} L${f(w)},${f(h)} Z`; }
  if(shape==='circle'){ const R=w/2; return `M0,${f(R)} A${f(R)},${f(R)} 0 1 1 ${f(w)},${f(R)} A${f(R)},${f(R)} 0 1 1 0,${f(R)} Z`; }
  return `M0,0 H${f(w)} V${f(h)} H0 Z`;
}
function shapePath(ctx: Ctx2D, r: Rect): Path2D | null {
  if(r.shape==='circle'){ ctx.beginPath(); ctx.arc(r.x+r.w/2, r.y+r.h/2, r.w/2, 0, Math.PI*2); return null; }
  if(r.shape){ const p=new Path2D(); p.addPath(new Path2D(shapeD(r.shape,r.w,r.h)),new DOMMatrix().translate(r.x,r.y)); return p; }
  ctx.beginPath(); ctx.rect(r.x,r.y,r.w,r.h); return null;
}
function clipMap(ctx: Ctx2D, r: Rect): void { const p=shapePath(ctx,r); p ? ctx.clip(p) : ctx.clip(); }
function strokeShape(ctx: Ctx2D, r: Rect, o: number): void { const e={...r,x:r.x-o,y:r.y-o,w:r.w+2*o,h:r.h+2*o}; const p=shapePath(ctx,e); p ? ctx.stroke(p) : ctx.stroke(); }

return {D2R, merc, imerc, clamp, zoomFactor, worldSize, rot, unrot, rotExtent, TILT_D, tilt, untilt, tiltExtent, project, unproject, viewBounds, dms, textLine, placeCoordText, coordText, exportSpec, posterDims, ratio, shapeD, clipMap, strokeShape};
})());
const {D2R, merc, imerc, clamp, zoomFactor, worldSize, rot, unrot, rotExtent, TILT_D, tilt, untilt, tiltExtent, project, unproject, viewBounds, dms, textLine, placeCoordText, coordText, exportSpec, posterDims, ratio, shapeD, clipMap, strokeShape} = GEO;
/** Rayon du halo et du quartier en relief, en px pour un cadre de largeur w */
const focusRadius=(w: number)=>(doc.style.focusRadius??30)/100*w;

export {clamp, clipMap, coordText, D2R, dms, exportSpec, focusRadius, imerc, merc, placeCoordText, posterDims, project, ratio, rot, rotExtent, TILT_D, tilt, tiltExtent, unrot, untilt, shapeD, strokeShape, textLine, unproject, viewBounds, worldSize, zoomFactor};