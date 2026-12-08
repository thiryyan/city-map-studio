/* City Map Studio — « Décrire en mots » (#142) : la liste blanche. Une règle par réglage que l'IA peut proposer de changer : son chemin
 * pointé dans le document (« style.effects.glow »), son nom en français, les types d'affiche où il agit et, pour une liste, les noms des
 * valeurs. Les types, les listes de valeurs et les bornes ne sont écrits nulle part ici : ils se lisent dans les sous-schémas Valibot de
 * PosterDoc (src/core/doc/schema.ts), seule source ; le prompt (describe-prompt.ts) et la lecture (describe-parse.ts) partent de ce tableau.
 * Décisions du 30/11/2026 (revue, Q10) : style et textes (sous-titre, dédicace) ; ni le type d'affiche, ni les lieux, ni le titre, les noms
 * ou la date. Fonctions pures, testées sous Node. */
import * as v from 'valibot';
import {AMBIANCES, COLOR_LABELS, FONT_LIST, LAYOUTS, MARKERS, TEXTURES, THEMES} from '../content/config.js';
import {PosterDocSchema, type PosterDoc} from '../core/doc/schema.js';
import {NOTE_COLOR_LABELS, RING_FADE_LABELS, RING_FILL_LABELS, RING_LABEL_POS_LABELS, ZONE_COLOR_LABELS, COMPASS_STYLE_LABELS, PRINT_TONE_LABELS, DENSITY_LABELS, HALFTONE_FROM_LABELS, LINE_CAP_LABELS, TUNNEL_LABELS} from '../content/enums.js';

/** Types d'affiche où un réglage agit : `all` (les trois), `mapish` (carte, carte + illustration), `map` (carte seule : gabarit, marge),
 *  `illus` (illustration seule, carte + illustration), `mix` (carte + illustration seule), `illonly` (illustration seule) */
export type Scope = 'all' | 'mapish' | 'map' | 'illus' | 'mix' | 'illonly';
/** Familles facultatives (cases à cocher de « Décrire en mots », #182) : la règle n'est proposée à l'IA que si la case est cochée */
export type Option = 'compo' | 'retouch' | 'text' | 'rings' | 'extras' | 'adds' | 'trip' | 'fine';
export const OPTIONS: readonly Option[] = ['compo', 'retouch', 'text', 'rings', 'extras', 'adds', 'trip', 'fine'];
export interface Rule {
  path: string;
  /** Nom du réglage, au singulier et sans article (« police du titre ») */
  label: string;
  scope: Scope;
  /** Groupe d'affichage dans la liste « ce qui va changer » */
  group: 'theme' | 'colors' | 'layout' | 'paper' | 'fonts' | 'marker' | 'extras' | 'route' | 'trace' | 'effects' | 'ornaments' | 'layers' | 'text-size' | 'texts' | 'compo' | 'retouch' | 'textstyle';
  /** Famille facultative : absente, le réglage est toujours proposé */
  opt?: Option;
}

/** Ce que le schéma dit d'un réglage : liste de valeurs, booléen, nombre borné, couleur `#rrggbb` ou texte libre */
export type Leaf = {t: 'pick'; options: readonly (string | number)[]} | {t: 'bool'} | {t: 'num'; min: number; max: number} | {t: 'hex'} | {t: 'hexor'; extra: readonly string[]} | {t: 'text'};
/** Longueur permise d'un texte proposé (celle du schéma : src/core/doc/schema.ts, `str`) */
export const TEXT_MAX = 200;

export const EFFECT_NAMES: Record<string, string> = {hatch: 'eau hachurée', outline: 'bâtiments en contour', pencil: 'trait crayon', glow: 'lueur', waterlines: "lignes d'eau",
  dots: 'bâtiments pointillés', parkHatch: 'parcs hachurés', riso: 'surimpression riso', halo: 'halo du souvenir', quarter: 'quartier en relief', foil: 'dorure', waterOutline: 'eau en contour', parkOutline: 'parcs en contour', shadows: 'ombres portées des bâtiments', halftone: 'trame en demi-teinte', watercolor: 'aquarelle', night: 'ville la nuit', gradient: 'couleur en dégradé du repère vers le gris'};
