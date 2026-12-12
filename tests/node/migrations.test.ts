// Migrations de PosterDoc (#125) : tables de correspondance exhaustives, documents v1 réels (tests/fixtures/docs-v1/), chaîne v0 → v1 → v2.
import {readdirSync, readFileSync} from 'node:fs';
import {describe, expect, test} from 'vitest';
import * as E from '../../src/content/enums.js';
import {FONTS, FORMATS, LAYOUTS, MARKERS, TEXTURES, THEMES} from '../../src/content/config.js';
import {ENUM_MAPS, v1ToV2} from '../../src/core/doc/migrations/v1-to-v2.js';
import {parseDoc} from '../../src/core/doc/poster-doc.js';
import {DEFAULT_DOC, normDoc, PosterDocSchema} from '../../src/core/doc/schema.js';
import {FALLBACK_DOC} from './support.js';
import {parseLenient} from '../../src/core/doc/lenient.js';

/** Valeurs d'énumération de la version 1 (celles de src/content/config.ts et illusConf avant #125) */
const V1 = {
  mode: ['map', 'illus', 'mix'],
  theme: ['souvenir', 'galerie', 'onyx', 'blanc', 'creme', 'nuit', 'sepia', 'sauge', 'terracotta', 'rose', 'automne', 'marine', 'encre', 'plan', 'riso', 'neon'],
  texture: ['none', 'grain', 'aquarelle', 'kraft', 'toile', 'ancien'],
  markerStyle: ['heartGeo', 'dot', 'heart', 'ring', 'pin', 'star', 'house', 'rings', 'anchor', 'feet'],
  coordFormat: ['dec', 'dms'], dedWrap: ['auto', 'one', 'two'],
  compo: ['med', 'vig', 'hb', 'cote', 'fondu'], mixPos: ['haut', 'centre', 'bas'], split: ['half', 'two'],
  pos: ['hg', 'hc', 'hd', 'mg', 'mc', 'md', 'bg', 'bc', 'bd'], fpos: ['auto', 'hg', 'hc', 'hd', 'mg', 'mc', 'md', 'bg', 'bc', 'bd'],
  deco: ['libre', 'cartouche', 'bandeau', 'etiquette', 'capsule', 'filets', 'arc', 'cachet', 'vertical'],
  ftpl: ['classique', 'pile', 'ligne', 'souvenir', 'carnet', 'colonnes'], zone: ['illus', 'map', 'poster'],
  routeColor: ['marker', 'roadMajor', 'frame'], moment: ['any', 'aube', 'matin', 'midi', 'couchant', 'nuit'], saison: ['any', 'printemps', 'ete', 'automne', 'hiver'],
  palette: ['ia', 'theme', 'photo'],
} as const;
/** Valeurs v2 acceptées par chaque table (listes du schéma) */
const V2: Record<keyof typeof V1, readonly string[]> = {
  mode: E.KINDS, theme: Object.keys(THEMES), texture: TEXTURES.map(t => t[0]), markerStyle: MARKERS.map(m => m[0]), coordFormat: E.COORD_FORMATS, dedWrap: E.DED_WRAPS,
  compo: E.COMPOSITIONS, mixPos: E.MIX_POSITIONS, split: E.SPLITS, pos: E.POSITIONS, fpos: ['auto', ...E.POSITIONS], deco: E.DECOS, ftpl: E.FOOT_TEMPLATES, zone: E.ZONES,
  routeColor: E.ROUTE_COLORS, moment: E.MOMENTS.map(m => m[0]), saison: E.SEASONS.map(m => m[0]), palette: E.PALETTES,
};

describe('tables de correspondance', () => {
  for (const name of Object.keys(V1) as (keyof typeof V1)[]) {
    test(`${name} : chaque valeur v1 a une correspondance v2 reconnue par le schéma`, () => {
      const map = ENUM_MAPS[name] as Record<string, string>;
      for (const v of V1[name]) { expect(map[v], `${name}.${v}`).toBeDefined(); expect(V2[name], `${name}.${v} → ${map[v]}`).toContain(map[v]); }
      expect(new Set(Object.values(map)).size).toBeLessThanOrEqual(Object.values(map).length);
    });
  }
  test('les valeurs v2 sont en anglais kebab-case', () => {
    for (const map of Object.values(ENUM_MAPS)) for (const v of Object.values(map)) expect(v, v).toMatch(/^[a-z]+(-[a-z]+)*$/);
  });
  test('les valeurs inchangées (gabarits, polices, formats…) sont reconnues telles quelles', () => {
    for (const [k] of LAYOUTS) expect(normDoc({style: {layout: k}}).style.layout).toBe(k);
    for (const k of Object.keys(FONTS)) expect(normDoc({style: {typography: {font: k}}}).style.typography.font).toBe(k);
    for (const [k] of FORMATS) expect(normDoc({output: {format: k}}).output.format).toBe(k);
    for (const v of ['png', 'pdf']) expect(normDoc({output: {fileType: v}}).output.fileType).toBe(v);
    // renfort pour l'impression : un document d'avant (sans « boost ») se lit « Aucun », un niveau inconnu aussi
    expect(normDoc({output: {fileType: 'png'}}).output.boost).toBe('none');
    for (const v of ['none', 'light', 'medium', 'strong']) expect(normDoc({output: {boost: v}}).output.boost).toBe(v);
    expect(normDoc({output: {boost: 'enorme'}}).output.boost).toBe('none');
  });
});

