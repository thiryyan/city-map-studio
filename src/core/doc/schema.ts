/* City Map Studio — Schéma PosterDoc version 2 (#125) : seule source des types, des valeurs par défaut et de la validation.
 * Le type `PosterDoc` se déduit du schéma ; chaque champ porte sa valeur par défaut (`v.optional(…, défaut)`), ses bornes
 * (`minValue`, `maxValue`) et ses listes (`picklist`). Un document invalide est corrigé champ par champ (parseLenient,
 * ./lenient.ts), jamais rejeté en bloc. Découpage : le style se sépare des lieux et des textes, pour qu'une Série partage son
 * style et fasse varier ses lieux et ses dates (lot 3) :
 *   kind (partagé) · places · texts · style (partagé, avec style.typography) · illustration (image : non partagée) · qr et wave (propres à l'affiche) · output (partagé). */
import * as v from 'valibot';
import {FONTS, FORMATS, LAYOUTS, MARKERS, TEXTURES, THEMES, type Colors} from '../../content/config.js';
import * as E from '../../content/enums.js';
import {parseLenient} from './lenient.js';
import {BARS_RE} from '../wave.js';

export const SCHEMA_VERSION = 2;

// ---------- Briques ----------
type Entries = v.ObjectEntries;
const num = (def: number, min: number, max: number) => v.optional(v.pipe(v.number(), v.finite(), v.minValue(min), v.maxValue(max)), def);
const bool = (def: boolean) => v.optional(v.boolean(), def);
const str = (def: string, max = 200) => v.optional(v.pipe(v.string(), v.transform(s => s.slice(0, max))), def);
const pick = <T extends readonly (string | number)[]>(list: T, def: T[number]) => v.optional(v.picklist(list), def);
/** Ordre de calques complet : doublons écartés, calques manquants ajoutés à leur rang d'origine */
export const fullOrder = (a: (typeof E.LAYER_ORDER)[number][]) => { const o = [...new Set(a)];
  E.LAYER_ORDER.forEach((k, i) => { if (!o.includes(k)) o.splice(Math.min(i, o.length), 0, k); }); return o; };