export const ORNAMENT_NAMES: Record<string, string> = {scale: 'échelle graphique', compass: 'rose des vents', grid: 'graduations', neatline: 'bordure graduée', cartouche: 'cartouche ancien', legend: 'légende des calques'};
export const LAYER_NAMES: Record<string, string> = {parks: 'parcs', buildings: 'bâtiments', rail: 'voies ferrées', transit: 'métro et tramway', nature: 'nature (zones humides, terres agricoles)', ferry: 'lignes de ferry'};
export const TONE_NAMES: Record<string, string> = {water: "de l'eau", parks: 'des parcs', buildings: 'des bâtiments', rail: 'des voies ferrées', transit: 'du métro et du tramway', nature: 'de la nature', ferry: 'des ferries'};
const SCALE_LABELS: Record<string, string> = {title: 'taille du titre', subtitle: 'taille du sous-titre', coords: 'taille des coordonnées', dedication: 'taille de la dédicace', names: 'taille des noms', date: 'taille de la date'};
const COORD_NAMES: Record<string, string> = {decimal: 'décimales', dms: 'degrés, minutes, secondes'};
const WRAP_NAMES: Record<string, string> = {auto: 'automatique', 'one-line': 'une ligne', 'two-lines': 'deux lignes'};

const rule = (path: string, label: string, scope: Scope, group: Rule['group'], opt?: Option): Rule => opt ? {path, label, scope, group, opt} : {path, label, scope, group};
const IT = 'style.typography.illusText';
/** Position, décors et modèle du pied : un bloc par type d'affiche (illustration seule, carte + illustration, carte) */
const textBlock = (base: string, scope: Scope, pos: string): Rule[] => [rule(`${base}${pos}`, 'position du titre', scope, 'textstyle', 'text'), rule(`${base}.deco.title`, 'décor du titre', scope, 'textstyle', 'text'),
  rule(`${base}.deco.foot`, 'décor du pied', scope, 'textstyle', 'text'), rule(`${base}.ftpl`, 'modèle du pied de page', scope, 'textstyle', 'text')];
