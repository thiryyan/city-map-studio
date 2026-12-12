// Schéma PosterDoc v2 (#125) : valeurs par défaut, bornes, listes, correction champ par champ (jamais de rejet en bloc).
import {describe, expect, test, vi} from 'vitest';
import {DEFAULT_DOC, defaultDoc, normDoc} from '../../src/core/doc/schema.js';
import {parseLenient} from '../../src/core/doc/lenient.js';
import {PosterDocSchema} from '../../src/core/doc/schema.js';
import {getPath, setPath} from '../../src/core/path.js';

import {FALLBACK_DOC} from './support.js';
const N = (o: unknown) => normDoc(o);

describe('chemins', () => {
  test('getPath lit un chemin pointé, undefined si absent ; setPath écrit', () => {
    const o = {a: {b: {c: 3}}};
    expect(getPath(o, 'a.b.c')).toBe(3); expect(getPath(o, 'a.x.c')).toBeUndefined();
    setPath(o, 'a.b.c', 9); expect(o.a.b.c).toBe(9);
  });
});

describe('valeurs par défaut', () => {
  test('document vide, nul ou invalide : toutes les valeurs par défaut', () => {
    for (const x of [{}, null, 'x', 12, []]) expect(N(x)).toEqual(FALLBACK_DOC());
  });
  test('le document par défaut est complet et versionné', () => {
    const d = defaultDoc();
    expect(d.schemaVersion).toBe(2); expect(d.kind).toBe('map');
    expect(Object.keys(d).sort()).toEqual(['illustration', 'kind', 'output', 'places', 'qr', 'schemaVersion', 'style', 'texts', 'wave']);
    expect(d.places.center).toEqual({lat: 47.5861, lon: 1.3359}); expect(d.output).toEqual({format: 'a4', orientation: 'portrait', fileType: 'png', boost: 'none'});
    expect(d.style.typography.illusText.plate.alpha).toBe(0.92); expect(d.illustration.mix.compo).toBe('medallion');
  });
  test('un champ absent reprend son défaut sans toucher aux autres', () => {
    const d = N({places: {zoom: 12}, texts: {title: 'Tours'}});
    expect(d.places.zoom).toBe(12); expect(d.texts.title).toBe('Tours'); expect(d.texts.subtitle).toBe(DEFAULT_DOC.texts.subtitle);
  });
});

