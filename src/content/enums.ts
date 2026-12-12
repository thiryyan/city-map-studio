/* City Map Studio — Listes de valeurs du document d'affiche (version 2) : valeurs enregistrées en anglais, kebab-case.
 * Données pures, lues par le schéma (src/core/doc/schema.ts) et par l'interface ; les libellés affichés restent en français
 * (tables de config.ts et de l'interface). */

import {COMPOSITION_IDS} from './compositions/index.js';

/** Types d'affiche : carte, illustration importée, carte + illustration */
export const KINDS = ['map', 'illustration', 'map-illustration'] as const;
/** Carte + illustration : compositions, forme et position du médaillon, partage haut/bas */
export const COMPOSITIONS = COMPOSITION_IDS;
export const SHAPES = ['circle', 'heart', 'arch', 'square', 'rect'] as const;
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
/** Renfort pour l'impression maison : niveaux, du plus discret au plus marqué (src/render/print-boost.ts) */
export const PRINT_BOOSTS = ['none', 'light', 'medium', 'strong'] as const;
export const PRINT_BOOST_LABELS: Record<string, string> = {none: 'Aucun', light: 'Léger', medium: 'Marqué', strong: 'Fort'};
/** Forme du trait qui relie les lieux (Chronologie, #152) */
/** Styles de la frise du gabarit Frise (#167) */
export const FRIEZE_STYLES = ['axis', 'dashed', 'cards', 'minimal'] as const;
export const FRIEZE_STYLE_LABELS: Record<string, string> = {axis: 'Axe et pastilles', dashed: 'Pointillé', cards: 'Cartes', minimal: 'Sobre'};
export const LINK_SHAPES = ['line', 'arc'] as const;
/** Densité du tracé (#187) : classes de voies retirées, de la plus fine à la plus large */
export const DENSITIES = ['full', 'streets', 'main', 'essential'] as const;
export const DENSITY_LABELS: Record<string, string> = {full: 'Complète', streets: 'Sans chemins', main: 'Allégée', essential: 'Essentielle'};
/** Bout du trait des rues (#187) : arrondi, carré, net */
export const LINE_CAPS = ['round', 'square', 'butt'] as const;
export const LINE_CAP_LABELS: Record<string, string> = {round: 'Arrondi', square: 'Carré', butt: 'Net'};
/** Tracé des tunnels (#187, lot 4) : estompés (défaut, rendu d'avant), en pointillés ou masqués */
export const TUNNEL_STYLES = ['faded', 'dashed', 'hidden'] as const;
export const TUNNEL_LABELS: Record<string, string> = {faded: 'Estompés', dashed: 'Pointillés', hidden: 'Masqués'};
/** Trame en demi-teinte (#187, lot 6) : d'où part la dissolution de la carte en points */
export const HALFTONE_FROM = ['edges', 'marker'] as const;
export const HALFTONE_FROM_LABELS: Record<string, string> = {edges: 'Bords du cadre', marker: 'Autour du repère'};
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
/** Textes dont la typographie se règle un à un (#197) : les six lignes et les légendes de la chronologie */
export const TEXT_STYLE_KEYS = [...LINE_KEYS, 'legend'] as const;
/** Code QR (#141) : nature du contenu, longueur permise, taille minimale lisible (mm de côté du symbole, sans la marge) */
export const QR_KINDS = ['url', 'text'] as const;
export const QR_MAX = 300, QR_CAPTION_MAX = 60, QR_MIN_MM = 20, QR_MAX_MM = 50, QR_DEFAULT_MM = 22;
/** Emplacements du code : `auto` (premier emplacement libre), coins de la carte (`map-*`) ou de l'affiche (`page-*`, modes illustrés).
 *  Un gabarit déclare ceux qu'il permet (src/content/layouts/, champ `qr`) ; un emplacement inconnu du gabarit courant vaut `auto`. */
export const QR_POS = ['auto', 'map-br', 'map-bl', 'map-tr', 'map-tl', 'page-br', 'page-bl', 'page-tr', 'page-tl'] as const;
export const QR_POS_LABELS: Record<string, string> = {auto: 'Automatique', 'map-br': 'Carte, en bas à droite', 'map-bl': 'Carte, en bas à gauche', 'map-tr': 'Carte, en haut à droite', 'map-tl': 'Carte, en haut à gauche',
  'page-br': 'En bas à droite', 'page-bl': 'En bas à gauche', 'page-tr': 'En haut à droite', 'page-tl': 'En haut à gauche'};