/** Les réglages que l'IA peut proposer, dans l'ordre où le prompt les présente */
export const RULES: readonly Rule[] = [
  rule('style.theme', 'thème', 'mapish', 'theme'),
  ...Object.keys(COLOR_LABELS).map(k => rule(`style.colors.${k}`, `couleur « ${COLOR_LABELS[k as keyof typeof COLOR_LABELS].toLowerCase()} »`, 'mapish', 'colors')),
  rule('style.layout', 'gabarit', 'map', 'layout'),
  rule('style.margin', 'marge', 'map', 'layout'),
  rule('style.texture', 'papier', 'all', 'paper'),
  rule('style.folds', 'plis', 'all', 'paper'),
  rule('style.typography.font', 'police', 'all', 'fonts'),
  rule('style.typography.fontTitle', 'police du titre', 'all', 'fonts'),
  rule('style.markerStyle', 'repère', 'mapish', 'marker'),
  rule('style.markerFill', 'repère plein', 'mapish', 'marker'),
  rule('style.markerSize', 'taille du repère', 'mapish', 'marker'),
  rule('style.markerOpacity', 'opacité du repère', 'mapish', 'marker'),
  rule('style.rings.on', 'ondes de distance', 'mapish', 'marker', 'rings'),
  rule('style.rings.count', 'nombre d\'ondes', 'mapish', 'marker', 'rings'),
  rule('style.rings.labels', 'distances des ondes', 'mapish', 'marker', 'rings'),
  rule('style.rings.dash', 'ondes en pointillés', 'mapish', 'marker', 'rings'),
  rule('style.rings.mode', 'espacement des ondes', 'mapish', 'marker', 'rings'),
  rule('style.rings.step', 'pas des ondes (pas fixe)', 'mapish', 'marker', 'rings'),
  rule('style.rings.start', 'première onde (progressif)', 'mapish', 'marker', 'rings'),
  rule('style.rings.walk', 'minutes à pied entre les ondes', 'mapish', 'marker', 'rings'),
  rule('style.rings.color', 'couleur des ondes', 'mapish', 'marker', 'rings'),
  rule('style.rings.ink', 'teinte personnalisée des ondes', 'mapish', 'marker', 'rings'),
  rule('style.rings.fade', 'opacité des ondes', 'mapish', 'marker', 'rings'),
  rule('style.rings.fill', 'remplissage entre les ondes', 'mapish', 'marker', 'rings'),
  rule('style.rings.lblPos', 'place des distances des ondes', 'mapish', 'marker', 'rings'),
  rule('style.rings.width', 'épaisseur des ondes', 'mapish', 'marker', 'rings'),
  rule('style.rings.accent', 'onde mise en valeur', 'mapish', 'marker', 'rings'),
  rule('style.rings.lblAngle', 'angle des distances des ondes', 'mapish', 'marker', 'rings'),
  rule('style.zoneStyle.color', 'teinte des zones', 'mapish', 'extras', 'extras'),
  rule('style.zoneStyle.alpha', 'opacité des zones', 'mapish', 'extras', 'extras'),
  rule('style.zoneStyle.outline', 'contour des zones', 'mapish', 'extras', 'extras'),
  rule('style.noteStyle.color', 'couleur des annotations', 'mapish', 'extras', 'extras'),
  rule('style.noteStyle.size', 'taille des annotations', 'mapish', 'extras', 'extras'),
  rule('style.routeStyle.color', "couleur de l'itinéraire", 'mapish', 'route', 'extras'),
  rule('style.routeStyle.width', "épaisseur de l'itinéraire", 'mapish', 'route', 'extras'),
  rule('style.routeStyle.dash', "itinéraire en pointillés", 'mapish', 'route', 'extras'),
  rule('places.route.show', "affichage de l'itinéraire", 'mapish', 'route', 'extras'),
  rule('places.route.smooth', "tracé lissé de l'itinéraire", 'mapish', 'route', 'extras'),
  rule('style.loupe.on', 'loupe sur le repère', 'mapish', 'marker', 'rings'),
  rule('style.loupe.zoom', 'agrandissement de la loupe', 'mapish', 'marker', 'rings'),
  rule('style.loupe.size', 'taille de la loupe', 'mapish', 'marker', 'rings'),
  rule('style.loupe.pos', 'place de la loupe', 'mapish', 'marker', 'rings'),
  rule('style.halo.shape', 'forme du halo', 'mapish', 'effects', 'fine'),
  rule('style.cardFrame.line', 'trait du cadre de la carte', 'map', 'layout'),
  rule('style.cardFrame.width', 'épaisseur du cadre de la carte', 'map', 'layout'),
  rule('style.cardFrame.gap', 'éloignement du cadre de la carte', 'map', 'layout'),
  rule('style.cardFrame.color', 'couleur du cadre de la carte', 'map', 'layout'),
  rule('style.cardFrame.shadow', 'ombre portée de la carte', 'map', 'layout'),
  rule('style.cardFrame.fade', 'fondu des bords de la carte', 'map', 'layout'),
  rule('style.stroke', 'épaisseur des rues', 'mapish', 'trace', 'fine'),
  rule('style.waterScale', "mise en valeur de l'eau", 'mapish', 'trace', 'fine'),
  rule('style.focusRadius', 'rayon autour du repère', 'mapish', 'trace', 'fine'),
  rule('style.shadow.dir', 'direction des ombres', 'mapish', 'effects', 'fine'),
  rule('style.shadow.length', 'longueur des ombres', 'mapish', 'effects', 'fine'),
  rule('style.halftone.from', 'départ de la trame', 'mapish', 'effects', 'fine'),
  rule('style.halftone.size', 'taille des points de la trame', 'mapish', 'effects', 'fine'),
  rule('style.halftone.reach', 'étendue de la trame', 'mapish', 'effects', 'fine'),
  rule('style.print', 'tirage de la carte', 'mapish', 'effects'),
  rule('style.ornaments.compassStyle', 'style de la rose des vents', 'mapish', 'ornaments'),
  rule('style.trace.major', 'épaisseur des grands axes', 'mapish', 'trace', 'fine'),
  rule('style.trace.minor', 'épaisseur des rues de quartier', 'mapish', 'trace', 'fine'),
  rule('style.trace.path', 'épaisseur des chemins', 'mapish', 'trace', 'fine'),
  rule('style.trace.density', 'densité du tracé', 'mapish', 'trace', 'fine'),
  rule('style.trace.cap', 'bout du trait', 'mapish', 'trace', 'fine'),
  rule('style.trace.bridges', 'ponts soulignés', 'mapish', 'trace', 'fine'),
  rule('style.trace.tunnels', 'tracé des tunnels', 'mapish', 'trace', 'fine'),
  rule('style.coast.width', 'ligne de côte', 'mapish', 'trace', 'fine'),
  rule('style.coast.double', 'ligne de côte doublée', 'mapish', 'trace', 'fine'),
  rule('style.mapLabels.quarters', 'noms des quartiers', 'mapish', 'trace', 'fine'),
  rule('style.mapLabels.water', "noms de l'eau", 'mapish', 'trace', 'fine'),
  rule('style.mapLabels.streets', 'noms des rues', 'mapish', 'trace', 'fine'),
  rule('style.mapLabels.size', 'taille des noms sur la carte', 'mapish', 'trace', 'fine'),
  rule('style.overflow.water', "eau qui déborde sur le passe-partout", 'mapish', 'trace', 'fine'),
  rule('style.overflow.reach', 'portée du débord', 'mapish', 'trace', 'fine'),
  rule('style.overflow.marker', 'repère qui dépasse de la carte', 'mapish', 'trace', 'fine'),
  ...Object.keys(EFFECT_NAMES).map(k => rule(`style.effects.${k}`, `effet « ${EFFECT_NAMES[k]} »`, k === 'foil' ? 'all' : 'mapish', 'effects')),
  ...Object.keys(ORNAMENT_NAMES).map(k => rule(`style.ornaments.${k}`, `ornement « ${ORNAMENT_NAMES[k]} »`, 'mapish', 'ornaments')),
  ...Object.keys(LAYER_NAMES).map(k => rule(`style.layers.${k}`, `calque « ${LAYER_NAMES[k]} »`, 'mapish', 'layers')),
  ...Object.entries(TONE_NAMES).map(([k, n]) => rule(`style.layerTone.${k}`, `intensité ${n}`, 'mapish', 'layers')),
  rule('style.typography.textScaleAll', 'taille de tous les textes', 'all', 'text-size'),
  ...Object.keys(SCALE_LABELS).map(k => rule(`style.typography.textScale.${k}`, SCALE_LABELS[k], 'all', 'text-size')),
  rule('style.typography.coordFormat', 'format des coordonnées', 'all', 'text-size'),
  rule('style.typography.dedWrap', 'coupure de la dédicace', 'all', 'text-size'),
  // Familles facultatives (#182) : composition, retouches de l'illustration, style des textes
  ...['compo:composition', 'shape:forme de la carte', 'vshape:forme de la vignette', 'pos:position de la carte', 'split:part de l’illustration', 'size:taille de la forme', 'px:position horizontale',
    'py:position verticale', 'cut:ligne de jonction', 'swap:carte et illustration échangées'].map(x => rule(`illustration.mix.${x.split(':')[0]}`, x.split(':')[1], 'mix', 'compo', 'compo')),
  ...['zoom:zoom', 'bright:luminosité', 'contrast:contraste', 'satur:saturation', 'vintage:vieillissement', 'grain:grain', 'paper:papier jauni', 'flat:aplats'].map(x => rule(`illustration.${x.split(':')[0]}`, x.split(':')[1], 'illus', 'retouch', 'retouch')),
  ...['style:style du titre', 'color:couleur des lettres', 'shadow:ombre', 'outline:contour', 'off:décalage de l’ombre'].map(x => rule(`${IT}.${x.split(':')[0]}`, x.split(':')[1], 'illus', 'textstyle', 'text')),
  rule(`${IT}.plate.line`, 'trait des plaques', 'illus', 'textstyle', 'text'), rule(`${IT}.plate.fill`, 'fond des plaques', 'illus', 'textstyle', 'text'),
  rule(`${IT}.plate.alpha`, 'opacité des plaques', 'illus', 'textstyle', 'text'), rule(`${IT}.plate.w`, 'épaisseur du trait des plaques', 'illus', 'textstyle', 'text'),
  ...textBlock(IT, 'illonly', '.pos'), ...textBlock(`${IT}.mix`, 'mix', '.pos'), ...textBlock(`${IT}.map`, 'map', '.pos'),
  rule('texts.subtitle', 'sous-titre', 'all', 'texts'),
  rule('texts.dedication', 'dédicace', 'all', 'texts'),
];
/** Raccourci : une ambiance du catalogue (thème, polices, gabarit, repère, papier, effets, ornements), posée d'un mot */
export const AMBIANCE_PATH = 'ambiance';
export const AMBIANCE_LABEL = 'ambiance';

