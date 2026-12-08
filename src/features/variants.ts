/* City Map Studio — Variantes (#127, lot 3 H2) : neuf correctifs de style tirés du document courant, fonction pure (sans DOM, sans
 * état global, testée sous Node). Un correctif est un `Partial<PosterDoc['style']>` ; il indique s'il change les couleurs ou le
 * tracé de la carte (`needsOwnMap`) : trois variantes ont leur propre carte (thèmes, ambiances), six partagent la carte du document
 * (polices, gabarit de même cadre, papier, repère, ornements, dorure).
 * Règles : jamais l'état courant ; jamais deux fois le même résultat ; déterministe pour un même document et un même tirage
 * (graine) ; respecte le type d'affiche (illustration seule : ni gabarit, ni repère, ni carte).
 * Rendu et adoption : src/view/variants-grid.ts et src/ui/step-variants.tsx. */
import {AMBIANCES, FONT_LIST, LAYOUTS, MARKERS, TEXTURES, THEMES} from '../content/config.js';
import type {PosterDoc} from '../core/doc/schema.js';
import {withScene} from '../core/scene.js';
import {geom} from '../render/layout.js';
import {traitsOf} from '../content/layouts/index.js';

type Style = PosterDoc['style'];
/** Correctif de style d'une variante : sous-objets (polices, effets, ornements) toujours complets */
export type StylePatch = Partial<Style>;
/** Textes qu'une proposition de « Décrire en mots » peut changer (#142) : sous-titre et dédicace */
export type TextPatch = Partial<Pick<PosterDoc['texts'], 'subtitle' | 'dedication'>>;
/** Composition et retouches de l'illustration qu'une proposition de « Décrire en mots » peut changer (famille facultative, #182) */
export type IllusPatch = Partial<Pick<PosterDoc['illustration'], 'zoom' | 'bright' | 'contrast' | 'satur' | 'vintage' | 'grain' | 'paper' | 'flat' | 'mix'>>;
/** Éléments de « Mes ajouts » et itinéraire créés par une proposition de « Décrire en mots » (lieux déjà cherchés : coordonnées sûres ; posés par applyAdds, src/features/describe-resolve.ts) */
export interface AddedItems { route?: NonNullable<PosterDoc['places']['route']>; zones?: PosterDoc['places']['zones']; notes?: PosterDoc['places']['notes'] }
/** Affichage de l'itinéraire qu'une proposition de « Décrire en mots » peut changer : visible, lissé (jamais le tracé lui-même) */
export type PlacesPatch = {route?: Partial<Pick<NonNullable<PosterDoc['places']['route']>, 'show' | 'smooth'>>};
export interface Variant {
  /** Identifiant stable pour un document et un tirage (clé de cache, de liste et de test) */
  id: string;
  /** Nom accessible : « Variante 3 : thème Nuit, gabarit Médaillon » */
  label: string;
  patch: StylePatch;
  /** Textes changés avec le style (lot 3 de l'Horizon 3, #142 : « Décrire en mots » ; les Variantes n'en changent jamais) */
  texts?: TextPatch;
  /** Composition et retouches de l'illustration (« Décrire en mots » seulement) */
  illus?: IllusPatch;
  /** Affichage de l'itinéraire (« Décrire en mots » seulement) */
  places?: PlacesPatch;
  /** Vrai si le correctif change les couleurs ou le tracé de la carte : sa vignette demande sa propre carte */
  needsOwnMap: boolean;
}

export const VARIANT_COUNT = 9, OWN_MAP_COUNT = 3;
/** Effets qui changent le tracé de la carte (les autres se dessinent sur la carte déjà rendue) */
const MAP_EFFECTS = ['hatch', 'outline', 'pencil', 'glow', 'waterlines', 'dots', 'parkHatch', 'riso', 'halo', 'quarter', 'waterOutline', 'parkOutline', 'shadows', 'halftone', 'watercolor'];
/** Gabarits qui exigent un état propre (deuxième lieu, date du ciel) : jamais proposés d'un toucher */
const SHARED_AXES = ['fonts', 'layout', 'paper', 'marker', 'finish'] as const;
type Axis = typeof SHARED_AXES[number];

