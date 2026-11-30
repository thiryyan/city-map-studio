/* City Map Studio — Registre des compositions Carte + illustration (#140) : une composition = un fichier de zones, au même
 * format que les gabarits. L'ordre est celui de la liste « Composition » ; la première est celle par défaut. */
import type {CompositionDef} from '../layouts/types.js';
import {fade} from './fade.js';
import {medallion} from './medallion.js';
import {sideBySide} from './side-by-side.js';
import {stacked} from './stacked.js';
import {vignette} from './vignette.js';

export const COMPOSITION_DEFS: readonly CompositionDef[] = [medallion, vignette, stacked, sideBySide, fade];
/** Identifiants, dans l'ordre du registre (typés : le schéma en tire son choix) */
export const COMPOSITION_IDS = [medallion.id, vignette.id, stacked.id, sideBySide.id, fade.id] as const;
/** Composition d'un identifiant ; sinon la composition par défaut */
export const compositionOf = (id: string | undefined): CompositionDef => COMPOSITION_DEFS.find(c => c.id === id) || COMPOSITION_DEFS[0];