describe('correction champ par champ', () => {
  test('nombres hors bornes, listes et énumérations invalides : valeur par défaut, voisins conservés', () => {
    const s = N({places: {zoom: 999, center: {lat: 1, lon: 2}}, style: {margin: -5, layout: 'inconnu', theme: 'x', texture: 'bois', stroke: 2}, output: {format: 'A0', orientation: 'diagonal', fileType: 'gif'}});
    expect(s.places.zoom).toBe(DEFAULT_DOC.places.zoom); expect(s.places.center).toEqual({lat: 1, lon: 2});
    expect(s.style.margin).toBe(DEFAULT_DOC.style.margin); expect(s.style.stroke).toBe(2);
    expect(s.style.layout).toBe('souvenir');   // repli du schéma : un document qui ne nomme pas son gabarit se lit comme avant expect(s.style.texture).toBe(DEFAULT_DOC.style.texture); expect(s.style.theme).toBe('souvenir');
    expect(s.output).toEqual(DEFAULT_DOC.output);
  });
  test('un champ de mauvais type : défaut ; une couleur invalide : défaut de cette couleur seulement', () => {
    const s = N({texts: {title: 12}, style: {colors: {paper: 'rouge', land: '#112233'}, ring: 'oui'}});
    expect(s.texts.title).toBe(DEFAULT_DOC.texts.title); expect(s.style.colors.paper).toBe(DEFAULT_DOC.style.colors.paper); expect(s.style.colors.land).toBe('#112233');
    expect(s.style.ring).toBe(true);
  });
  test('un texte trop long est tronqué, pas rejeté', () => { expect(N({texts: {title: 'a'.repeat(500)}}).texts.title).toHaveLength(200); });
  test('lieux supplémentaires : coordonnées invalides écartées, deux au plus, libellés en chaîne', () => {
    const s = N({places: {markers2: [{lat: 47, lon: 1, label: 'A'}, {lat: 'x', lon: 1}, {lat: 48, lon: 2, label: 7}, {lat: 49, lon: 3}]}});
    expect(s.places.markers2.map(m => m.label)).toEqual(['A', '']);
    expect(s.places.markers2).toHaveLength(2);
  });
  test('itinéraire : points invalides écartés, étapes nommées conservées, moins de deux points : aucun itinéraire', () => {
    const s = N({places: {route: {name: 'B', show: true, pts: [[47, 1], ['x', 2], [47.1, 1.1]], wpts: [{lat: 47, lon: 1, name: 'D'}, {lat: 999, lon: 1}]}}});
    expect(s.places.route!.pts).toHaveLength(2); expect(s.places.route!.wpts).toEqual([{lat: 47, lon: 1, name: 'D'}]);
    expect(N({places: {route: {pts: [[47, 1], ['x', 2]]}}}).places.route).toBeNull();
  });
  test('deuxième lieu : sans centre ou repère valide, aucun', () => {
    expect(N({places: {place2: {center: {lat: 47, lon: 1}, zoom: 14}}}).places.place2).toBeNull();
    expect(N({places: {place2: {center: {lat: 47, lon: 1}, zoom: 14, marker: {lat: 47, lon: 1}}}}).places.place2).not.toBeNull();
  });
  test('ordre des lignes : permutation complète ou rien', () => {
    const ok = ['date', 'names', 'dedication', 'coords', 'subtitle', 'title'];
    expect(N({style: {typography: {lineOrder: ok}}}).style.typography.lineOrder).toEqual(ok);
    expect(N({style: {typography: {lineOrder: ['title']}}}).style.typography.lineOrder).toBeNull();
  });
  test('ciel : date au format ISO local, fuseau borné ou « auto »', () => {
    expect(N({places: {sky: {when: '2023-09-23T22:00', tz: 120}}}).places.sky).toEqual({when: '2023-09-23T22:00', tz: 120});
    expect(N({places: {sky: {when: 'demain', tz: 9999}}}).places.sky).toEqual({when: '', tz: 'auto'});
  });
  test('image importée : empreinte SHA-256 obligatoire, dimensions arrondies', () => {
    const ref = 'ab'.repeat(32);
    expect(N({illustration: {img: {ref, name: 'x.png', w: 10.4, h: 20}}}).illustration.img).toEqual({ref, name: 'x.png', w: 10, h: 20});
    expect(N({illustration: {img: {ref: 'zz', name: 'x', w: 1, h: 1}}}).illustration.img).toBeNull();
  });
  test('pistes du prompt : textes courts, huit au plus, sans doublon', () => {
    const hints = N({illustration: {prompt: {hints: ['  Pont  ', 'Pont', '', 'a'.repeat(200), ...Array.from({length: 12}, (_, i) => 'p' + i)]}}}).illustration.prompt.hints;
    expect(hints).toHaveLength(8); expect(hints[0]).toBe('Pont'); expect(hints[1]).toHaveLength(80);
  });
  test('textes de l\'illustration : positions libres bornées, valeurs forgées corrigées champ par champ', () => {
    const s = N({kind: 'illustration', style: {typography: {illusText: {style: 'vintage', color: '#abcdef', off: 99, pos: 'nulle-part', free: {x: 3, y: -1}, ffree: {x: 0.2, y: 0.8},
      plate: {line: 'zigzag', w: 1.5, color: 'auto', alpha: 9}, mix: {pos: 'bottom-right', zone: {title: 'map', foot: 'nope'}}}}}});
    const T = s.style.typography.illusText, D = DEFAULT_DOC.style.typography.illusText;
    expect(T.style).toBe('vintage'); expect(T.color).toBe('#abcdef'); expect(T.off).toBe(D.off); expect(T.pos).toBe(D.pos);
    expect(T.free).toBeNull(); expect(T.ffree).toEqual({x: 0.2, y: 0.8});
    expect(T.plate.line).toBe('solid'); expect(T.plate.w).toBe(1.5); expect(T.plate.alpha).toBe(D.plate.alpha); expect(T.plate.color).toBe('auto');
    expect(T.mix.pos).toBe('bottom-right'); expect(T.mix.zone).toEqual({title: 'map', foot: 'illustration'});
  });
  test('un champ inconnu est ignoré', () => { expect((N({inconnu: 1, places: {x: 2}}) as Record<string, unknown>).inconnu).toBeUndefined(); });
});

describe('parseLenient', () => {
  test('journalise chaque correction', () => {
    const log = vi.fn();
    parseLenient(PosterDocSchema, {places: {zoom: 'x'}, style: {theme: 'zzz'}}, log);
    expect(log.mock.calls.map(c => c[0])).toEqual(['places.zoom', 'style.theme']);
  });
  test('une erreur à la racine donne un document par défaut', () => { expect(parseLenient(PosterDocSchema, 'x', () => {})).toEqual(FALLBACK_DOC()); });
});