const BY_PATH = new Map(RULES.map(r => [r.path, r]));
export const ruleOf = (path: string): Rule | undefined => BY_PATH.get(path);
/** Vrai si le réglage agit sur ce type d'affiche */
export const appliesTo = (r: Pick<Rule, 'scope'>, kind: PosterDoc['kind']): boolean => {
  switch (r.scope) {
    case 'all': return true; case 'mapish': return kind !== 'illustration'; case 'map': return kind === 'map';
    case 'illus': return kind !== 'map'; case 'mix': return kind === 'map-illustration'; default: return kind === 'illustration';
  }
};
/** Familles cochées : les réglages facultatifs ne sont proposés que si leur case l'est */
export type Chosen = Partial<Record<Option, boolean>>;
export const offered = (r: Rule, kind: PosterDoc['kind'], chosen: Chosen = {}): boolean => appliesTo(r, kind) && (!r.opt || !!chosen[r.opt]);
/** Chemins modifiables pour un type d'affiche, ambiance comprise (l'ambiance n'agit que sur les affiches qui ont une carte) */
export const allowedPaths = (kind: PosterDoc['kind']): string[] => [...(kind === 'illustration' ? [] : [AMBIANCE_PATH]), ...RULES.filter(r => appliesTo(r, kind)).map(r => r.path)];
/** Familles facultatives qui ont au moins un réglage pour ce type d'affiche */
export const optionsFor = (kind: PosterDoc['kind']): Option[] => OPTIONS.filter(o => o === 'adds' || o === 'trip' ? kind !== 'illustration' : RULES.some(r => r.opt === o && appliesTo(r, kind)));

