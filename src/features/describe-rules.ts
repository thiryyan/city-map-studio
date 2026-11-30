/* City Map Studio — « Décrire en mots » (#142) : la liste blanche. Une règle par réglage que l'IA peut proposer de changer : son chemin
 * pointé dans le document (« style.effects.glow »), son nom en français, les types d'affiche où il agit et, pour une liste, les noms des
 * valeurs. Les types, les listes de valeurs et les bornes ne sont écrits nulle part ici : ils se lisent dans les sous-schémas Valibot de
 * PosterDoc (src/core/doc/schema.ts), seule source ; le prompt (describe-prompt.ts) et la lecture (describe-parse.ts) partent de ce tableau.
 * Décisions du 30/11/2026 (revue, Q10) : style et textes (sous-titre, dédicace) ; ni le type d'affiche, ni les lieux, ni le titre, les noms
 * ou la date. Fonctions pures, testées sous Node. */
import * as v from 'valibot';
import {AMBIANCES, COLOR_LABELS, FONT_LIST, LAYOUTS, MARKERS, TEXTURES, THEMES} from '../content/config.js';
import {PosterDocSchema, type PosterDoc} from '../core/doc/schema.js';

/** Types d'affiche où un réglage agit : `all` (les trois), `mapish` (carte, carte + illustration), `map` (carte seule : gabarit, marge) */
export type Scope = 'all' | 'mapish' | 'map';
export interface Rule {
  path: string;
  /** Nom du réglage, au singulier et sans article (« police du titre ») */
  label: string;
  scope: Scope;
  /** Groupe d'affichage dans la liste « ce qui va changer » */
  group: 'theme' | 'colors' | 'layout' | 'paper' | 'fonts' | 'marker' | 'trace' | 'effects' | 'ornaments' | 'layers' | 'text-size' | 'texts';
}

/** Ce que le schéma dit d'un réglage : liste de valeurs, booléen, nombre borné, couleur `#rrggbb` ou texte libre */
export type Leaf = {t: 'pick'; options: readonly (string | number)[]} | {t: 'bool'} | {t: 'num'; min: number; max: number} | {t: 'hex'} | {t: 'text'};
/** Longueur permise d'un texte proposé (celle du schéma : src/core/doc/schema.ts, `str`) */
export const TEXT_MAX = 200;

export const EFFECT_NAMES: Record<string, string> = {hatch: 'eau hachurée', outline: 'bâtiments en contour', pencil: 'trait crayon', glow: 'lueur', waterlines: "lignes d'eau",
  dots: 'bâtiments pointillés', parkHatch: 'parcs hachurés', riso: 'surimpression riso', halo: 'halo du souvenir', quarter: 'quartier en relief', foil: 'dorure'};
export const ORNAMENT_NAMES: Record<string, string> = {scale: 'échelle graphique', compass: 'rose des vents', grid: 'graduations'};
export const LAYER_NAMES: Record<string, string> = {parks: 'parcs', buildings: 'bâtiments', rail: 'voies ferrées'};
const SCALE_LABELS: Record<string, string> = {title: 'taille du titre', subtitle: 'taille du sous-titre', coords: 'taille des coordonnées', dedication: 'taille de la dédicace', names: 'taille des noms', date: 'taille de la date'};
const COORD_NAMES: Record<string, string> = {decimal: 'décimales', dms: 'degrés, minutes, secondes'};
const WRAP_NAMES: Record<string, string> = {auto: 'automatique', 'one-line': 'une ligne', 'two-lines': 'deux lignes'};

const rule = (path: string, label: string, scope: Scope, group: Rule['group']): Rule => ({path, label, scope, group});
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
  rule('style.stroke', 'épaisseur des rues', 'mapish', 'trace'),
  rule('style.waterScale', "mise en valeur de l'eau", 'mapish', 'trace'),
  rule('style.focusRadius', 'rayon autour du repère', 'mapish', 'trace'),
  ...Object.keys(EFFECT_NAMES).map(k => rule(`style.effects.${k}`, `effet « ${EFFECT_NAMES[k]} »`, k === 'foil' ? 'all' : 'mapish', 'effects')),
  ...Object.keys(ORNAMENT_NAMES).map(k => rule(`style.ornaments.${k}`, `ornement « ${ORNAMENT_NAMES[k]} »`, 'mapish', 'ornaments')),
  ...Object.keys(LAYER_NAMES).map(k => rule(`style.layers.${k}`, `calque « ${LAYER_NAMES[k]} »`, 'mapish', 'layers')),
  rule('style.typography.textScaleAll', 'taille de tous les textes', 'all', 'text-size'),
  ...Object.keys(SCALE_LABELS).map(k => rule(`style.typography.textScale.${k}`, SCALE_LABELS[k], 'all', 'text-size')),
  rule('style.typography.coordFormat', 'format des coordonnées', 'all', 'text-size'),
  rule('style.typography.dedWrap', 'coupure de la dédicace', 'all', 'text-size'),
  rule('texts.subtitle', 'sous-titre', 'all', 'texts'),
  rule('texts.dedication', 'dédicace', 'all', 'texts'),
];
/** Raccourci : une ambiance du catalogue (thème, polices, gabarit, repère, papier, effets, ornements), posée d'un mot */
export const AMBIANCE_PATH = 'ambiance';
export const AMBIANCE_LABEL = 'ambiance';

const BY_PATH = new Map(RULES.map(r => [r.path, r]));
export const ruleOf = (path: string): Rule | undefined => BY_PATH.get(path);
/** Vrai si le réglage agit sur ce type d'affiche */
export const appliesTo = (r: Pick<Rule, 'scope'>, kind: PosterDoc['kind']): boolean => r.scope === 'all' || (r.scope === 'mapish' ? kind !== 'illustration' : kind === 'map');
/** Chemins modifiables pour un type d'affiche, ambiance comprise (l'ambiance n'agit que sur les affiches qui ont une carte) */
export const allowedPaths = (kind: PosterDoc['kind']): string[] => [...(kind === 'illustration' ? [] : [AMBIANCE_PATH]), ...RULES.filter(r => appliesTo(r, kind)).map(r => r.path)];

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
  return null;
}
/** Contrôle strict d'une valeur par le sous-schéma : jamais corrigée, jamais arrondie */
export const schemaAccepts = (path: string, value: unknown): boolean => {
  const n = schemaAt(path); return !!n && v.safeParse(n as unknown as v.GenericSchema, value).success;
};

// ---------- Noms des valeurs ----------
const pairs = (a: readonly (readonly [string, string, ...unknown[]] | readonly string[])[]): Record<string, string> => Object.fromEntries(a.map(x => [x[0], x[1]]));
const NAMES: Record<string, Record<string, string>> = {
  'style.theme': Object.fromEntries(Object.entries(THEMES).map(([k, t]) => [k, t.name])),
  'style.layout': pairs(LAYOUTS), 'style.texture': pairs(TEXTURES), 'style.markerStyle': pairs(MARKERS),
  'style.typography.font': pairs(FONT_LIST), 'style.typography.fontTitle': {...pairs(FONT_LIST), '': 'comme la police'},
  'style.typography.coordFormat': COORD_NAMES, 'style.typography.dedWrap': WRAP_NAMES, [AMBIANCE_PATH]: pairs(AMBIANCES),
};
/** Nom français d'une valeur de liste (la clé elle-même si elle est inconnue) */
export const valueName = (path: string, value: unknown): string => NAMES[path]?.[String(value)] ?? String(value);
/** Les valeurs d'une liste avec leur nom : [clé, nom] */
export const valueList = (path: string): [string, string][] => Object.entries(NAMES[path] ?? {});