const hex = (def: string) => v.optional(v.pipe(v.string(), v.regex(/^#[0-9A-Fa-f]{6}$/)), def);
/** Objet dont chaque champ porte son défaut : absent ou invalide, il se reconstruit entier */
function obj<E extends Entries>(entries: E) {
  const s = v.object(entries);
  return v.optional(s, () => v.getDefaults(s) as unknown as v.InferOutput<typeof s>);
}
/** Point (projection de Mercator : latitude ±85,06°) */
const LatLon = v.object({lat: v.pipe(v.number(), v.finite(), v.minValue(-85.06), v.maxValue(85.06)), lon: v.pipe(v.number(), v.finite(), v.minValue(-180), v.maxValue(180))});
const latLon = (lat: number, lon: number) => v.optional(LatLon, {lat, lon});
/** Position libre d'un bloc de texte : centre en fraction de la zone */
const PtSchema = v.object({x: v.pipe(v.number(), v.finite(), v.minValue(0), v.maxValue(1)), y: v.pipe(v.number(), v.finite(), v.minValue(0), v.maxValue(1))});
const free = v.optional(v.nullable(PtSchema), null);
const keys = (a: readonly (readonly unknown[])[]) => a.map(x => x[0] as string);
const POS = E.POSITIONS, POS_AUTO = ['auto', ...E.POSITIONS] as const;
const hexOrAuto = (def: string) => v.optional(v.union([v.literal('auto'), v.pipe(v.string(), v.regex(/^#[0-9A-Fa-f]{6}$/))]), def);
const hexOrNone = (def: string) => v.optional(v.union([v.literal(''), v.pipe(v.string(), v.regex(/^#[0-9A-Fa-f]{6}$/))]), def);
const hexOrAutoOrNone = (def: string) => v.optional(v.union([v.literal('auto'), v.literal(''), v.pipe(v.string(), v.regex(/^#[0-9A-Fa-f]{6}$/))]), def);

const SOUVENIR: Colors = THEMES.souvenir.c;
const PLACE = {lat: 47.5861, lon: 1.3359};

// ---------- lieux ----------
/** Lieux de plus que le repère principal : 6 lieux au total (Chronologie, #152 ; 3 auparavant) */
export const MAX_EXTRA_PLACES = 5;
const View = v.object({center: LatLon, zoom: num(14, 1, 22), marker: LatLon, bearing: num(0, -180, 180), pitch: num(0, 0, 45)});
const RouteSchema = v.object({
  name: str(''),
  pts: v.pipe(v.array(v.tuple([LatLon.entries.lat, LatLon.entries.lon])), v.transform(a => a.slice(0, 5000)), v.minLength(2)),
  show: bool(true),
  mode: pick(['gpx', 'drawn'] as const, 'gpx'),   // Tracé manuel (#167) : importé (GPX, IA) ou dessiné au doigt ; champ avec défaut, sans migration (D6)
  smooth: bool(false),                            // « Lissé » : Catmull-Rom → Bézier au rendu ; « Droit » : segments
  wpts: v.optional(v.pipe(v.array(v.object({lat: LatLon.entries.lat, lon: LatLon.entries.lon, name: str('', 80)})), v.transform(a => a.slice(0, 20)))),
});
/** Contour en latitudes et longitudes (#187, lots 20 et 21) : halo tracé au doigt, zone teintée ; tronqué à E.OUTLINE_MAX points */
const outline = (min: number) => v.pipe(v.array(v.tuple([LatLon.entries.lat, LatLon.entries.lon])), v.transform(a => a.slice(0, E.OUTLINE_MAX)), v.minLength(min));
/** Zone et annotation : les champs de style absents héritent des réglages communs (style.zoneStyle, style.noteStyle) ; `hidden` : gardé dans le document,
 *  absent de l'affiche ; `label` : écrit le nom de la zone sur la carte */
/** Champ de style facultatif et tolérant : absent ou invalide, il vaut `undefined` (l'ajout suit les réglages communs) et l'élément reste */
const own = <T extends v.GenericSchema>(schema: T) => v.fallback(v.optional(schema), undefined);
const Zone = v.object({pts: outline(3), name: str('', 80), color: own(v.picklist(E.ZONE_INKS)), ink: own(v.pipe(v.string(), v.regex(/^#[0-9A-Fa-f]{6}$/))), alpha: own(v.pipe(v.number(), v.finite(), v.minValue(0.1), v.maxValue(0.8))),
  outline: own(v.boolean()), treatment: own(v.picklist(E.ZONE_TREATMENTS)), label: own(v.boolean()), hidden: own(v.boolean())});
const Note = v.object({kind: v.picklist(E.NOTE_KINDS), a: LatLon, b: v.optional(LatLon), text: str('', E.NOTE_TEXT_MAX),
  color: own(v.picklist(E.NOTE_INKS)), ink: own(v.pipe(v.string(), v.regex(/^#[0-9A-Fa-f]{6}$/))), size: own(v.pipe(v.number(), v.finite(), v.minValue(0.6), v.maxValue(2))), hidden: own(v.boolean()),
  /** Flèche : épaisseur (× 0,5 à × 3), trait, pointe, courbure */
  width: own(v.pipe(v.number(), v.finite(), v.minValue(0.5), v.maxValue(3))), dash: own(v.picklist(E.ARROW_DASHES)), head: own(v.picklist(E.ARROW_HEADS)), curve: own(v.picklist(E.ARROW_CURVES))});
const places = obj({
  center: latLon(PLACE.lat, PLACE.lon), zoom: num(14, 1, 22), marker: latLon(PLACE.lat, PLACE.lon), markerLabel: str(''),
  /** Orientation de la carte (#187) : direction de la boussole placée en haut, en degrés (0 : nord en haut) */
  bearing: num(0, -180, 180), pitch: num(0, 0, 45),   // perspective (#187, lot 13)
  place2: v.optional(v.nullable(View), null), active: pick([0, 1] as const, 0),
  markerDate: str('', 20),   // Chronologie (#152) : date courte du lieu principal (texte libre : « 2009 », « Juin 2014 »)
  markers2: v.optional(v.pipe(v.array(v.object({lat: LatLon.entries.lat, lon: LatLon.entries.lon, label: str(''), date: str('', 20)})), v.transform(a => a.slice(0, MAX_EXTRA_PLACES))), []),
  numbered: bool(false), linkMarkers: bool(false),
  linkStyle: obj({shape: pick(E.LINK_SHAPES, 'line'), dash: bool(true), color: pick(E.ROUTE_COLORS, 'marker'), width: num(1, 0.5, 3)}),
  route: v.optional(v.nullable(RouteSchema), null),
  /** Halo tracé au doigt (#187, lot 20) : contour lu quand style.halo.shape vaut « drawn » ; vide : cercle */
  haloPts: v.optional(v.pipe(outline(0), v.check(a => a.length === 0 || a.length >= 3, 'contour : trois points au moins')), []),
  /** Calques personnels (#187, lot 21) : zones teintées (quartier dessiné ou choisi), annotations (flèches, mots manuscrits) */
  zones: v.optional(v.pipe(v.array(Zone), v.transform(a => a.slice(0, E.ZONES_MAX))), []),
  notes: v.optional(v.pipe(v.array(Note), v.transform(a => a.filter(n => n.kind === 'word' ? !!n.text.trim() : !!n.b).slice(0, E.NOTES_MAX))), []),
  routePrompt: obj({kind: pick(E.ROUTE_KINDS, 'walk'), loop: bool(false),
    off: v.optional(v.pipe(v.array(v.picklist([0, 1, 2])), v.transform(a => [...new Set(a)].sort())), []), extra: str('', 400), lang: pick(E.LANGS, 'fr')}),
  sky: obj({when: v.optional(v.union([v.literal(''), v.pipe(v.string(), v.regex(/^\d{4}-\d\d-\d\dT\d\d:\d\d$/))]), ''),
    tz: v.optional(v.union([v.literal('auto'), v.pipe(v.number(), v.finite(), v.minValue(-720), v.maxValue(840))]), 'auto')}),
});

// ---------- textes ----------
const texts = obj({title: str('Blois'), subtitle: str('Val de Loire • France'), dedication: str('Là où tout a commencé'), names: str('Alice & Mathias'),
  date: str('Le 23 septembre 2023'), label1: str('Notre rencontre'), label2: str('Notre mariage'), coordsManual: str('')});

// ---------- style ----------
const deco = () => obj({title: pick(E.DECOS, 'plain'), foot: pick(E.FOOT_DECOS, 'plain')});
const illusText = obj({
  style: pick(E.TEXT_STYLES, 'auto'), color: hexOrAuto('auto'), shadow: hexOrAutoOrNone('auto'), outline: hexOrNone(''), off: num(4, 1, 12),
  pos: pick(POS, 'top-center'), free, fpos: pick(POS_AUTO, 'auto'), ffree: free, deco: deco(),
  plate: obj({line: pick(E.PLATE_LINES, 'solid'), w: num(1, 0.5, 3), color: hexOrAuto('auto'), gap: num(1, 0.5, 2.5), fill: hexOrAuto('auto'), alpha: num(0.92, 0, 1)}),
  ftpl: pick(E.FOOT_TEMPLATES, 'classic'),
  map: obj({pos: pick(POS_AUTO, 'auto'), free, fpos: pick(POS_AUTO, 'auto'), ffree: free, deco: deco(), ftpl: pick(E.FOOT_TEMPLATES, 'classic')}),
  mix: obj({pos: pick(POS, 'top-center'), free, fpos: pick(POS_AUTO, 'auto'), ffree: free, deco: deco(),
    zone: obj({title: pick(E.ZONES, 'illustration'), foot: pick(E.ZONES, 'illustration')}), ftpl: pick(E.FOOT_TEMPLATES, 'classic')}),
});
/** Ombre et contour d'un texte (#197), en centièmes de la taille des lettres : décalage de l'ombre (dx, dy), flou, épaisseur du contour */
const FxShadow = v.object({color: hex('#000000'), dx: num(4, -15, 15), dy: num(4, -15, 15), blur: num(0, 0, 30)});
const FxStroke = v.object({color: hex('#FFFFFF'), w: num(3, 0.5, 15)});
/** Réglages d'un texte (#197) : chaque champ absent hérite (d'abord de la typographie type, `typography.all`, puis du document) ;
 *  `shadow` / `stroke` à null : aucun ; absent ou invalide, un champ vaut `undefined` et le reste du réglage est gardé */
export const LineStyleSchema = v.object({
  font: own(v.picklist(Object.keys(FONTS))), weight: own(v.picklist([400, 700] as const)), italic: own(v.boolean()), color: own(v.pipe(v.string(), v.regex(/^#[0-9A-Fa-f]{6}$/))),
  alpha: own(v.pipe(v.number(), v.finite(), v.minValue(0.1), v.maxValue(1))), shadow: own(v.nullable(FxShadow)), stroke: own(v.nullable(FxStroke))});
const typography = obj({
  /** Typographie type (#197) : préréglage appliqué (src/content/typo-types.ts), '' = aucune ; `all` : réglage commun à tous les textes ; `lines` : écarts par texte */
  type: str('', 24), all: v.optional(LineStyleSchema, {}), lines: v.optional(v.record(v.picklist(E.TEXT_STYLE_KEYS), LineStyleSchema), {}),
  font: pick(Object.keys(FONTS), 'serif'), fontTitle: pick(['', ...Object.keys(FONTS)], ''),
  show: obj({title: bool(true), subtitle: bool(true), coords: bool(true), dedication: bool(true), names: bool(true), date: bool(true)}),
  textScale: obj({title: num(100, 30, 250), subtitle: num(100, 30, 250), coords: num(100, 30, 250), dedication: num(100, 30, 250), names: num(100, 30, 250), date: num(100, 30, 250)}),
  textScaleAll: num(100, 40, 200),
  /** Tailles mémorisées par gabarit (#182) : chaque gabarit retrouve les tailles réglées pour lui (clé : identifiant du gabarit) */
  textScaleBy: v.optional(v.record(v.string(), obj({scale: obj({title: num(100, 30, 250), subtitle: num(100, 30, 250), coords: num(100, 30, 250), dedication: num(100, 30, 250), names: num(100, 30, 250), date: num(100, 30, 250)}), all: num(100, 40, 200)})), {}), coordFormat: pick(E.COORD_FORMATS, 'decimal'), dedWrap: pick(E.DED_WRAPS, 'auto'),
  lineOrder: v.optional(v.nullable(v.pipe(v.array(v.string()), v.length(E.LINE_KEYS.length), v.check(a => E.LINE_KEYS.every(k => a.includes(k)), 'ordre incomplet'))), null),
  illusText,
});
const style = obj({
  layout: pick(keys(LAYOUTS), 'souvenir'), theme: pick(Object.keys(THEMES), 'souvenir'),
  colors: obj({paper: hex(SOUVENIR.paper), land: hex(SOUVENIR.land), water: hex(SOUVENIR.water), park: hex(SOUVENIR.park), building: hex(SOUVENIR.building),
    roadMajor: hex(SOUVENIR.roadMajor), roadMinor: hex(SOUVENIR.roadMinor), path: hex(SOUVENIR.path), rail: hex(SOUVENIR.rail), text: hex(SOUVENIR.text),
    frame: hex(SOUVENIR.frame), marker: hex(SOUVENIR.marker)}),
  margin: num(6.5, 3, 12), stroke: num(1, 0.5, 2.5), waterScale: num(1, 0.5, 3), ring: bool(true), attribution: bool(true),
  /** Hiérarchie du tracé (#187) : épaisseur par famille de voies (× l'épaisseur des rues), densité, bout du trait */
  trace: obj({major: num(1, 0.25, 3), minor: num(1, 0.25, 3), path: num(1, 0.25, 3), density: pick(E.DENSITIES, 'full'), cap: pick(E.LINE_CAPS, 'round'),
    bridges: bool(false), tunnels: pick(E.TUNNEL_STYLES, 'faded')}),
  /** Ligne de côte (#187, lot 8) : épaisseur du trait le long des rives (0 = sans), double trait */
  coast: obj({width: num(0, 0, 3), double: bool(false)}),
  /** Ordre des calques (#187, lot 9), du dessous vers le dessus : liste complète, sans doublon (un manquant est remis à sa place d'origine) */
  layerOrder: v.optional(v.pipe(v.array(v.picklist(E.LAYER_ORDER)), v.transform(a => fullOrder(a))), [...E.LAYER_ORDER]),
  layers: obj({parks: bool(true), buildings: bool(true), rail: bool(true), transit: bool(false), nature: bool(false), ferry: bool(false)}),
  texture: pick(keys(TEXTURES), 'none'), folds: bool(false),
  effects: obj({hatch: bool(false), outline: bool(false), pencil: bool(false), glow: bool(false), waterlines: bool(false), dots: bool(false), parkHatch: bool(false),
    riso: bool(false), halo: bool(false), quarter: bool(false), foil: bool(false), waterOutline: bool(false), parkOutline: bool(false),
    shadows: bool(false), halftone: bool(false), watercolor: bool(false), night: bool(false),
    gradient: bool(false)}),   // couleur en dégradé du repère vers le neutre (#187, lot 19)
  /** Noms sur la carte (#187, lot 11) : quartiers et lieux, eau, rues ; taille (× la taille de base) */
  mapLabels: obj({quarters: bool(false), water: bool(false), streets: bool(false), size: num(1, 0.6, 2)}),
  /** Débord du cadre (#187, lot 12) : l'eau continue sur le passe-partout (portée en % de la largeur du cadre) ; le repère dépasse du cadre */
  overflow: obj({water: bool(false), reach: num(8, 3, 20), marker: bool(false)}),
  /** Tirage de la carte (#187, lot 10) : cyanotype, néon, linogravure, taille-douce */
  print: pick(E.PRINT_TONES, 'none'),
  /** Ombres portées des bâtiments (#187, lot 5) : direction de l'ombre (degrés, 0 = vers le nord, sens horaire) et longueur (× la hauteur) */
  shadow: obj({dir: num(135, 0, 359), length: num(1, 0.25, 3)}),
  /** Trame en demi-teinte (#187, lot 6) : départ (bords du cadre ou autour du repère), taille des points (× la trame de base), étendue (%) */
  halftone: obj({from: pick(E.HALFTONE_FROM, 'edges'), size: num(1, 0.5, 2.5), reach: num(30, 10, 60)}),
  /** Intensité de chaque calque (#187) : 1 = sa teinte, moins = mêlée à la terre */
  layerTone: obj({water: num(1, 0.15, 1), parks: num(1, 0.15, 1), buildings: num(1, 0.15, 1), rail: num(1, 0.15, 1),
    transit: num(1, 0.15, 1), nature: num(1, 0.15, 1), ferry: num(1, 0.15, 1)}),
  focusRadius: num(30, 10, 60),
  ornaments: obj({scale: bool(false), compass: bool(false), grid: bool(false), compassStyle: pick(E.COMPASS_STYLES, 'marine'),   // #187, lot 15 : style de la rose,
    neatline: bool(false), cartouche: bool(false), legend: bool(false)}),   // bordure graduée, cartouche ancien, légende des calques
  /** Ondes de distance (#187, lot 17) : cercles autour du repère principal, nombre, distances écrites, pointillés */
  rings: obj({on: bool(false), count: num(3, 1, 6), labels: bool(true), dash: bool(false),
    /** Espacement : automatique (pas rond qui tient dans le cadre), pas fixe, progressif (le double à chaque onde), temps de marche, distances saisies ;
     *  champs avec défaut, sans migration : les affiches existantes gardent le rendu « automatique » */
    mode: pick(E.RING_MODES, 'auto'), step: pick(E.RING_STEPS, 1000), start: pick(E.RING_STARTS, 500), walk: pick(E.RING_WALK_STEPS, 5),
    dists: v.optional(v.pipe(v.array(v.pipe(v.number(), v.finite(), v.minValue(10), v.maxValue(100000))), v.minLength(1), v.transform(a => [...new Set(a)].sort((x, y) => x - y).slice(0, 6))), [300, 1000, 3000]),
    /** Étiquettes : place (haut, arc, angle libre en degrés depuis le haut, sens horaire) */
    lblPos: pick(E.RING_LABEL_POS, 'top'), lblAngle: num(45, 0, 359),
    /** Style : couleur (celle du repère par défaut, une teinte du thème ou « custom » : `ink`), épaisseur (× 0,5 à × 4), profil d'opacité, remplissage entre les ondes, rang de l'onde mise en valeur (0 : aucune) */
    color: pick(E.ZONE_INKS, 'marker'), ink: hex('#d0312d'), width: num(1, 0.5, 4), fade: pick(E.RING_FADES, 'out'), fill: pick(E.RING_FILLS, 'none'), accent: num(0, 0, 6)}),
  /** Loupe (#187, lot 18) : médaillon agrandi (× zoom) relié au repère par un filet ; diamètre en % du petit côté de la carte, place ; `free` : centre du médaillon posé à la main (#197), en fraction de la carte (place « free ») */
  loupe: obj({on: bool(false), zoom: num(3, 1.5, 6), size: num(32, 18, 45), pos: pick(E.LOUPE_POS, 'auto'), free}),
  /** Cadre de la carte (#197) : trait (« auto » : celui du gabarit), épaisseur et éloignement (× la valeur de base), couleur, ombre portée, fondu des bords vers le papier (% du petit côté) */
  cardFrame: obj({line: pick(E.CARD_LINES, 'auto'), width: num(1, 0.4, 4), gap: num(1, 0.3, 3), color: hexOrAuto('auto'), shadow: bool(false), fade: num(0, 0, 30)}),
  /** Forme du halo du souvenir (#187, lot 20) : cercle (d'origine), cœur, contour tracé au doigt (places.haloPts) */
  halo: obj({shape: pick(E.HALO_SHAPES, 'circle')}),
  /** Calques personnels (#187, lot 21) : encre et opacité des zones teintées, contour ; encre et taille des annotations */
  zoneStyle: obj({color: pick(E.ZONE_COLORS, 'marker'), alpha: num(0.3, 0.1, 0.8), outline: bool(true)}),
  noteStyle: obj({color: pick(E.NOTE_COLORS, 'marker'), size: num(1, 0.6, 2)}),
  markerStyle: pick(keys(MARKERS), 'heart'), markerFill: bool(true), markerSize: num(100, 10, 300), markerOpacity: num(1, 0.2, 1),
  /** Déplacement de la frise du gabarit Frise (#167), en part de la largeur et de la hauteur de l'affiche ; (0, 0) : place du gabarit */
  friezeShift: obj({x: num(0, -0.5, 0.5), y: num(0, -0.5, 0.5)}),
  /** Largeur de la frise, en part de la largeur du gabarit (30 à 100 %) */
  friezeScale: num(1, 0.3, 1),
  friezeStyle: pick(E.FRIEZE_STYLES, 'axis'),
  routeStyle: obj({color: pick(E.ROUTE_COLORS, 'marker'), width: num(1, 0.5, 3), dash: bool(false)}),
  sky: obj({lines: bool(true), grid: bool(true), moon: bool(true), planets: bool(true), milky: bool(false)}),
  typography,
});

// ---------- illustration ----------
const Image = v.object({
  ref: v.pipe(v.string(), v.regex(/^[0-9a-f]{64}$/)),
  name: v.optional(v.pipe(v.string(), v.transform(s => s.slice(0, 120) || 'image')), 'image'),
  w: v.pipe(v.number(), v.finite(), v.minValue(1), v.maxValue(100000), v.transform(Math.round)),
  h: v.pipe(v.number(), v.finite(), v.minValue(1), v.maxValue(100000), v.transform(Math.round)),
});
const illustration = obj({
  fit: pick(E.FITS, 'cover'), zoom: num(100, 30, 300), ox: num(0, -1, 1), oy: num(0, -1, 1),
  bright: num(0, -50, 50), contrast: num(0, -50, 50), satur: num(0, -50, 50), vintage: pick(E.VINTAGE, 'none'),
  grain: bool(false), paper: bool(false), flat: bool(false), upscale: bool(false),
  img: v.optional(v.nullable(Image), null),
  prompt: obj({
    hints: v.optional(v.pipe(v.array(v.string()), v.transform(a => [...new Set(a.map(x => x.replace(/\s+/g, ' ').trim().slice(0, 80)).filter(Boolean))].slice(0, E.PISTES_MAX))), []),
    moment: pick(E.MOMENTS.map(m => m[0]), 'any'), season: pick(E.SEASONS.map(m => m[0]), 'any'), palette: pick(E.PALETTES, 'ai'), lang: pick(E.LANGS, 'fr')}),
  mix: obj({compo: pick(E.COMPOSITIONS, 'medallion'), shape: pick(E.SHAPES, 'circle'), pos: pick(E.MIX_POSITIONS, 'bottom'), split: pick(E.SPLITS, 'half'),
    /** Forme de l'illustration dans la vignette (#182) */
    vshape: pick(E.SHAPES, 'arch'),
    /** Taille de la forme, en % de sa taille d'origine (#182) */
    size: num(100, 20, 150),
    /** Position libre de la forme, 0 à 100 (course disponible) ; null : celle de la composition (#182) */
    px: v.optional(v.nullable(num(50, 0, 100)), null), py: v.optional(v.nullable(num(50, 0, 100)), null),
    /** Ligne de jonction des compositions à deux zones (empilé, côte à côte, fondu), en % de l'affiche ; null : celle de la composition (#182) */
    cut: v.optional(v.nullable(num(50, 15, 85)), null),
    /** Les deux images échangent leur rôle : la carte devient le fond, l'illustration entre dans la forme (#182) */
    swap: bool(false)}),
});

// ---------- code QR (#141) : propre à chaque affiche (Séries : « Appliquer à toute la Série ») ----------
const qr = obj({content: str('', E.QR_MAX), kind: pick(E.QR_KINDS, 'url'), caption: str('', E.QR_CAPTION_MAX), pos: pick(E.QR_POS, 'auto'), free,
  size: num(E.QR_DEFAULT_MM, E.QR_MIN_MM, E.QR_MAX_MM), color: hexOrAuto('auto'), bg: hexOrAuto('auto')});

// ---------- onde sonore (#167, D13) : propre à chaque affiche, comme le code QR (ni Série partagée, ni recette) ----------
/** `bars` : une lettre base64url par barre (le niveau 0 à 63 est l'indice de la lettre), de longueur `n` ; vide : aucune onde */
const WaveEntries = {
  bars: v.optional(v.pipe(v.string(), v.regex(BARS_RE), v.maxLength(120)), ''), n: pick(E.WAVE_N, 80), style: pick(E.WAVE_STYLES, 'bars'), pos: pick(E.WAVE_POS, 'auto'), free,
  size: num(E.WAVE_DEFAULT_MM, E.WAVE_MIN_MM, E.WAVE_MAX_MM), color: pick(E.WAVE_COLORS, 'text'), caption: str('', E.WAVE_CAPTION_MAX)};
const WaveSchema = v.pipe(v.object(WaveEntries), v.check(w => w.bars === '' || w.bars.length === w.n, 'barres : longueur différente de n'));
const wave = v.optional(WaveSchema, () => v.getDefaults(v.object(WaveEntries)) as unknown as v.InferOutput<typeof WaveSchema>);

// ---------- sortie ----------
const output = obj({format: pick(keys(FORMATS), 'a4'), orientation: pick(E.ORIENTATIONS, 'portrait'), fileType: pick(E.FILE_TYPES, 'png'), boost: pick(E.PRINT_BOOSTS, 'none')});

/** Document d'affiche, version 2 */
export const PosterDocSchema = v.object({
  schemaVersion: v.optional(v.literal(SCHEMA_VERSION), SCHEMA_VERSION),
  kind: pick(E.KINDS, 'map'), places, texts, style, illustration, qr, wave, output,
});
type Raw = v.InferOutput<typeof PosterDocSchema>;
/** Objet à clés fixes lu aussi par nom de clé calculé (doc.texts[k], doc.style.effects[k]…) */
type Dyn<T extends Record<string, unknown>> = T & {[k: string]: T[keyof T]};
type RawStyle = Raw['style'];
type RawTypo = RawStyle['typography'];
/** Document d'affiche, version 2 (déduit du schéma ; les objets à clés fixes se lisent aussi par clé calculée) */
export type PosterDoc = Omit<Raw, 'texts' | 'style'> & {
  texts: Dyn<Raw['texts']>;
  style: Omit<RawStyle, 'colors' | 'layers' | 'effects' | 'ornaments' | 'typography'> & {
    colors: Dyn<RawStyle['colors']>; layers: Dyn<RawStyle['layers']>; effects: Dyn<RawStyle['effects']>; ornaments: Dyn<RawStyle['ornaments']>;
    typography: Omit<RawTypo, 'show' | 'textScale'> & {show: Dyn<RawTypo['show']>; textScale: Dyn<RawTypo['textScale']>};
  };
};

export type Route = NonNullable<PosterDoc['places']['route']>;
/** Autre vue du gabarit Deux lieux */
export type Place = NonNullable<PosterDoc['places']['place2']>;
/** Point d'une position libre, en fraction ({x, y} de 0 à 1) */
export type Pt = v.InferOutput<typeof PtSchema>;
export type LineStyle = v.InferOutput<typeof LineStyleSchema>;
export type IllusText = PosterDoc['style']['typography']['illusText'];
/** Position et présentation des deux blocs de texte : champs communs aux trois types d'affiche (`zone` : Carte + illustration seulement) */
export interface PosBag { pos: string; free: IllusText['free']; fpos: string; ffree: IllusText['ffree']; deco: IllusText['deco']; ftpl: IllusText['ftpl']; zone?: IllusText['mix']['zone'] }
/** Style des textes résolu pour le type d'affiche : valeurs « auto » remplacées, '' = aucun */
export interface TextStyle { vint: boolean; color: string; shadow: string; outline: string; off: number }
export type Qr = PosterDoc['qr'];

/** Gabarit d'une nouvelle affiche : « Cadre » (#152). Le schéma garde « souvenir » comme valeur de repli : un document ancien qui ne
 *  nomme pas son gabarit, un lien ou un fichier existants se lisent comme avant (rien ne change d'aspect). */
export const NEW_POSTER_LAYOUT = 'classic';
/** Document complet de valeurs par défaut : celui d'une nouvelle affiche (premier lancement, « Tout réinitialiser ») */
export const defaultDoc = (): PosterDoc => { const d = parseLenient(PosterDocSchema, {}) as PosterDoc; d.style.layout = NEW_POSTER_LAYOUT; return d; };
/** Lit un document v2 venu de l'extérieur : chaque champ invalide est corrigé (valeur par défaut) */
/** Polices retirées (#182) → la plus proche : une affiche enregistrée garde une allure voisine au lieu de retomber sur la police par défaut */
const FONT_RENAMED: Record<string, string> = {bodoni: 'serif', italiana: 'marcellus', mono: 'jost', conte: 'satisfy'};
function renameFonts(input: unknown): unknown {
  const t = (input as {style?: {typography?: Record<string, unknown>}} | null)?.style?.typography;
  if (!t || typeof t !== 'object') return input;
  const fix = (x: unknown) => typeof x === 'string' && Object.hasOwn(FONT_RENAMED, x) ? FONT_RENAMED[x] : x;
  if (fix(t.font) === t.font && fix(t.fontTitle) === t.fontTitle) return input;
  const c = JSON.parse(JSON.stringify(input)); c.style.typography.font = fix(t.font); c.style.typography.fontTitle = fix(t.fontTitle);
  return c;
}
export const normDoc = (input: unknown): PosterDoc => parseLenient(PosterDocSchema, renameFonts(input)) as PosterDoc;

/** Document de valeurs par défaut (lecture seule : comparaisons, réinitialisations) */
export const DEFAULT_DOC: PosterDoc = defaultDoc();