// ---------- Lecture des sous-schémas Valibot ----------
interface Node { type: string; wrapped?: Node; entries?: Record<string, Node>; options?: readonly (string | number)[]; pipe?: {type: string; requirement?: unknown}[] }
const unwrap = (n: Node | undefined): Node | undefined => { while (n && (n.type === 'optional' || n.type === 'nullable') && n.wrapped) n = n.wrapped; return n; };
/** Sous-schéma du réglage (sans son habillage `optional`, qui accepterait « absent ») */
export function schemaAt(path: string): Node | undefined {
  let n = unwrap(PosterDocSchema as unknown as Node);
  for (const k of path.split('.')) n = unwrap(n?.entries?.[k]);
  return n;
}
/** Type, liste de valeurs ou bornes d'un réglage, lus dans le schéma */
export function leafOf(path: string): Leaf | null {
  if (path.startsWith('texts.')) return schemaAt(path)?.type === 'string' ? {t: 'text'} : null;
  const n = schemaAt(path); if (!n) return null;
  if (n.type === 'picklist' && n.options) return {t: 'pick', options: n.options};
  if (n.type === 'boolean') return {t: 'bool'};
  const act = (type: string) => n.pipe?.find(a => a.type === type)?.requirement;
  if (n.type === 'number') { const min = act('min_value'), max = act('max_value'); return typeof min === 'number' && typeof max === 'number' ? {t: 'num', min, max} : null; }
  if (n.type === 'string' && n.pipe?.some(a => a.type === 'regex')) return {t: 'hex'};
  if (n.type === 'union') {   // « auto » ou « #rrggbb » (couleurs des textes)
    const alts = (n as unknown as {options: {type: string; literal?: string; pipe?: {type: string}[]}[]}).options;
    if (alts.every(o => o.type === 'literal' || (o.type === 'string' && o.pipe?.some(a => a.type === 'regex')))) return {t: 'hexor', extra: alts.filter(o => o.type === 'literal').map(o => o.literal as string)};
  }
  return null;
}
/** Contrôle strict d'une valeur par le sous-schéma : jamais corrigée, jamais arrondie */
export const schemaAccepts = (path: string, value: unknown): boolean => {
  const n = schemaAt(path); return !!n && v.safeParse(n as unknown as v.GenericSchema, value).success;
};

