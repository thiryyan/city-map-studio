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
function geom(s: PosterDoc, W: number, H: number): Geom {
  const U=Math.min(W,H), m=U*s.style.margin/100, land=W>H, lay=s.style.layout;
  const g={m,U,land,lay} as Geom, env={W,H,U,m,land};
  // Mode Illustration : pas de carte (cadre vide, aucune vue) ; l'image couvre l'affiche (draw (src/render/illustration-draw.ts))
  if(s.kind==='illustration'){ g.illus={x:0,y:0,w:W,h:H}; g.map={x:0,y:0,w:0,h:0}; g.places=[]; return g; }
  // Carte + illustration : une composition (src/content/compositions/), zones et réglages lus par ses expressions
  if(s.kind==='map-illustration'){
    const M=s.illustration.mix||{}, C=compositionOf(M.compo); g.mix=C.id;
    Object.assign(g,solve(C,{...env,params:{shape:M.shape||'circle',pos:M.pos,split:M.split}}));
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
