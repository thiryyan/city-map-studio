/* City Map Studio — Scène de rendu (#119) : ce que le rendu et la géométrie lisent, et rien d'autre.
 * Le noyau de rendu (src/render) n'importe que core et content : il ne lit ni l'état de l'application, ni le DOM. Il reçoit
 * le document de l'affiche (doc) et les réglages d'un rendu (ui : aperçu réduit, relevé d'emprise des textes, style des textes)
 * par ce module. Sur la page principale, ils suivent l'état vivant (useLive) ; dans un Worker, chaque rendu les reçoit avec
 * sa scène (withScene), sans état global partagé avec la page. */

import type {PosterDoc} from './doc/schema.js';
import type {RenderUi} from './ui-state.js';
/** Réglages d'un rendu : vignette, relevé d'emprise (zone de sécurité), style des textes du mode Carte, moteur (src/core/ui-state.ts) */
export type {RenderUi};

/** Document de l'affiche et réglages du rendu en cours (liaisons vivantes : les modules les lisent à chaque appel) */
export let doc: PosterDoc = undefined as unknown as PosterDoc;
export let ui: RenderUi = {};

/** Page principale : le rendu suit l'état vivant de l'application (même objet, modifié en place) */
export function useLive(next: PosterDoc, appUi: RenderUi){ doc = next; ui = appUi; }

/** Scène d'un rendu : le document, les réglages et les ressources du rendu (images, données du ciel) */
export type Scene = {doc: PosterDoc; ui: RenderUi};

/** Rend avec la scène donnée le temps de `fn` (synchrone) ; la liaison précédente est rétablie ensuite */
export function withScene<T>(scene: Scene, fn: () => T): T {
  const [d, u] = [doc, ui];
  doc = scene.doc; ui = scene.ui;
  try{ return fn(); } finally{ doc = d; ui = u; }
}