/** Onde sonore (#167, D13) : tirée d'un MP3 décodé sur l'appareil, seul le tableau quantifié entre dans le document. Nombres de barres, styles, couleur,
 *  emplacements (ceux du code QR, plus « sous » et « à côté du » code : le bloc « Son et souvenir »), taille (largeur du bloc, diamètre du cercle) en mm */
export const WAVE_N = [40, 60, 80, 120] as const;
export const WAVE_STYLES = ['bars', 'line', 'circle'] as const;
export const WAVE_STYLE_LABELS: Record<string, string> = {bars: 'Barres arrondies', line: 'Ligne symétrique', circle: 'Cercle'};
export const WAVE_COLORS = ['text', 'frame', 'marker'] as const;
export const WAVE_COLOR_LABELS: Record<string, string> = {text: 'Texte', frame: 'Filets', marker: 'Repère'};
export const WAVE_POS = [...QR_POS, 'under-qr', 'beside-qr'] as const;
export const WAVE_POS_LABELS: Record<string, string> = {...QR_POS_LABELS, 'under-qr': 'Sous le code QR', 'beside-qr': 'À côté du code QR'};
export const WAVE_MIN_MM = 20, WAVE_MAX_MM = 120, WAVE_DEFAULT_MM = 60, WAVE_CAPTION_MAX = 60;

/** Traitements de chaque calque (#187, lot 3) et leurs libellés ; src/render/layer-paint.ts les relit */
export const LAYER_TREATMENTS = {water: ['solid', 'hatch', 'outline'], parks: ['solid', 'hatch', 'outline'], buildings: ['solid', 'dots', 'outline']} as const;
/** Ordre des calques (#187, lot 9), du dessous vers le dessus ; chaque groupe garde ses calques liés (nature avec les parcs, ferries avec
 *  l'eau, ombres avec les bâtiments, métro avec les voies ferrées, lueur avec les rues) */
