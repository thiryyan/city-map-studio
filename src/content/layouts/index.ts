/* City Map Studio — Registre des gabarits (#140) : un gabarit = un fichier de ce dossier, une ligne ici. La liste affichée (LAYOUTS),
 * le choix du schéma (picklist), les Variantes, l'interface et le dessin en sont déduits ; aucun autre code ne cite un gabarit par son nom.
 * Ajouter un gabarit : docs/dossier-technique.md § 5.3, docs/strategie-tests-ivv.md § 7.3 et CONTRIBUTING.md. */
import {arch} from './arch.js';
import {classic} from './classic.js';
import {diptych} from './diptych.js';
import {fade} from './fade.js';
import {frieze} from './frieze.js';
import {heart} from './heart.js';
import {medallion} from './medallion.js';
import {polaroid} from './polaroid.js';
import {postcard} from './postcard.js';
import {sky} from './sky.js';
import {souvenir} from './souvenir.js';
import {travel} from './travel.js';
import {typo} from './typo.js';

import {makeRegistry} from './registry.js';

const R = makeRegistry([souvenir, classic, fade, medallion, heart, arch, travel, polaroid, diptych, sky, typo, postcard, frieze]);   // dans l'ordre de la liste « Gabarit » : le premier est le gabarit par défaut
export const LAYOUT_DEFS = R.defs, LAYOUT_LIST = R.list;
export const {layoutOf, traitsOf, layoutName, needsPlace2, needsSky, needsFrieze, qrSlotsOf} = R;
/** Gabarit par défaut d'une nouvelle affiche, et gabarit de repli quand un réglage n'est pas disponible dans le gabarit courant */
export const DEFAULT_LAYOUT = classic.id, PLAIN_LAYOUT = classic.id;   // « Cadre » : gabarit d'une nouvelle affiche (NEW_POSTER_LAYOUT, schéma)
