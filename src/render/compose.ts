/* City Map Studio — Composition complète d'une affiche (export, aperçu au mur, vignettes d'essai) (#119).
 * Un seul chemin pour la page et pour le Worker : le document, les cartes déjà rendues (MapLibre : bitmaps) ou les données
 * du moteur Fichier, puis le papier. Sans DOM ni état global : tout vient de l'entrée. */

import type {Geom, Rect} from '../core/geo/geo.js';
import type {OsmData} from '../core/osm-types.js';
import {type RenderUi, withScene} from '../core/scene.js';
import {applyTexture} from './paper.js';
import {drawPoster, paintQrAfterPaper} from './poster.js';
import type {Ctx, MapView} from './poster-types.js';
import {drawVectors} from './vectors.js';
import {PosterDoc} from '../core/doc/schema.js';

/** Entrée d'une composition : document, taille (px), cartes rendues par lieu, données du moteur Fichier, réglages du rendu */
export type ComposeInput = {
  doc: PosterDoc; W: number; H: number;
  maps: (CanvasImageSource | null)[]; osm: OsmData | null; ui?: RenderUi;
  /** Moteur cartographique de l'appareil : cartes MapLibre rendues (« maplibre ») ou données du moteur Fichier (« file ») */
  engine: 'maplibre' | 'file';
};

/** Dessine l'affiche entière dans ctx (W × H px) : cartes, textes, ornements, papier. Renvoie la géométrie du gabarit. */
export function composeInto(ctx: Ctx, input: ComposeInput): Geom {
  const {doc, W, H, maps, osm, engine} = input;
  const mapFn=(c: Ctx, rect: Rect, view: MapView, i: number)=> engine==='maplibre'
    ? c.drawImage(maps[i] as CanvasImageSource,rect.x,rect.y,rect.w,rect.h)
    : drawVectors(c,rect,osm!,view);
  return withScene({doc, ui: {...input.ui, engine}}, ()=>{
    const g=drawPoster(ctx,W,H,'all',mapFn);
    applyTexture(ctx,W,H);
    paintQrAfterPaper(ctx,g,W,H);   // code QR (#141) : après le papier
    return g;
  });
}