// ---------- Graine ----------
/** Générateur pseudo-aléatoire déterministe (mulberry32) */
function prng(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** Empreinte (FNV-1a) d'un texte */
function hash(s: string): number { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
const shuffled = <T,>(a: readonly T[], rnd: () => number): T[] => { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };

// ---------- Outils ----------
const names = {
  theme: (k: string) => THEMES[k]?.name ?? k,
  layout: (k: string) => LAYOUTS.find(l => l[0] === k)?.[1] ?? k,
  font: (k: string) => FONT_LIST.find(f => f[0] === k)?.[1] ?? k,
  texture: (k: string) => TEXTURES.find(t => t[0] === k)?.[1] ?? k,
  marker: (k: string) => MARKERS.find(m => m[0] === k)?.[1] ?? k,
};
/** Style obtenu en appliquant le correctif */
export const styleWith = (style: Style, patch: StylePatch): Style => ({...JSON.parse(JSON.stringify(style)), ...JSON.parse(JSON.stringify(patch))});
/** Le document avec le style corrigé (copie) */
export const applyVariant = (doc: PosterDoc, v: Pick<Variant, 'patch' | 'texts' | 'illus' | 'places'>): PosterDoc => {
  const next: PosterDoc = {...JSON.parse(JSON.stringify(doc)), style: styleWith(doc.style, v.patch)};
  if (v.texts) Object.assign(next.texts, v.texts);
  if (v.illus) Object.assign(next.illustration, JSON.parse(JSON.stringify(v.illus)));
  if (v.places?.route && next.places.route) Object.assign(next.places.route, v.places.route);
  return next;
};
/** Empreinte de ce qui fait la carte : couleurs, tracé, calques */
const mapKey = (s: Style) => JSON.stringify([s.theme, s.colors, MAP_EFFECTS.map(k => s.effects[k]), s.layers, s.layerTone, s.stroke, s.waterScale, s.trace, s.focusRadius, s.shadow, s.halftone, s.coast, s.layerOrder, s.print]);
/** Dimensions (px entiers) du cadre de chaque carte du document pour une vignette de référence */
const frames = (doc: PosterDoc, W: number, H: number) => withScene({doc, ui: {}}, () => JSON.stringify(geom(doc, W, H).places.map(p => [Math.round(p.rect.w), Math.round(p.rect.h), p.main ?? null])));
const REF = [300, 424] as const;

/** Vrai si le correctif change la carte (couleurs, tracé ou taille du cadre) */
export function changesMap(doc: PosterDoc, patch: StylePatch): boolean {
  const next = applyVariant(doc, {patch});
  return mapKey(next.style) !== mapKey(doc.style) || frames(next, ...REF) !== frames(doc, ...REF);
}

/** Correctif d'une ambiance, comme applyAmbiance (src/features/presets.ts) pour le type d'affiche */
export function ambiancePatch(doc: PosterDoc, k: string): StylePatch | null {
  const a = AMBIANCES.find(x => x[0] === k); if (!a) return null;
  const p = a[2], s = doc.style, patch: StylePatch = {
    theme: p.theme, colors: {...THEMES[p.theme].c}, texture: p.texture,
    typography: {...s.typography, font: p.font, fontTitle: p.fontTitle},
  };
  patch.markerStyle = p.markerStyle;
  patch.effects = {...Object.fromEntries(Object.keys(s.effects).map(e => [e, false])), ...(p.fx || {})} as Style['effects'];
  patch.ornaments = {...s.ornaments, scale: false, compass: false, grid: false, neatline: false, cartouche: false, legend: false, ...(p.orn || {})};
  if (doc.kind === 'map') patch.layout = p.layout;
  if (p.folds != null) patch.folds = p.folds;
  return patch;
}
const themePatch = (k: string): StylePatch => ({theme: k, colors: {...THEMES[k].c}});

// ---------- Génération ----------
/** Neuf variantes distinctes du document pour le tirage `seed` (0, 1, 2…) */
export function generateVariants(doc: PosterDoc, seed = 0): Variant[] {
  // La graine ignore les effets (dorure, lueur…) : les basculer ne rebat pas les ambiances et gabarits proposés (#182)
  const s = doc.style, illus = doc.kind === 'illustration', rnd = prng(hash(JSON.stringify([doc.kind, {...s, effects: null}, doc.output.orientation, doc.output.format])) ^ Math.imul(seed + 1, 2654435761));
  const seen = new Set<string>([JSON.stringify(s)]);
  const out: {patch: StylePatch; parts: string[]; own: boolean}[] = [];
  const accept = (patch: StylePatch, parts: string[], own: boolean): boolean => {
    const next = styleWith(s, patch), key = JSON.stringify(next);
    if (seen.has(key) || changesMap(doc, patch) !== own) return false;
    seen.add(key); out.push({patch, parts, own}); return true;
  };

  // Cartes propres : ambiances et thèmes de couleurs distinctes entre elles et de l'état courant
  if (!illus) {
    const pool: {patch: StylePatch; part: string; theme: string}[] = [];
    for (const a of shuffled(AMBIANCES, rnd)) { const p = ambiancePatch(doc, a[0]); if (p) pool.push({patch: p, part: `ambiance « ${a[1]} »`, theme: p.theme!}); }
    for (const k of shuffled(Object.keys(THEMES), rnd)) pool.push({patch: themePatch(k), part: `thème ${names.theme(k)}`, theme: k});
    // une ambiance, un thème, puis ce qui reste : de la variété avant le nombre
    const order = [...pool.filter(p => p.part.startsWith('ambiance')).slice(0, 2), ...pool.filter(p => p.part.startsWith('thème')), ...pool];
    const themes = new Set<string>([s.theme]);
    for (const c of order) {
      if (out.length >= OWN_MAP_COUNT) break;
      if (themes.has(c.theme)) continue;
      const parts = [c.part]; if (c.patch.layout && c.patch.layout !== s.layout) parts.push(`gabarit ${names.layout(c.patch.layout)}`);
      if (accept(c.patch, parts, true)) themes.add(c.theme);
    }
  }

  // Cartes partagées : combinaisons de deux ou trois axes qui laissent la carte telle quelle
  const axes: Axis[] = SHARED_AXES.filter(a => !illus || a === 'fonts' || a === 'paper' || a === 'finish') as Axis[];
  const layouts = LAYOUTS.map(l => l[0]).filter(k => traitsOf(k).family === 'map' && !traitsOf(k).frieze && k !== s.layout);
  const fontKeys = FONT_LIST.map(f => f[0]);
  const pick = <T,>(a: readonly T[]): T => a[Math.floor(rnd() * a.length)];
  const target = VARIANT_COUNT;
  for (let tries = 0; out.length < target && tries < 600; tries++) {
    const n = 2 + Math.floor(rnd() * 2), chosen = shuffled(axes, rnd).slice(0, n), patch: StylePatch = {}, parts: string[] = [];
    let typo = s.typography, ornaments = s.ornaments, effects = s.effects;
    for (const ax of chosen) {
      if (ax === 'fonts') {
        const font = pick(fontKeys), title = rnd() < 0.5 ? '' : pick(fontKeys);
        if (font === typo.font && title === typo.fontTitle) continue;
        typo = {...typo, font, fontTitle: title}; patch.typography = typo;
        parts.push(`polices ${names.font(title || font)}${title ? ' et ' + names.font(font) : ''}`);
      } else if (ax === 'layout' && doc.kind === 'map' && layouts.length) {
        const l = pick(layouts); patch.layout = l; parts.push(`gabarit ${names.layout(l)}`);
      } else if (ax === 'paper') {
        const t = pick(TEXTURES.map(x => x[0]).filter(k => k !== s.texture)); patch.texture = t; parts.push(`papier ${names.texture(t).toLowerCase()}`);
        if (rnd() < 0.3) { patch.folds = !s.folds; parts.push(s.folds ? 'sans plis' : 'plis'); }
      } else if (ax === 'marker') {
        const m = pick(MARKERS.map(x => x[0]).filter(k => k !== s.markerStyle)); patch.markerStyle = m; parts.push(`repère ${names.marker(m).toLowerCase()}`);
      } else if (ax === 'finish') {
        const r = rnd();
        if (r < 0.5) { effects = {...effects, foil: !effects.foil}; patch.effects = effects; parts.push(effects.foil ? 'dorure' : 'sans dorure'); }
        else if (!illus) { ornaments = {...ornaments, scale: rnd() < 0.5, compass: rnd() < 0.5, grid: rnd() < 0.3}; patch.ornaments = ornaments; parts.push('ornements'); }
      }
    }
    if (patch.effects) patch.effects = {...patch.effects};
    if (parts.length && accept(patch, parts, false)) { /* variante partagée retenue */ }
  }

  // Ordre d'affichage : les six cartes partagées d'abord (premières vignettes prêtes), puis les cartes propres
  const sorted = [...out.filter(v => !v.own), ...out.filter(v => v.own)].slice(0, target);
  return sorted.map((v, i) => ({
    id: `v${seed}-${hash(JSON.stringify(v.patch)).toString(36)}`,
    label: `Variante ${i + 1} : ${v.parts.join(', ')}`,
    patch: v.patch, needsOwnMap: v.own,
  }));
}
