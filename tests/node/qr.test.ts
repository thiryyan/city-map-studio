// Code QR (#141) : contenu, schéma, emplacements des gabarits, couleurs, taille et lisibilité. Le dessin et le décodage des exports
// sont testés en navigateur (tests/browser/qr.test.ts).
import {describe, expect, test} from 'vitest';
import {FORMATS, THEMES} from '../../src/content/config.js';
import {QR_MAX, QR_MIN_MM, QR_POS} from '../../src/content/enums.js';
import {LAYOUT_DEFS} from '../../src/content/layouts/index.js';
import {QR_PAGE} from '../../src/content/layouts/shared.js';
import {contrast} from '../../src/core/color.js';
import {normDoc} from '../../src/core/doc/schema.js';
import {applyQrToAll, createSeries, posterOf, splitPoster} from '../../src/core/doc/series.js';
import {qrPayload, qrReadability, shortSideMm} from '../../src/core/qr-model.js';
import {useLive} from '../../src/core/scene.js';
import {compile} from '../../src/render/layout-expr.js';
import {geom} from '../../src/render/layout.js';
import {qrEncode, qrInk, qrPlacement} from '../../src/render/poster-qr.js';
import {D} from './support.js';

const url = 'https://example.org/notre-chanson';
describe('contenu du code', () => {
  test('lien https accepté, rien d\'autre', () => {
    expect(qrPayload({kind: 'url', content: url})).toEqual({ok: true, data: url});
    expect(qrPayload({kind: 'url', content: `  ${url}\n`})).toEqual({ok: true, data: url});
    for (const bad of ['http://example.org', 'javascript:alert(1)', 'data:text/html,x', 'ftp://example.org', 'example.org', 'https://', 'https://exa mple.org', '//example.org', 'HTTPS//x'])
      expect(qrPayload({kind: 'url', content: bad}), bad).toEqual({ok: false, reason: 'not-https'});
    expect(qrPayload({kind: 'url', content: ''})).toEqual({ok: false, reason: 'empty'});
    expect(qrPayload({kind: 'url', content: 'https://example.org/' + 'a'.repeat(QR_MAX)})).toEqual({ok: false, reason: 'too-long'});
  });
  test('message libre : texte quelconque, 300 caractères au plus, retours à la ligne gardés', () => {
    expect(qrPayload({kind: 'text', content: 'Pour toi, toujours.\r\nA.'})).toEqual({ok: true, data: 'Pour toi, toujours.\nA.'});
    expect(qrPayload({kind: 'text', content: 'http://x'}).ok).toBe(true);   // un message n'est pas un lien : rien à vérifier
    expect(qrPayload({kind: 'text', content: '   '})).toEqual({ok: false, reason: 'empty'});
    expect(qrPayload({kind: 'text', content: 'é'.repeat(QR_MAX + 1)})).toEqual({ok: false, reason: 'too-long'});
  });
  test('l\'encodeur tient 300 caractères et reste déterministe', () => {
    const a = qrEncode(url)!, b = qrEncode(url)!;
    expect(a.size).toBeGreaterThanOrEqual(21); expect((a.size - 17) % 4).toBe(0);
    for (let y = 0; y < a.size; y++) for (let x = 0; x < a.size; x++) expect(a.getModule(x, y)).toBe(b.getModule(x, y));
    const big = qrEncode('é'.repeat(QR_MAX))!; expect(big).not.toBeNull(); expect(big.size).toBeLessThanOrEqual(177);
  });
});

