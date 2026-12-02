/* City Map Studio — Migration PosterDoc version 1 → version 2 (#125).
 * Le document v1 (état nu rangé dans `poster`) est redistribué en parties (kind, places, texts, style, illustration,
 * output), ses champs sont renommés en anglais (waterMult → waterScale, fx → effects, focusR → focusRadius, orn →
 * ornaments, orient → orientation, mode → kind, prompt.pistes → hints, prompt.saison → season) et ses valeurs
 * d'énumération passent en anglais kebab-case par les tables ci-dessous (exhaustives : tests/node/migrations.test.ts).
 * `engine` quitte le document : c'est un réglage de l'appareil (localStorage cms:engine).
 * Aucune validation ici : une valeur inconnue traverse telle quelle, et le schéma (schema.ts) la corrige ensuite champ par champ.
 * Cette migration reprend aussi les corrections d'états d'avant la valeur Auto des textes (#74) et du ruban (#90),
 * que normState appliquait à la lecture. */
type Rec = Record<string, unknown>;

/** Tables de correspondance des valeurs v1 → v2 (clés : toutes les valeurs v1 ; valeur absente de la table : inchangée) */
export const ENUM_MAPS = {
  mode: {map: 'map', illus: 'illustration', mix: 'map-illustration'},
  theme: {souvenir: 'souvenir', galerie: 'gallery', onyx: 'onyx', blanc: 'white', creme: 'cream', nuit: 'night', sepia: 'sepia', sauge: 'sage', terracotta: 'terracotta',
    rose: 'blush', automne: 'autumn', marine: 'navy', encre: 'ink', plan: 'blueprint', riso: 'riso', neon: 'neon'},
  texture: {none: 'none', grain: 'grain', aquarelle: 'watercolor', kraft: 'kraft', toile: 'canvas', ancien: 'aged'},
  markerStyle: {heartGeo: 'heart-geo', dot: 'dot', heart: 'heart', ring: 'ring', pin: 'pin', star: 'star', house: 'house', rings: 'rings', anchor: 'anchor', feet: 'feet'},
  coordFormat: {dec: 'decimal', dms: 'dms'},
  dedWrap: {auto: 'auto', one: 'one-line', two: 'two-lines'},
  compo: {med: 'medallion', vig: 'vignette', hb: 'stacked', cote: 'side-by-side', fondu: 'fade'},
  mixPos: {haut: 'top', centre: 'middle', bas: 'bottom'},
  split: {half: 'half', two: 'two-thirds'},
  pos: {hg: 'top-left', hc: 'top-center', hd: 'top-right', mg: 'middle-left', mc: 'middle-center', md: 'middle-right', bg: 'bottom-left', bc: 'bottom-center', bd: 'bottom-right'},
  fpos: {auto: 'auto', hg: 'top-left', hc: 'top-center', hd: 'top-right', mg: 'middle-left', mc: 'middle-center', md: 'middle-right', bg: 'bottom-left', bc: 'bottom-center', bd: 'bottom-right'},
  deco: {libre: 'plain', cartouche: 'cartouche', bandeau: 'banner', etiquette: 'label', capsule: 'capsule', ruban: 'capsule', filets: 'rules', arc: 'arc', cachet: 'seal', vertical: 'vertical'},
  ftpl: {classique: 'classic', pile: 'stack', ligne: 'line', souvenir: 'souvenir', carnet: 'notebook', colonnes: 'columns'},
  zone: {illus: 'illustration', map: 'map', poster: 'poster'},
  routeColor: {marker: 'marker', roadMajor: 'road-major', frame: 'frame'},
  moment: {any: 'any', aube: 'dawn', matin: 'morning', midi: 'midday', couchant: 'sunset', nuit: 'night'},
  saison: {any: 'any', printemps: 'spring', ete: 'summer', automne: 'autumn', hiver: 'winter'},
  palette: {ia: 'ai', theme: 'theme', photo: 'photo'},
} as const;
type MapName = keyof typeof ENUM_MAPS;

const isObj = (x: unknown): x is Rec => !!x && typeof x === 'object' && !Array.isArray(x);
const obj = (x: unknown): Rec => isObj(x) ? x : {};
const tr = (name: MapName, value: unknown): unknown => typeof value === 'string' && Object.hasOwn(ENUM_MAPS[name], value) ? (ENUM_MAPS[name] as Record<string, string>)[value] : value;
const pick = (o: Rec, ...keys: string[]) => { const r: Rec = {}; for (const k of keys) if (k in o) r[k] = o[k]; return r; };