// ---------- Noms des valeurs ----------
const pairs = (a: readonly (readonly [string, string, ...unknown[]] | readonly string[])[]): Record<string, string> => Object.fromEntries(a.map(x => [x[0], x[1]]));
const POS_WORDS: Record<string, string> = {top: 'haut', middle: 'milieu', bottom: 'bas', left: 'gauche', center: 'centre', right: 'droite'};
const POS_NAMES = Object.fromEntries(['top', 'middle', 'bottom'].flatMap(a => ['left', 'center', 'right'].map(b => [`${a}-${b}`, `${POS_WORDS[a]} ${POS_WORDS[b]}`])));
const SHAPE_NAMES = {circle: 'rond', heart: 'cœur', arch: 'arche', square: 'carré', rect: 'rectangle'};
const DECO_NAMES = {plain: 'simple', cartouche: 'cartouche', banner: 'bandeau', label: 'étiquette', capsule: 'capsule', rules: 'filets', arc: 'arc', seal: 'tampon', vertical: 'vertical'};
/** Les noms d'une liste sans la teinte « personnalisée » (les réglages communs n'en ont pas) */
const noCustom = (m: Record<string, string>) => Object.fromEntries(Object.entries(m).filter(([k]) => k !== 'custom'));
const NAMES: Record<string, Record<string, string>> = {
  'illustration.mix.compo': {medallion: 'médaillon', vignette: 'vignette', stacked: 'haut / bas', 'side-by-side': 'côte à côte (paysage seulement)', fade: 'fondu'},
  'illustration.mix.shape': SHAPE_NAMES, 'illustration.mix.vshape': SHAPE_NAMES, 'illustration.mix.pos': {top: 'haut', middle: 'centre', bottom: 'bas'},
  'illustration.mix.split': {half: 'moitié', 'two-thirds': 'deux tiers'}, 'illustration.vintage': {none: 'aucun', light: 'léger', strong: 'marqué'},
  [`${IT}.style`]: {auto: 'automatique', vintage: 'vintage', font: 'police choisie'}, [`${IT}.plate.line`]: {solid: 'plein', double: 'double', dashed: 'tirets', dotted: 'pointillé', none: 'aucun'},
  [`${IT}.pos`]: POS_NAMES, [`${IT}.mix.pos`]: POS_NAMES, [`${IT}.map.pos`]: {auto: 'automatique', ...POS_NAMES},
  ...Object.fromEntries([IT, `${IT}.mix`, `${IT}.map`].flatMap(b => [[`${b}.deco.title`, DECO_NAMES], [`${b}.deco.foot`, {plain: 'simple', cartouche: 'cartouche', banner: 'bandeau', label: 'étiquette', rules: 'filets'}],
    [`${b}.ftpl`, {classic: 'classique', stack: 'empilé', line: 'une ligne', souvenir: 'souvenir', notebook: 'carnet', columns: 'colonnes'}]])),
  'style.rings.mode': {auto: 'automatique', fixed: 'pas fixe', growing: 'progressif', walk: 'minutes à pied'},
  'style.rings.step': {100: '100', 250: '250', 500: '500', 1000: '1000', 2000: '2000', 5000: '5000'}, 'style.rings.start': {100: '100', 250: '250', 500: '500', 1000: '1000'}, 'style.rings.walk': {5: '5', 10: '10', 15: '15'},
  'style.halo.shape': {circle: 'cercle', heart: 'cœur'},
  'style.rings.lblPos': RING_LABEL_POS_LABELS, 'style.rings.fade': RING_FADE_LABELS, 'style.rings.fill': RING_FILL_LABELS, 'style.rings.color': ZONE_COLOR_LABELS,
  'style.zoneStyle.color': noCustom(ZONE_COLOR_LABELS), 'style.noteStyle.color': noCustom(NOTE_COLOR_LABELS), 'style.routeStyle.color': {marker: 'repère', 'road-major': 'rues', frame: 'filets'},
  'style.theme': Object.fromEntries(Object.entries(THEMES).map(([k, t]) => [k, t.name])),
  'style.layout': pairs(LAYOUTS), 'style.texture': pairs(TEXTURES), 'style.markerStyle': pairs(MARKERS),
  'style.typography.font': pairs(FONT_LIST), 'style.typography.fontTitle': {...pairs(FONT_LIST), '': 'comme la police'},
  'style.typography.coordFormat': COORD_NAMES, 'style.typography.dedWrap': WRAP_NAMES, 'style.trace.density': DENSITY_LABELS, 'style.ornaments.compassStyle': COMPASS_STYLE_LABELS, 'style.trace.cap': LINE_CAP_LABELS, 'style.trace.tunnels': TUNNEL_LABELS, 'style.halftone.from': HALFTONE_FROM_LABELS, 'style.print': PRINT_TONE_LABELS, [AMBIANCE_PATH]: pairs(AMBIANCES),
};
/** Nom français d'une valeur de liste (la clé elle-même si elle est inconnue) */
export const valueName = (path: string, value: unknown): string => NAMES[path]?.[String(value)] ?? String(value);
/** Les valeurs d'une liste avec leur nom : [clé, nom] */
export const valueList = (path: string): [string, string][] => Object.entries(NAMES[path] ?? {});
