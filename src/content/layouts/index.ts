/* City Map Studio — Registre des gabarits (#140) : un gabarit = un fichier de ce dossier, une ligne ici. La liste affichée (LAYOUTS),
 * le choix du schéma (picklist), les Variantes, l'interface et le dessin en sont déduits ; aucun autre code ne cite un gabarit par son nom.
 * Ajouter un gabarit : docs/dossier-technique.md § 4.1 et CONTRIBUTING.md. */
import {arch} from './arch.js';
import {classic} from './classic.js';
import {diptych} from './diptych.js';
import {fade} from './fade.js';
import {heart} from './heart.js';
import {medallion} from './medallion.js';
import {polaroid} from './polaroid.js';
import {sky} from './sky.js';
import {souvenir} from './souvenir.js';
import {travel} from './travel.js';
import {typo} from './typo.js';
import type {LayoutDef, Traits} from './types.js';

/** Dans l'ordre de la liste « Gabarit » */
export const LAYOUT_DEFS: readonly LayoutDef[] = [souvenir, classic, fade, medallion, heart, arch, travel, polaroid, diptych, sky, typo];
/** Gabarit par défaut d'une nouvelle affiche, et gabarit de repli quand un réglage n'est pas disponible dans le gabarit courant */
export const DEFAULT_LAYOUT = souvenir.id, PLAIN_LAYOUT = classic.id;
const BY_ID = new Map(LAYOUT_DEFS.map(l => [l.id, l]));
/** Définition d'un gabarit ; un identifiant inconnu donne le gabarit par défaut */
export const layoutOf = (id: string): LayoutDef => BY_ID.get(id) || souvenir;
/** Traits d'un gabarit */
export const traitsOf = (id: string): Traits => layoutOf(id).traits;
/** Nom affiché d'un gabarit (l'identifiant, s'il est inconnu) */
export const layoutName = (id: string): string => BY_ID.get(id)?.name ?? id;
/** Gabarits qui demandent un état propre : une seconde vue (Deux lieux), le disque du ciel (Ciel) */
export const needsPlace2 = (id: string): boolean => traitsOf(id).family === 'two-places';
export const needsSky = (id: string): boolean => traitsOf(id).family === 'sky';