describe('schéma', () => {
  test('valeurs par défaut : aucun code, 22 mm, emplacement automatique', () => {
    expect(D().qr).toEqual({content: '', kind: 'url', caption: '', pos: 'auto', size: 22, color: 'auto'});
  });
  test('chaque champ invalide reprend sa valeur par défaut, sans migration', () => {
    const q = normDoc({schemaVersion: 2, qr: {content: 'x'.repeat(500), kind: 'audio', caption: 'y'.repeat(200), pos: 'nulle-part', size: 5, color: 'rouge'}}).qr;
    expect(q.content).toHaveLength(QR_MAX); expect(q.kind).toBe('url'); expect(q.caption).toHaveLength(60); expect(q.pos).toBe('auto'); expect(q.size).toBe(22); expect(q.color).toBe('auto');
    expect(normDoc({schemaVersion: 2, qr: {size: 51}}).qr.size).toBe(22);
    expect(normDoc({schemaVersion: 2}).qr).toEqual(D().qr);   // un document d'avant le lot 2 se lit sans migration
    expect(normDoc({schemaVersion: 2, qr: {pos: 'map-bl', size: 30, color: '#112233'}}).qr).toMatchObject({pos: 'map-bl', size: 30, color: '#112233'});
  });
});

describe('emplacements des gabarits', () => {
  test('chaque gabarit déclare des emplacements connus, uniques et évaluables ; les coins d\'affiche aussi', () => {
    const env = {W: 620, H: 877, U: 620, m: 40, land: 0, q: 100, qh: 120, map: {x: 40, y: 40, w: 540, h: 600}, rects: [{x: 0, y: 0, w: 1, h: 1}], sky: {x: 0, y: 0, w: 1, h: 1}, text: {}, box: {x: 0, y: 0, w: 1, h: 1}};
    for (const l of LAYOUT_DEFS) {
      expect(l.qr?.length, l.id).toBeGreaterThan(0);
      const ids = l.qr!.map(s => s.id); expect(new Set(ids).size).toBe(ids.length);
      for (const s of l.qr!) { expect(QR_POS as readonly string[], `${l.id}/${s.id}`).toContain(s.id); for (const z of [s.portrait, s.landscape]) for (const k of ['x', 'y']) expect(Number.isFinite(Number(compile(String(z[k]))(env))), `${l.id}/${s.id}/${k}`).toBe(true); }
    }
    expect(QR_PAGE.map(s => s.id).every(i => (QR_POS as readonly string[]).includes(i))).toBe(true);
  });
});

describe('couleurs', () => {
  test('contraste ≥ 4,5:1 entre modules et fond pour tous les thèmes, couleur du texte ou noir', () => {
    for (const [name, th] of Object.entries(THEMES)) {
      const c = (th as {c: {paper: string; text: string}}).c, ink = qrInk(c, 'auto');
      expect(contrast(ink.modules, ink.panel), name).toBeGreaterThanOrEqual(4.5);
    }
    expect(qrInk({paper: '#FFFFFF', text: '#CCCCCC'}, 'auto')).toEqual({modules: '#000000', panel: '#FFFFFF'});   // texte trop clair : noir
    expect(qrInk({paper: '#101820', text: '#F0E8D8'}, 'auto')).toEqual({modules: '#101820', panel: '#F0E8D8'});   // papier sombre : code sombre sur fond clair
    expect(qrInk({paper: '#FFFFFF', text: '#111111'}, '#112233').modules).toBe('#112233');
  });
});

describe('lisibilité à l\'impression', () => {
  test('module en mm par format ; trop fin ou trop grand signalé', () => {
    const ok = qrReadability(29, 22); expect(ok).toHaveLength(FORMATS.length); expect(ok.every(r => r.ok)).toBe(true); expect(ok[0].moduleMm).toBeCloseTo(0.759, 2);
    const dense = qrReadability(73, 20); expect(dense.every(r => r.why === 'dense')).toBe(true);
    const large = qrReadability(29, 50).find(r => r.format === '10x15')!; expect(large.why).toBe('large');
    expect(shortSideMm('a4')).toBe(210); expect(shortSideMm('10x15')).toBe(100);
  });
});

