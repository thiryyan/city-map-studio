/* City Map Studio — Mise en page de l'affiche (#118, #140) : rectangle ou cercle de la carte et zone des textes selon le gabarit.
 * Interpréteur générique : les zones viennent des définitions de src/content/layouts/ et src/content/compositions/ (données pures) ;
 * ce fichier ne mesure que les textes du cartouche (src/render/poster-text.ts), pour la dédicace sur deux lignes. */
import {CART_ROWS, cartDed, souvenirFoot} from './poster-text.js';
import {Geom} from '../core/geo/geo.js';
import {compositionOf} from '../content/compositions/index.js';
import {layoutOf} from '../content/layouts/index.js';
import {PosterDoc} from '../core/doc/schema.js';
import {solve} from './layout-solve.js';
// U : unité de mise en page = petit côté de l'affiche (2480 px à l'export A4, en portrait comme en paysage).
// Renvoie : map (cadre de la carte interactive), places (une ou deux vues : {rect, view}), sky (disque du ciel),
// text (zone du cartouche : cx, maxW, y0, avail, mode 'top' | 'bottom' | 'center').
/** Échange des rôles : empilé et côte à côte permutent leurs zones ; médaillon et vignette mettent la carte en fond (l'illustration prend la forme) ;
 *  fondu : la carte couvre l'affiche, l'illustration émerge du bas */
function swapRoles(g: Geom, W: number, H: number){
  const a=g.illus!, b=g.map, full={x:0,y:0,w:W,h:H};
  if(g.mix==='stacked' || g.mix==='side-by-side'){ g.illus={x:b.x,y:b.y,w:b.w,h:b.h}; g.map={x:a.x,y:a.y,w:a.w,h:a.h}; g.textArea={...g.illus}; }
  else if(g.mix==='medallion'){ g.illus={...b}; g.map={...full}; }
  else if(g.mix==='vignette'){ g.illus={...b}; g.map={...a}; g.textArea={...g.illus}; }
  else if(g.mix==='fade'){ g.illus={...b,shape:null,fade:true}; g.map={...full}; }
}
function geom(s: PosterDoc, W: number, H: number): Geom {
  const U=Math.min(W,H), m=U*s.style.margin/100, land=W>H, lay=s.style.layout;
  const g={m,U,land,lay} as Geom, env={W,H,U,m,land};
  // Mode Illustration : pas de carte (cadre vide, aucune vue) ; l'image couvre l'affiche (draw (src/render/illustration-draw.ts))
  if(s.kind==='illustration'){ g.illus={x:0,y:0,w:W,h:H}; g.map={x:0,y:0,w:0,h:0}; g.places=[]; return g; }
  // Carte + illustration : une composition (src/content/compositions/), zones et réglages lus par ses expressions
  if(s.kind==='map-illustration'){
    const M=s.illustration.mix||{}, C=compositionOf(M.compo); g.mix=C.id; if(M.swap) g.swap=true;
    Object.assign(g,solve(C,{...env,params:{shape:M.shape||'circle',pos:M.pos,split:M.split,vshape:M.vshape||'arch',sz:(M.size??100)/100,px:M.px??-1,py:M.py??-1,cut:M.cut??-1,swap:M.swap?1:0}}));
    if(M.swap) swapRoles(g,W,H);   // « Échanger carte et illustration » (#182)
    g.places=[{rect:g.map,view:s.places,main:true}]; g.map.circle=g.map.shape==='circle';
    return g;
  }
  // Carte : le gabarit (src/content/layouts/) donne les zones de l'orientation ; la dédicace sur deux lignes (`ex`) est mesurée à la demande
  const L=layoutOf(lay);
  Object.assign(g,solve(land ? L.landscape : L.portrait,env,{
    foot:()=>souvenirFoot(W,U,m).extra*U,
    cart:z=>cartDed(CART_ROWS,z.text.maxW/U).extra*U}));
  if(g.rects){ g.map=g.rects[s.places.active||0]; g.places=[{rect:g.rects[s.places.active||0],view:s.places,main:true},{rect:g.rects[1-(s.places.active||0)],view:s.places.place2||s.places}]; }
  else g.places=[{rect:g.map,view:s.places,main:true}];
  g.map.circle=g.map.shape==='circle';
  return g;
}

export {geom};
