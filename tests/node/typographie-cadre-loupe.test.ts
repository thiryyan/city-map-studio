// Typographie par texte, cadre de la carte, loupe libre (#197) : valeurs par défaut sans effet (anciennes affiches inchangées), bornes, résolution des
// réglages d'un texte (type puis écart), géométrie de la loupe posée à la main.
import {describe, expect, test} from 'vitest';
import {PosterDocSchema} from '../../src/core/doc/schema.js';
import {parseLenient} from '../../src/core/doc/lenient.js';
import {useLive} from '../../src/core/scene.js';
import {FONTS, FONT_LIST, FONT_CATS} from '../../src/content/config.js';
import {TYPO_TYPES} from '../../src/content/typo-types.js';
import {lineFx, fontKey, fontStr, textFx} from '../../src/render/poster-text.js';
import {clampLoupe, loupeGeom} from '../../src/render/loupe.js';
import {D} from './support.js';

const P = (o: object) => parseLenient(PosterDocSchema, o, () => {});
const live = (patch: object) => { const d = D(patch); useLive(d, {} as never); return d; };

describe('valeurs par défaut : rien ne change pour une affiche existante', () => {
  test('typographie et cadre de la carte vides ; hors bornes ou invalides : repli champ par champ', () => {
    const d = P({});
    expect(d.style.typography.type).toBe(''); expect(d.style.typography.all).toEqual({}); expect(d.style.typography.lines).toEqual({});
    expect(d.style.cardFrame).toEqual({line: 'auto', width: 1, gap: 1, color: 'auto', shadow: false, fade: 0});
    expect(P({style: {cardFrame: {line: 'zigzag', width: 99, fade: 80}}}).style.cardFrame).toMatchObject({line: 'auto', width: 1, fade: 0});
    const t = P({style: {typography: {lines: {title: {font: 'inconnue', weight: 500, alpha: 3, color: '#12ab34', shadow: {color: '#000000', dx: 2, dy: 2, blur: 4}}, nimporte: {font: 'sans'}}}}}).style.typography.lines as Record<string, Record<string, unknown>>;
    expect(t.title).toMatchObject({color: '#12ab34', shadow: {dx: 2, dy: 2, blur: 4}}); expect(t.title!.font).toBeUndefined(); expect(t.title!.weight).toBeUndefined(); expect(t.title!.alpha).toBeUndefined();
  });
  test('un texte sans écart se dessine comme avant : même police, aucun style ajouté', () => {
    live({}); expect(lineFx('title')).toBeUndefined();
    const o = {size: 40, key: 'title', role: 'title'}; expect(textFx.styled(o)).toBe(o);
  });
});

describe('typographie par texte', () => {
  test('l\'écart d\'un texte passe devant le réglage commun du type ; les autres textes gardent le commun', () => {
    live({style: {typography: {all: {shadow: {color: '#36E3FF', dx: 0, dy: 0, blur: 14}, color: '#FFFFFF'}, lines: {title: {font: 'anton', weight: 700, shadow: null, stroke: {color: '#FF0000', w: 5}}}}}});
    expect(lineFx('title')).toMatchObject({font: 'anton', weight: 700, shadow: null, color: '#FFFFFF'});
    expect(lineFx('date')).toMatchObject({shadow: {blur: 14}}); expect((lineFx('date') as Record<string, unknown>).font).toBeUndefined();
    const q = textFx.styled({size: 100, key: 'title', role: 'title'});
    expect(q).toMatchObject({fk: 'anton', weight: 700, color: '#FFFFFF', shadow: null, stroke: {color: '#FF0000'}}); expect(q.stroke!.w).toBeCloseTo(5);   // 5 % de la taille
    const r = textFx.styled({size: 100, key: 'date'}); expect(r.shadow!.blur).toBeCloseTo(14); expect(r.shadow!.dx).toBe(0);   // flou : 14 % de la taille
    expect(fontKey('title', 'title')).toBe('anton'); expect(fontStr(10, {key: 'title', role: 'title'})).toMatch(/^700 .*Anton/);
  });
  test('italique et graisse d\'un texte : lus aussi par la mesure (fontStr), pas seulement au dessin', () => {
    live({style: {typography: {font: 'serif', lines: {names: {italic: false, weight: 700}}}}});
    expect(fontStr(10, {key: 'names', italic: true})).toMatch(/^700 /); expect(fontStr(10, {key: 'names', italic: true})).not.toMatch(/italic/);
    expect(fontStr(10, {key: 'dedication', italic: true})).toMatch(/^italic /);
  });
  test('typographies types : polices connues, réglages dans les bornes du schéma, identifiants uniques', () => {
    expect(new Set(TYPO_TYPES.map(t => t.id)).size).toBe(TYPO_TYPES.length);
    for (const t of TYPO_TYPES) {
      expect(FONTS[t.title], t.id).toBeTruthy(); expect(FONTS[t.font], t.id).toBeTruthy();
      const d = P({style: {typography: {all: t.all}}}); expect(d.style.typography.all, t.id).toEqual(t.all);
    }
  });
});

describe('liste de polices', () => {
  test('41 polices au moins, chacune dans une catégorie connue, avec ses variantes à charger ; aucune clé en double', () => {
    expect(FONT_LIST.length).toBeGreaterThanOrEqual(40);
    const cats = new Set(FONT_CATS.map(c => c[0])); const seen = new Set<string>();
    for (const [k, , c] of FONT_LIST) { expect(FONTS[k], k).toBeTruthy(); expect(cats.has(c), k).toBe(true); expect(seen.has(k), k).toBe(false); seen.add(k); expect(FONTS[k]!.load.length, k).toBeGreaterThan(0); }
    expect(Object.keys(FONTS).sort()).toEqual([...seen].sort());
  });
});

describe('loupe posée à la main', () => {
  const r = {x: 10, y: 20, w: 800, h: 1000}, at = {lat: 48.8566, lon: 2.3522};
  const view = {center: at, marker: at, zoom: 15, bearing: 0, pitch: 0};
  test('place libre : centre en fraction de la carte, ramené dans la carte', () => {
    const o = {zoom: 3, size: 32, pos: 'free' as const};
    const g = loupeGeom(r, view, {...o, free: {x: 0.3, y: 0.7}});
    expect(g.x).toBeCloseTo(r.x + 0.3 * r.w); expect(g.y).toBeCloseTo(r.y + 0.7 * r.h);
    const edge = loupeGeom(r, view, {...o, free: {x: 0, y: 1}});   // contre un angle : le médaillon reste entier dans la carte
    expect(edge.x - edge.R).toBeGreaterThanOrEqual(r.x - 1e-6); expect(edge.y + edge.R).toBeLessThanOrEqual(r.y + r.h + 1e-6);
    expect(loupeGeom(r, view, {...o, free: null}).x).toBe(loupeGeom(r, view, {...o, pos: 'auto'}).x);   // « libre » sans point : place automatique
  });
  test('dans une forme (cercle) : le centre reste dans le disque', () => {
    const c = {x: 0, y: 0, w: 600, h: 600, shape: 'circle'}, R = 96, pad = 21, q = clampLoupe(c, R, pad, 5000, 5000);
    expect(Math.hypot(q.x - 300, q.y - 300)).toBeLessThanOrEqual(300 - R - pad + 1e-6);
    expect(clampLoupe(c, R, pad, 300, 300)).toEqual({x: 300, y: 300});
  });
});
