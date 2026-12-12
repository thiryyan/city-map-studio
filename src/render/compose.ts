/* City Map Studio — Composition complète d'une affiche (export, aperçu au mur, vignettes d'essai) (#119).
 * Un seul chemin pour la page et pour le Worker : le document, les cartes déjà rendues (MapLibre : bitmaps) ou les données
 * du moteur Fichier, puis le papier. Sans DOM ni état global : tout vient de l'entrée. */

import type {Geom, Rect} from '../core/geo/geo.js';
import type {OsmData} from '../core/osm-types.js';
import {type RenderUi, ui, withScene} from '../core/scene.js';
import {overflowFromVectors, overflowOn} from './overflow.js';
import {mapColors} from './night-city.js';
import {geom} from './layout.js';
import {applyTexture} from './paper.js';
import {drawPoster, paintQrAfterPaper} from './poster.js';
import type {Ctx, MapView} from './poster-types.js';
import {drawVectors} from './vectors.js';
import {type PrintTone, toneRect} from './print-tone.js';
import type {MapLabel} from './map-labels.js';
import {createCanvas} from '../core/canvas.js';
import {PosterDoc} from '../core/doc/schema.js';
import {fadeOn, finishMap} from './marker-fade.js';
import {loupeFromVectors, loupeOn, loupePlace} from './loupe.js';
import {type MaskKind, maskedCtx, setMaskKind} from './mask.js';

/** Entrée d'une composition : document, taille (px), cartes rendues par lieu, données du moteur Fichier, réglages du rendu */
export type ComposeInput = {
  doc: PosterDoc; W: number; H: number;
  maps: (CanvasImageSource | null)[]; osm: OsmData | null; ui?: RenderUi;
  /** Moteur cartographique de l'appareil : cartes MapLibre rendues (« maplibre ») ou données du moteur Fichier (« file ») */
  engine: 'maplibre' | 'file';
  /** Mode masque (#169) : blanc ce qui porte l'effet, noir le reste ; papier, texture, illustrations sautés. Pour « water » et
   *  « lights » avec le moteur GPU, `maps` contient les cartes déjà rendues avec le style de masque (src/map/mask-style.ts). */
  mask?: MaskKind;
  /** Noms sur la carte (#187, lot 11), moteur GPU : un jeu par lieu, lus dans les tuiles ; moteur Fichier : ceux des données */
  labels?: (MapLabel[] | null | undefined)[];
  /** Débord du cadre (#187, lot 12), moteur GPU : eau du cadre agrandi, une par lieu (le moteur Fichier la tire des données) */
  overflow?: (CanvasImageSource | null | undefined)[];
  /** Loupe (#187, lot 18), moteur GPU : carte agrandie du médaillon (le moteur Fichier la tire des données) */
  loupe?: CanvasImageSource | null;
  /** Renfort pour l'impression maison (src/render/print-boost.ts) : retouche finale de l'image, avant le code QR ; fournie par l'export seulement (jamais par
   *  les aperçus). Passée en fonction pour que la page ne charge ce code qu'à la demande : seul le Worker d'export l'embarque d'office. */
  boost?: (ctx: Ctx, W: number, H: number) => void;
};

/** Carte passée par le tirage (#187, lot 10) : rendue à part sur la couleur de la terre, retaillée pixel par pixel, puis posée dans la
 *  découpe au pixel près (aucun rééchantillonnage). Même chemin pour l'export et les vignettes (Mes affiches, recettes, gabarits, #189). */
/** Couleur en dégradé du repère (#187, lot 19) : même chemin, avant le tirage, quand la vue est donnée. */
export function drawToned(c: Ctx, rect: Rect, tone: PrintTone, colors: {text: string; paper: string}, draw: (c: Ctx, r: Rect)=>void, view?: MapView){
  const fade=!!view && fadeOn();
  if(tone==='none' && !fade){ draw(c,rect); return; }
  const w=Math.max(1,Math.ceil(rect.x+rect.w)-Math.round(rect.x)), h=Math.max(1,Math.ceil(rect.y+rect.h)-Math.round(rect.y)), t=createCanvas(w,h) as HTMLCanvasElement, x=t.getContext('2d')!;
  x.fillStyle=mapColors().land; x.fillRect(0,0,w,h); draw(x,{...rect,x:0,y:0,w,h});
  if(fade) finishMap(x,w,h,view); else toneRect(x,0,0,w,h,tone,colors,ui.neonLevel??1);
  c.drawImage(t,Math.round(rect.x),Math.round(rect.y));
  t.width=t.height=0;   // mémoire du canevas intermédiaire rendue tout de suite (iOS)
}

/** Dessine l'affiche entière dans ctx (W × H px) : cartes, textes, ornements, papier. Renvoie la géométrie du gabarit. */
export function composeInto(ctx: Ctx, input: ComposeInput): Geom {
  const {doc, W, H, maps, osm, engine, mask} = input;
  const mapFn=(c: Ctx, rect: Rect, view: MapView, i: number)=>{
    if(mask==='foil') return;   // la dorure ne porte que sur l'encre : la carte reste noire
    drawToned(c,rect,!mask && doc.style.print || 'none',doc.style.colors,(cc,r)=>draw(cc,r,view,i),mask ? undefined : view);
  };
  function draw(c: Ctx, rect: Rect, view: MapView, i: number){
    if(engine==='maplibre') c.drawImage(maps[i] as CanvasImageSource,rect.x,rect.y,rect.w,rect.h);
    else drawVectors(c,rect,osm!,view,mask);
  }
  if(mask){   // même chemin de composition, contexte « masque » : tout ce qui n'est pas marqué est noir (src/render/mask.ts)
    const mctx=maskedCtx(ctx);
    // la carte se dessine sur le contexte réel (blanc sur le noir de la terre), dans la découpe posée sur le contexte masqué
    const mm=(_c: Ctx, rect: Rect, view: MapView, i: number)=>mapFn(ctx,rect,view,i);
    return withScene({doc, ui: {...input.ui, engine}}, ()=>{
      setMaskKind(mask);
      try{ const g=drawPoster(mctx,W,H,'all',mm); paintQrAfterPaper(mctx,g,W,H); return g; }
      finally{ setMaskKind(null); }
    });
  }
  const mapLabels=engine==='maplibre' ? input.labels||[] : [osm?.labels,osm?.labels];   // noms sur la carte (#187, lot 11)
  return withScene({doc, ui: {...input.ui, engine, mapLabels}}, ()=>{
    if(loupeOn()) ui.loupe = engine==='maplibre' ? input.loupe : osm ? (p=>loupeFromVectors(osm,p.rect,p.view))(loupePlace(geom(doc,W,H))) : null;   // loupe (#187, lot 18)
    if(overflowOn()) ui.overflow = engine==='maplibre' ? input.overflow||[] : osm ? geom(doc,W,H).places.map(p=>overflowFromVectors(osm,p.rect,p.view)) : [];   // débord de l'eau (#187, lot 12)
    const g=drawPoster(ctx,W,H,'all',mapFn);
    applyTexture(ctx,W,H);
    input.boost?.(ctx,W,H);   // renfort pour l'impression maison : le code QR, posé ensuite, reste noir et blanc
    paintQrAfterPaper(ctx,g,W,H);   // code QR (#141) : après le papier
    return g;
  });
}