export const LAYER_ORDER = ['parks', 'water', 'buildings', 'rail', 'roads'] as const;
export const LAYER_ORDER_LABELS: Record<string, string> = {parks: 'Parcs et nature', water: 'Eau', buildings: 'Bâtiments', rail: 'Voies ferrées', roads: 'Rues'};
/** Tirages (#187, lot 10) : la carte entière virée ou retaillée après le dessin (src/render/print-tone.ts) */
export const PRINT_TONES = ['none', 'cyanotype', 'neon', 'lino', 'intaglio'] as const;
export const PRINT_TONE_LABELS: Record<string, string> = {none: 'Aucun', cyanotype: 'Cyanotype', neon: 'Néon', lino: 'Linogravure', intaglio: 'Taille-douce'};
/** Roses des vents (#187, lot 15) : « Marine » est la rose d'origine */
export const COMPASS_STYLES = ['marine', 'old', 'minimal', 'star'] as const;
export const COMPASS_STYLE_LABELS: Record<string, string> = {marine: 'Marine', old: 'Ancienne', minimal: 'Minimale', star: 'Étoile'};
export const TREATMENT_NAMES: Record<string, string> = {solid: 'Aplat', hatch: 'Hachures', dots: 'Pointillés', outline: 'Contour'};
/** Loupe sur le repère (#187, lot 18) : place du médaillon dans la carte (« auto » : le coin le plus éloigné du repère) */
export const LOUPE_POS = ['auto', 'free', 'top-left', 'top-right', 'bottom-left', 'bottom-right'] as const;
export const LOUPE_POS_LABELS: Record<string, string> = {auto: 'Automatique', free: 'Libre (à la main)', 'top-left': 'En haut à gauche', 'top-right': 'En haut à droite', 'bottom-left': 'En bas à gauche', 'bottom-right': 'En bas à droite'};
/** Ondes de distance (#187, lot 17 ; espacement, étiquettes et style : lot « Ondes de distance, options ») : mode d'espacement */
export const RING_MODES = ['auto', 'fixed', 'growing', 'walk', 'custom'] as const;
export const RING_MODE_LABELS: Record<string, string> = {auto: 'Automatique', fixed: 'Pas fixe', growing: 'Progressif (×2)', walk: 'Temps de marche', custom: 'Personnalisé'};
/** Pas fixe et distance de départ du mode progressif (m), pas du temps de marche (minutes à pied) */
export const RING_STEPS = [100, 250, 500, 1000, 2000, 5000] as const;
export const RING_STARTS = [100, 250, 500, 1000] as const;
export const RING_WALK_STEPS = [5, 10, 15] as const;
/** Vitesse de marche de référence (km/h) du mode « Temps de marche » */
export const RING_WALK_KMH = 5;
/** Étiquettes : haut du cercle, le long de l'arc, angle libre */
export const RING_LABEL_POS = ['top', 'arc', 'angle'] as const;
export const RING_LABEL_POS_LABELS: Record<string, string> = {top: 'Haut du cercle', arc: 'Le long de l\'arc', angle: 'Angle libre'};
/** Profil d'opacité des traits : dégradé vers l'extérieur, constant, dégradé vers l'intérieur */
export const RING_FADES = ['out', 'flat', 'in'] as const;
export const RING_FADE_LABELS: Record<string, string> = {out: 'Plus pâles au loin', flat: 'Constant', in: 'Plus pâles près du repère'};
/** Remplissage entre les ondes : aucun, teinte dégradée, anneaux alternés */
export const RING_FILLS = ['none', 'tint', 'alt'] as const;
export const RING_FILL_LABELS: Record<string, string> = {none: 'Aucun', tint: 'Teinte dégradée', alt: 'Anneaux alternés'};
/** Forme du halo du souvenir (#187, lot 20) : « drawn » lit le contour tracé au doigt (places.haloPts) */
export const HALO_SHAPES = ['circle', 'heart', 'drawn'] as const;
export const HALO_SHAPE_LABELS: Record<string, string> = {circle: 'Cercle', heart: 'Cœur', drawn: 'Tracé au doigt'};
/** Calques personnels (#187, lot 21) : encre des zones teintées et des annotations (couleurs du thème) */
export const ZONE_COLORS = ['marker', 'water', 'park', 'road-major', 'frame'] as const;
export const ZONE_COLOR_LABELS: Record<string, string> = {marker: 'Repère', water: 'Eau', park: 'Parcs', 'road-major': 'Rues', frame: 'Filets', custom: 'Personnalisée'};
export const NOTE_COLORS = ['marker', 'text', 'frame'] as const;
export const NOTE_COLOR_LABELS: Record<string, string> = {marker: 'Repère', text: 'Texte', frame: 'Filets', custom: 'Personnalisée'};
export const NOTE_KINDS = ['arrow', 'word'] as const;
/** Traitement d'une zone teintée (lot « Mes ajouts ») : aplat translucide, hachures, ou contour seul */
export const ZONE_TREATMENTS = ['fill', 'hatch', 'outline'] as const;
export const ZONE_TREATMENT_LABELS: Record<string, string> = {fill: 'Aplat', hatch: 'Hachures', outline: 'Contour'};
/** Zones teintées, annotations et points d'un contour au plus (budget du lien partagé) */
/** Couleur propre à un ajout : une teinte du thème, ou « custom » (la teinte choisie, `ink`) */
export const ZONE_INKS = [...ZONE_COLORS, 'custom'] as const;
export const NOTE_INKS = [...NOTE_COLORS, 'custom'] as const;
/** Style d'une flèche : trait, pointe, courbure */
export const ARROW_DASHES = ['solid', 'dashed', 'dotted'] as const;
export const ARROW_DASH_LABELS: Record<string, string> = {solid: 'Plein', dashed: 'Tirets', dotted: 'Pointillé'};
export const ARROW_HEADS = ['open', 'filled', 'none'] as const;
export const ARROW_HEAD_LABELS: Record<string, string> = {open: 'Ouverte', filled: 'Pleine', none: 'Sans pointe'};
export const ARROW_CURVES = ['curved', 'straight'] as const;
export const ARROW_CURVE_LABELS: Record<string, string> = {curved: 'Courbe', straight: 'Droite'};
export const ZONES_MAX = 3, NOTES_MAX = 12, OUTLINE_MAX = 160, NOTE_TEXT_MAX = 40;

/** Cadre de la carte (#197) : trait autour de la carte d'un gabarit ; « auto » : celui du gabarit, comme avant */
export const CARD_LINES = ['auto', 'none', 'single', 'double', 'triple', 'thickthin', 'dashed', 'dotted', 'dashdot', 'corners', 'pencil'] as const;
export const CARD_LINE_LABELS: Record<string, string> = {auto: 'Celui du gabarit', none: 'Aucun', single: 'Simple', double: 'Double', triple: 'Triple', thickthin: 'Épais et fin', dashed: 'Tirets', dotted: 'Points',
  dashdot: 'Tiret et point', corners: 'Coins', pencil: 'Crayon'};
