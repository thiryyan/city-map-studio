/* City Map Studio — Listes de valeurs du document d'affiche (version 2) : valeurs enregistrées en anglais, kebab-case.
 * Données pures, lues par le schéma (src/core/doc/schema.ts) et par l'interface ; les libellés affichés restent en français
 * (tables de config.ts et de l'interface). */

import {COMPOSITION_IDS} from './compositions/index.js';

/** Types d'affiche : carte, illustration importée, carte + illustration */
export const KINDS = ['map', 'illustration', 'map-illustration'] as const;
/** Carte + illustration : compositions, forme et position du médaillon, partage haut/bas */
export const COMPOSITIONS = COMPOSITION_IDS;
export const SHAPES = ['circle', 'heart', 'arch'] as const;
export const MIX_POSITIONS = ['top', 'middle', 'bottom'] as const;
export const SPLITS = ['half', 'two-thirds'] as const;
/** Positions du bloc de titre : ligne (haut, milieu, bas) × colonne (gauche, centre, droite) */
export const POSITIONS = ['top-left', 'top-center', 'top-right', 'middle-left', 'middle-center', 'middle-right', 'bottom-left', 'bottom-center', 'bottom-right'] as const;
/** Présentations des blocs de texte : toutes pour le titre, les cinq premières pour le bloc du bas */
export const DECOS = ['plain', 'cartouche', 'banner', 'label', 'capsule', 'rules', 'arc', 'seal', 'vertical'] as const;
export const FOOT_DECOS = ['plain', 'cartouche', 'banner', 'label', 'rules'] as const;
export const FOOT_TEMPLATES = ['classic', 'stack', 'line', 'souvenir', 'notebook', 'columns'] as const;
export const PLATE_LINES = ['solid', 'double', 'dashed', 'dotted', 'none'] as const;
export const ZONES = ['illustration', 'map', 'poster'] as const;
export const TEXT_STYLES = ['auto', 'vintage', 'font'] as const;
export const VINTAGE = ['none', 'light', 'strong'] as const;
export const FITS = ['cover', 'contain'] as const;
export const COORD_FORMATS = ['decimal', 'dms'] as const;
export const DED_WRAPS = ['auto', 'one-line', 'two-lines'] as const;
export const ORIENTATIONS = ['portrait', 'landscape'] as const;
export const FILE_TYPES = ['png', 'pdf'] as const;
export const ROUTE_COLORS = ['marker', 'road-major', 'frame'] as const;
export const ROUTE_KINDS = ['walk', 'bike', 'car', 'trip'] as const;
export const LANGS = ['fr', 'en'] as const;
export const PALETTES = ['ai', 'theme', 'photo'] as const;
export const PISTES_MAX = 8;
/** Moments et saisons du prompt : [clé, libellé affiché, texte du prompt] */
export const MOMENTS: readonly (readonly [string, string, string])[] = [['any', 'Au choix', 'any time'], ['dawn', 'Aube', 'dawn'], ['morning', 'Matin', 'morning'], ['midday', 'Midi', 'midday'], ['sunset', 'Couchant', 'sunset'], ['night', 'Nuit', 'night']];
export const SEASONS: readonly (readonly [string, string, string])[] = [['any', 'Au choix', 'any season'], ['spring', 'Printemps', 'spring'], ['summer', 'Été', 'summer'], ['autumn', 'Automne', 'autumn'], ['winter', 'Hiver', 'winter']];
/** Ordre des lignes de texte (permutation complète) */
export const LINE_KEYS = ['title', 'subtitle', 'coords', 'dedication', 'names', 'date'] as const;