describe('documents v1 réels (58 affiches de référence)', () => {
  const dir = new URL('../fixtures/docs-v1/', import.meta.url);
  const files = readdirSync(dir).filter(f => f.endsWith('.json')).sort();
  test('58 documents', () => expect(files).toHaveLength(58));
  test.each(files)('%s : migré en v2 sans aucune correction du schéma', file => {
    const v1 = JSON.parse(readFileSync(new URL(file, dir), 'utf8')) as {schemaVersion: number; poster: Record<string, unknown>};
    expect(v1.schemaVersion).toBe(1);
    const corrections: string[] = [];
    const out = parseLenient(PosterDocSchema, v1ToV2(v1.poster), p => corrections.push(p));
    expect(corrections).toEqual([]);   // rien à corriger : la migration a tout converti
    expect(parseDoc(v1)).toEqual(out);
    // contenu conservé
    const p = v1.poster as Record<string, any>;
    expect(out.texts.title).toBe(p.texts.title); expect(out.places.center).toEqual(p.center); expect(out.places.zoom).toBe(p.zoom);
    expect(out.style.layout).toBe(p.layout); expect(out.style.margin).toBe(p.margin); expect(out.output.orientation).toBe(p.orient);
    expect(out.style.effects).toEqual({...DEFAULT_DOC.style.effects, ...p.fx});   // effets v1 conservés ; effets ajoutés depuis (#187) : éteints expect(out.illustration.img?.ref).toBe(p.illus.img?.ref);
  });
  test('migration idempotente : un document v2 relu ne change pas', () => {
    for (const f of files) {
      const v1 = JSON.parse(readFileSync(new URL(f, dir), 'utf8')), v2 = parseDoc(v1);
      expect(parseDoc(JSON.parse(JSON.stringify(v2)))).toEqual(v2);
    }
  });
});

describe('document v1 par défaut', () => {
  test('le document par défaut de la version 1 (DEFAULT_STATE de 2.0.0, lu par normState) migre vers le document par défaut de la version 2', () => {
    const v1 = JSON.parse(readFileSync(new URL('../fixtures/doc-v1-default.json', import.meta.url), 'utf8'));
    const corrections: string[] = [];
    expect(parseLenient(PosterDocSchema, v1ToV2(v1.poster), p => corrections.push(p))).toEqual(FALLBACK_DOC()); expect(corrections).toEqual([]);
  });
});

describe('états anciens', () => {
  test('texte du ruban (avant #90) : capsule', () => { expect(parseDoc({illusText: {v: 2, deco: {title: 'ruban'}}}).style.typography.illusText.deco.title).toBe('capsule'); });
  test('avant les valeurs Auto (#74) : style Vintage → Auto ; en mode Carte, lettres, ombre et contour reviennent à Auto', () => {
    const s = parseDoc({mode: 'map', illusText: {style: 'vintage', color: '#123456', shadow: '#000000', outline: '#ffffff'}}).style.typography.illusText;
    expect([s.style, s.color, s.shadow, s.outline]).toEqual(['auto', 'auto', 'auto', '']);
    const t = parseDoc({mode: 'illus', illusText: {style: 'vintage', color: '#123456'}}).style.typography.illusText;
    expect([t.style, t.color]).toEqual(['auto', '#123456']);
  });
  test('Carte + illustration : positions reprises de l\'Illustration quand l\'état n\'en a pas (#77)', () => {
    const s = parseDoc({mode: 'mix', illusText: {v: 2, pos: 'bd', fpos: 'hg'}}).style.typography.illusText;
    expect(s.mix.pos).toBe('bottom-right'); expect(s.mix.fpos).toBe('top-left');
  });
  test('état v2 : positions et présentations converties', () => {
    const s = parseDoc({mode: 'mix', mix: {compo: 'cote', shape: 'heart', pos: 'centre', split: 'two'},
      illusText: {v: 2, pos: 'mg', ftpl: 'colonnes', deco: {title: 'cachet', foot: 'filets'}, mix: {pos: 'bd', zone: {title: 'illus', foot: 'poster'}}}});
    expect(s.illustration.mix).toMatchObject({compo: 'side-by-side', shape: 'heart', pos: 'middle', split: 'two-thirds'});
    const T = s.style.typography.illusText;
    expect([T.pos, T.ftpl, T.deco.title, T.deco.foot, T.mix.pos, T.mix.zone.title, T.mix.zone.foot]).toEqual(['middle-left', 'columns', 'seal', 'rules', 'bottom-right', 'illustration', 'poster']);
  });
  test('un document sans rien de connu donne le document par défaut', () => { expect(parseDoc({inconnu: true})).toEqual(FALLBACK_DOC()); });
});

describe('polices retirées (#182)', () => {
  test('Bodoni, Italiana et Mono deviennent la police voisine, les autres restent', () => {
    const f = (font: string, fontTitle: string) => { const t = normDoc({style: {typography: {font, fontTitle}}}).style.typography; return [t.font, t.fontTitle]; };
    expect(f('bodoni', 'italiana')).toEqual(['serif', 'marcellus']); expect(f('mono', '')).toEqual(['jost', '']); expect(f('garamond', 'bangers')).toEqual(['garamond', 'bangers']); expect(f('conte', '')).toEqual(['satisfy', '']);
  });
});