/** Présentations des blocs : { title, foot } */
function deco(x: unknown): Rec { const o = obj(x); return {title: tr('deco', o.title), foot: tr('deco', o.foot)}; }
/** Un des trois jeux de positions (Illustration, Carte, Carte + illustration) */
function place(o: Rec, key: 'pos' | 'fpos'): unknown { return tr(key, o[key]); }

/** Style et positions des textes (v1 → v2), avec les corrections des états d'avant la valeur Auto */
function illusText(src: unknown, mode: unknown): Rec {
  const o = obj(src), m = obj(o.map), had = Object.keys(o).length > 0;
  const x: Rec = isObj(o.mix) ? o.mix : {pos: o.pos, free: o.free, fpos: o.fpos, ffree: o.ffree};   // avant #77 : positions partagées avec l'Illustration
  const z = obj(x.zone), legacy = o.v !== 2 && had;
  const R: Rec = {
    style: o.style, color: o.color, shadow: o.shadow, outline: o.outline, off: o.off, pos: place(o, 'pos'), free: o.free, fpos: place(o, 'fpos'), ffree: o.ffree,
    deco: deco(o.deco), plate: obj(o.plate), ftpl: tr('ftpl', o.ftpl),
    map: {pos: place(m, 'pos'), free: m.free, fpos: place(m, 'fpos'), ffree: m.ffree, deco: deco(m.deco), ftpl: tr('ftpl', m.ftpl)},
    mix: {pos: place(x, 'pos'), free: x.free, fpos: place(x, 'fpos'), ffree: x.ffree, deco: deco(isObj(o.mix) ? x.deco : undefined),
      zone: {title: tr('zone', z.title), foot: tr('zone', z.foot)}, ftpl: tr('ftpl', isObj(o.mix) ? x.ftpl : undefined)},
  };
  if (legacy) {   // état antérieur aux valeurs Auto : style Vintage → Auto ; affiche Carte : lettres, ombre et contour reviennent à Auto
    if (R.style === 'vintage') R.style = 'auto';
    if (mode === 'map' || !Object.hasOwn(ENUM_MAPS.mode, String(mode))) Object.assign(R, {color: 'auto', shadow: 'auto', outline: ''});
  }
  return R;
}

/** Document v1 (contenu de `poster`) → document v2 (non validé) */
export function v1ToV2(poster: Rec): Rec {
  const s = poster, ill = obj(s.illus), pr = obj(ill.prompt), sky = obj(s.sky), mix = obj(s.mix);
  return {
    schemaVersion: 2,
    kind: tr('mode', s.mode),
    places: {...pick(s, 'center', 'zoom', 'marker', 'markerLabel', 'place2', 'active', 'markerDate', 'markers2', 'numbered', 'linkMarkers', 'linkStyle', 'route', 'routePrompt'),
      sky: pick(sky, 'when', 'tz')},
    texts: {...obj(s.texts), ...pick(s, 'coordsManual')},
    style: {
      ...pick(s, 'layout', 'colors', 'margin', 'stroke', 'ring', 'attribution', 'layers', 'folds', 'markerFill', 'markerSize', 'markerOpacity'),
      theme: tr('theme', s.theme), texture: tr('texture', s.texture), markerStyle: tr('markerStyle', s.markerStyle),
      waterScale: s.waterMult, effects: s.fx, focusRadius: s.focusR, ornaments: s.orn,
      routeStyle: {...obj(s.routeStyle), color: tr('routeColor', obj(s.routeStyle).color)},
      sky: pick(sky, 'lines', 'grid', 'moon', 'planets', 'milky'),
      typography: {...pick(s, 'font', 'fontTitle', 'show', 'textScale', 'textScaleAll', 'lineOrder'),
        coordFormat: tr('coordFormat', s.coordFormat), dedWrap: tr('dedWrap', s.dedWrap), illusText: illusText(s.illusText, s.mode)},
    },
    illustration: {
      ...pick(ill, 'fit', 'zoom', 'ox', 'oy', 'bright', 'contrast', 'satur', 'vintage', 'grain', 'paper', 'flat', 'upscale', 'img'),
      prompt: {hints: pr.pistes, moment: tr('moment', pr.moment), season: tr('saison', pr.saison), palette: tr('palette', pr.palette), lang: pr.lang},
      mix: {compo: tr('compo', mix.compo), shape: mix.shape, pos: tr('mixPos', mix.pos), split: tr('split', mix.split)},
    },
    output: {format: s.format, orientation: s.orient, fileType: s.fileType},
  };
}