describe('placement : gabarits × orientations × formats', () => {
  const sizes = (format: string, land: boolean): [number, number] => {
    const f = FORMATS.find(x => x[0] === format)!, short = 620, long = Math.round(short * f[3] / f[2]); return land ? [long, short] : [short, long];
  };
  test('le bloc tient dans l\'affiche, le symbole fait au moins la taille demandée, l\'emplacement automatique évite le texte', () => {
    let n = 0;
    for (const l of LAYOUT_DEFS) for (const land of [false, true]) for (const format of ['a4', '10x15'])
      for (const caption of ['', 'Scannez pour écouter notre chanson']) {
        const doc = D({style: {layout: l.id}, output: {format, orientation: land ? 'landscape' : 'portrait'}, qr: {content: url, caption}});
        const [W, H] = sizes(format, land); useLive(doc, {});
        const g = geom(doc, W, H), P = qrPlacement(g, W, H)!, label = `${l.id} ${land ? 'paysage' : 'portrait'} ${format}${caption ? ' légende' : ''}`;
        expect(P, label).not.toBeNull();
        expect(P.x, label).toBeGreaterThanOrEqual(0); expect(P.y, label).toBeGreaterThanOrEqual(0); expect(P.x + P.w, label).toBeLessThanOrEqual(W); expect(P.y + P.h, label).toBeLessThanOrEqual(H);
        expect(P.sym.w / g.U * shortSideMm(format), label).toBeGreaterThanOrEqual(22 - 0.01);   // jamais plus petit que demandé (22 mm)
        expect(l.qr!.map(s => s.id), label).toContain(P.slot);
        n++;
      }
    expect(n).toBe(LAYOUT_DEFS.length * 8);
  });
  test('l\'emplacement choisi est respecté, un emplacement inconnu du gabarit vaut automatique, sans contenu valide : aucun bloc', () => {
    const base = {style: {layout: 'classic'}, qr: {content: url}};
    let doc = D({...base, qr: {content: url, pos: 'map-tl'}}); useLive(doc, {});
    expect(qrPlacement(geom(doc, 620, 877), 620, 877)!.slot).toBe('map-tl');
    doc = D({...base, qr: {content: url, pos: 'page-br'}}); useLive(doc, {});
    const auto = qrPlacement(geom(doc, 620, 877), 620, 877)!; expect(auto.slot).toMatch(/^map-/);
    doc = D({...base, qr: {content: 'http://non', kind: 'url'}}); useLive(doc, {}); expect(qrPlacement(geom(doc, 620, 877), 620, 877)).toBeNull();
  });
  test('affiches illustrées : coins de l\'affiche', () => {
    for (const kind of ['illustration', 'map-illustration']) {
      const doc = D({kind, qr: {content: url}}); useLive(doc, {}); const P = qrPlacement(geom(doc, 620, 877), 620, 877)!;
      expect(P.slot, kind).toMatch(/^page-/);
    }
  });
});

describe('Séries : un code par affiche', () => {
  test('le code suit l\'affiche, « Appliquer à toute la Série » le copie partout', () => {
    let s = createSeries(D({qr: {content: url, caption: 'Notre chanson'}}), 'Nos villes');
    const first = s.items[0].id; expect(s.items[0].qr.content).toBe(url);
    s = {...s, items: [...s.items, {...structuredClone(s.items[0]), id: 'secondeaffiche', qr: D().qr}]};
    expect(posterOf(s, 'secondeaffiche').qr.content).toBe('');
    const edited = posterOf(s, first); edited.qr.content = 'https://example.org/autre';
    const r = splitPoster(s, first, edited); expect(r.itemChanged).toBe(true); expect(r.sharedChanged).toBe(false);
    expect(r.series.items.find(i => i.id === 'secondeaffiche')!.qr.content).toBe('');
    const all = applyQrToAll(r.series, first);
    expect(all.items.map(i => i.qr.content)).toEqual(['https://example.org/autre', 'https://example.org/autre']);
    expect(all.items[1].qr).not.toBe(all.items[0].qr);   // copies indépendantes
    expect(applyQrToAll(r.series, 'inconnue')).toBe(r.series);
  });
});
