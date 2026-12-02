// « Décrire en mots » (#142) : le prompt, la lecture de la réponse et le rapport, sous Node.
// 46 réponses de test (tests/fixtures/describe/ : style ChatGPT, style Gemini, hors vocabulaire, hostiles, et trois réponses réelles de Claude,
// ChatGPT et Gemini du 01/12/2026, porte 4), lues avec leurs attentes (cases.json, relues une à une). Propriétés de tout le lot : aucune exception, aucun champ modifié hors liste
// blanche, document d'origine intact, aucune pollution de prototype, résultat accepté tel quel par le schéma.
import {readFileSync} from 'node:fs';
import {describe, expect, test} from 'vitest';
import {normDoc, type PosterDoc} from '../../src/core/doc/schema.js';
import {PROMPT_MAX_BYTES, REQUEST_MAX, buildDescribePrompt, byteLength, cleanRequest} from '../../src/features/describe-prompt.js';
import {MAX_PROPOSALS, MAX_RESPONSE, extractJson, parseDescribe} from '../../src/features/describe-parse.js';
import {RULES, allowedPaths, appliesTo, leafOf, ruleOf, schemaAccepts} from '../../src/features/describe-rules.js';
import {applyVariant} from '../../src/features/variants.js';
import {D} from './support.js';

const dir = new URL('../fixtures/describe/', import.meta.url);
interface Case { file: string; source: 'chatgpt' | 'claude' | 'gemini' | 'hostile'; kind: PosterDoc['kind']; expect: {ok: true; notes: number; proposals: {patch: string[]; texts: string[]; ignored: number; notes: number; empty: boolean}[]} | {ok: false; error: string} }
const cases: Case[] = JSON.parse(readFileSync(new URL('cases.json', dir), 'utf8'));
const text = (c: Case) => readFileSync(new URL(c.file, dir), 'utf8');

/** Chemins des feuilles qui diffèrent entre deux documents */
function diff(a: unknown, b: unknown, path = ''): string[] {
  if (a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a) && !Array.isArray(b))
    return [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap(k => diff((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], path ? `${path}.${k}` : k));
  return JSON.stringify(a) === JSON.stringify(b) ? [] : [path];
}

describe('liste blanche', () => {
  test('chaque règle a un sous-schéma lisible (liste, booléen, nombre borné, couleur ou texte)', () => {
    for (const r of RULES) expect(leafOf(r.path), r.path).not.toBeNull();
  });
  test('ni le type d\'affiche, ni les lieux, ni le titre, les noms, la date, le code QR ou la sortie', () => {
    for (const p of ['kind', 'places.center', 'texts.title', 'texts.names', 'texts.date', 'texts.label1', 'qr.content', 'output.format', 'style.attribution', 'illustration.img'])
      expect(ruleOf(p), p).toBeUndefined();
  });
  test('sous-titre et dédicace sont les seuls textes', () => {
    expect(RULES.filter(r => r.path.startsWith('texts.')).map(r => r.path)).toEqual(['texts.subtitle', 'texts.dedication']);
  });
  test('bornes lues dans le schéma, sans arrondi ni repli', () => {
    expect(leafOf('style.markerSize')).toEqual({t: 'num', min: 10, max: 300});
    expect(schemaAccepts('style.markerSize', 300)).toBe(true);
    expect(schemaAccepts('style.markerSize', 300.5)).toBe(false);
    expect(schemaAccepts('style.theme', 'vaporwave')).toBe(false);
    expect(schemaAccepts('style.folds', 'true')).toBe(false);
    expect(schemaAccepts('style.colors.paper', '#FFF')).toBe(false);
  });
  test('l\'illustration seule n\'a ni carte ni repère ; la carte seule a un gabarit', () => {
    expect(allowedPaths('illustration')).toContain('style.effects.foil');
    expect(allowedPaths('illustration')).not.toContain('style.theme');
    expect(allowedPaths('illustration')).not.toContain('ambiance');
    expect(allowedPaths('map-illustration')).not.toContain('style.layout');
    expect(allowedPaths('map')).toContain('style.layout');
    expect(appliesTo(ruleOf('style.margin')!, 'map-illustration')).toBe(false);
  });
});

describe('le prompt', () => {
  const ask = 'plus chaleureuse, style années 50';
  test('6 Ko au plus, pour chaque type d\'affiche, même avec la demande la plus longue', () => {
    const long = 'é'.repeat(REQUEST_MAX + 200);
    for (const kind of ['map', 'illustration', 'map-illustration'] as const) {
      expect(byteLength(buildDescribePrompt(D({kind}), ask)), kind).toBeLessThanOrEqual(PROMPT_MAX_BYTES);
      expect(byteLength(buildDescribePrompt(D({kind}), long)), kind + ', demande longue').toBeLessThanOrEqual(PROMPT_MAX_BYTES);
    }
  });
  test('contient la demande, le contrat de réponse et tout le vocabulaire permis du type d\'affiche', () => {
    for (const kind of ['map', 'illustration', 'map-illustration'] as const) {
      const p = buildDescribePrompt(D({kind}), ask);
      expect(p).toContain(`« ${ask} »`); expect(p).toContain('"proposals"'); expect(p).toContain('"changes"'); expect(p).toContain('"explanation"');
      for (const r of RULES.filter(x => appliesTo(x, kind))) expect(p, `${kind} : ${r.path}`).toContain(r.path.split('.').pop()!);
      for (const r of RULES.filter(x => !appliesTo(x, kind) && !/colors|effects|ornaments|layers|textScale|texts/.test(x.path))) expect(p, `${kind} : ${r.path} ne doit pas être proposé`).not.toContain(r.path + ' ');
    }
    expect(buildDescribePrompt(D(), ask)).toContain('style.theme (les couleurs suivent) : souvenir');
  });
  test('les gabarits proposés sont ceux du registre, sans Deux lieux, Ciel ni Frise', () => {
    const p = buildDescribePrompt(D(), ask), line = p.split('\n').find(l => l.startsWith('style.layout'))!;
    for (const id of ['souvenir', 'classic', 'fade', 'medallion', 'heart', 'arch', 'travel', 'polaroid', 'typo', 'postcard']) expect(line).toContain(id);
    expect(line).not.toContain('diptych'); expect(line).not.toContain('sky'); expect(line).not.toContain('frieze');
  });
  test('le style seul : ni lieu, ni titre, ni noms, ni date, ni dédicace ne sortent de l\'appareil', () => {
    const doc = D({texts: {title: 'VilleSecrete', subtitle: 'PaysSecret', dedication: 'DedicaceSecrete', names: 'NomsSecrets', date: 'DateSecrete', coordsManual: 'CoordSecrete'},
      places: {markerLabel: 'RepereSecret', center: {lat: 12.3456, lon: 65.4321}}});
    const p = buildDescribePrompt(doc, ask);
    for (const s of ['VilleSecrete', 'PaysSecret', 'DedicaceSecrete', 'NomsSecrets', 'DateSecrete', 'CoordSecrete', 'RepereSecret', '12.3456', '65.4321']) expect(p, s).not.toContain(s);
  });
  test('l\'état reprend les valeurs actuelles, aux chemins de la réponse', () => {
    const p = buildDescribePrompt(D({style: {theme: 'night', effects: {glow: true}}}), ask);
    expect(p).toContain('"style.theme":"night"'); expect(p).toContain('"style.effects.glow":true');
  });
  test('demande nettoyée : espaces repliés, longueur plafonnée ; vide : pas de prompt', () => {
    expect(cleanRequest('  plus \n\n  chaleureuse\t ')).toBe('plus chaleureuse');
    expect(cleanRequest('x'.repeat(2000))).toHaveLength(REQUEST_MAX);
    expect(buildDescribePrompt(D(), '   \n ')).toBe('');
  });
  test('déterministe', () => { expect(buildDescribePrompt(D(), ask)).toBe(buildDescribePrompt(D(), ask)); });
});

describe('extraction du JSON', () => {
  test('objet nu, bloc de code, texte autour, virgules traînantes', () => {
    expect(extractJson('{"changes":{}}')).toEqual({ok: true, value: {changes: {}}});
    expect(extractJson('Voici :\n```json\n{"changes":{"a":1}}\n```\nMerci')).toEqual({ok: true, value: {changes: {a: 1}}});
    expect(extractJson('{"changes":{"a":1,},}')).toEqual({ok: true, value: {changes: {a: 1}}});
  });
  test('accolades dans les chaînes et dans le texte', () => {
    expect(extractJson('{"changes":{"a":"} { \\" }"}}')).toEqual({ok: true, value: {changes: {a: '} { " }'}}});
    expect(extractJson('le style {années 50} puis {"proposals":[]}')).toEqual({ok: true, value: {proposals: []}});
  });
  test('prend l\'objet qui porte « proposals » ou « changes » avant un exemple vide', () => {
    expect(extractJson('{} puis {"proposals":[1]}')).toEqual({ok: true, value: {proposals: [1]}});
    expect(extractJson('{"autre":1}')).toEqual({ok: true, value: {autre: 1}});
  });
  test('refus : vide, trop longue, tronquée, invalide, sans objet', () => {
    expect(extractJson('')).toMatchObject({ok: false, error: expect.stringContaining('Rien')});
    expect(extractJson('{"a":"' + 'x'.repeat(MAX_RESPONSE))).toMatchObject({ok: false, error: expect.stringContaining('trop longue')});
    expect(extractJson('{"proposals":[{"changes":{"a":')).toMatchObject({ok: false, error: expect.stringContaining('coupée')});
    expect(extractJson('{"a":NaN}')).toMatchObject({ok: false, error: expect.stringContaining('invalide')});
    expect(extractJson('pas de json')).toMatchObject({ok: false, error: expect.stringContaining('Aucun bloc JSON')});
  });
  test('texte de 20 Ko en accolades non fermées : lu en temps linéaire', () => {
    const t0 = performance.now(); extractJson('{'.repeat(MAX_RESPONSE)); extractJson('{"a":'.repeat(4000)); expect(performance.now() - t0).toBeLessThan(200);
  });
});

describe('les réponses de test', () => {
  test('au moins 30 réponses, de plusieurs IA et hostiles', () => {
    expect(cases.length).toBeGreaterThanOrEqual(30);
    for (const s of ['chatgpt', 'gemini', 'hostile']) expect(cases.filter(c => c.source === s).length, s).toBeGreaterThanOrEqual(8);
    expect(cases.filter(c => c.source === 'claude').length, 'claude').toBeGreaterThanOrEqual(1);
    expect(cases.some(c => !c.expect.ok)).toBe(true);
  });

  for (const c of cases) describe(c.file, () => {
    const doc = D({kind: c.kind}), before = JSON.stringify(doc), res = () => parseDescribe(text(c), doc);

    test('aucune exception, document d\'origine intact, prototype intact', () => {
      expect(res).not.toThrow(); res();
      expect(JSON.stringify(doc)).toBe(before);
      expect(({} as Record<string, unknown>).polluted).toBeUndefined(); expect(Object.prototype.hasOwnProperty.call(Object.prototype, 'polluted')).toBe(false);
    });
    test('ce que l\'application en tire est celui qu\'on a relu', () => {
      const r = res(), e = c.expect;
      expect(r.ok).toBe(e.ok);
      if (!r.ok || !e.ok) { if (!r.ok && !e.ok) expect(r.error.startsWith(e.error.trim())).toBe(true); return; }
      expect(r.proposals.length).toBe(e.proposals.length); expect(r.notes.length).toBe(e.notes);
      r.proposals.forEach((p, i) => {
        const x = e.proposals[i];
        expect(Object.keys(p.patch), `proposition ${i + 1}`).toEqual(x.patch); expect(Object.keys(p.texts)).toEqual(x.texts);
        expect(p.ignored.length).toBe(x.ignored); expect(p.notes.length).toBe(x.notes); expect(p.empty).toBe(x.empty);
      });
    });
    test('aucun champ hors liste blanche ne change, et le résultat est valide pour le schéma', () => {
      const r = res(); if (!r.ok) return;
      expect(r.proposals.length).toBeLessThanOrEqual(MAX_PROPOSALS);
      const allowed = new Set(allowedPaths(c.kind));
      for (const p of r.proposals) {
        const next = applyVariant(doc, {patch: p.patch, texts: p.texts});
        for (const path of diff(doc, next)) expect(allowed.has(path), `« ${path} » modifié hors liste blanche`).toBe(true);
        expect(diff(normDoc(next), next), 'valide pour le schéma').toEqual([]);
        expect(p.empty).toBe(diff(doc, next).length === 0);
        expect(p.title.length).toBeLessThanOrEqual(60); expect(p.explanation.length).toBeLessThanOrEqual(400);
        for (const l of [...p.lines, ...p.ignored, ...p.notes]) expect(l.length).toBeGreaterThan(3);
      }
    });
    test('chaque valeur refusée est signalée ; rien n\'est corrigé en silence', () => {
      const r = res(); if (!r.ok) return;
      for (const p of r.proposals) {
        const next = applyVariant(doc, {patch: p.patch, texts: p.texts});
        // ce qui est appliqué est ce que le document avait ou ce que l'IA a écrit, tel quel : aucune valeur hors liste, bornes ou format
        for (const path of diff(doc, next)) { const v = path.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], next); if (!path.startsWith('texts.')) expect(schemaAccepts(path, v), path).toBe(true); }
      }
    });
  });
});

describe('application', () => {
  const doc = D();
  const one = (changes: Record<string, unknown>, kind: PosterDoc['kind'] = 'map') => {
    const d = D({kind}), r = parseDescribe(JSON.stringify({proposals: [{title: 't', explanation: 'e', changes}]}), d);
    if (!r.ok) throw new Error(r.error);
    return {d, p: r.proposals[0], next: applyVariant(d, {patch: r.proposals[0].patch, texts: r.proposals[0].texts})};
  };
  test('un thème pose ses couleurs ; une couleur écrite l\'emporte, quel que soit l\'ordre', () => {
    const a = one({'style.theme': 'night', 'style.colors.marker': '#112233'}).next, b = one({'style.colors.marker': '#112233', 'style.theme': 'night'}).next;
    expect(a.style.theme).toBe('night'); expect(a.style.colors.paper).toBe('#0B192C'); expect(a.style.colors.marker).toBe('#112233');
    expect(b.style).toEqual(a.style);
  });
  test('une ambiance pose thème, polices, gabarit, repère, papier et effets ; un réglage écrit l\'emporte', () => {
    const {next} = one({ambiance: 'ancienne', 'style.folds': false});
    expect(next.style.theme).toBe('sepia'); expect(next.style.typography.font).toBe('garamond'); expect(next.style.texture).toBe('aged');
    expect(next.style.ornaments.compass).toBe(true); expect(next.style.folds).toBe(false);
  });
  test('seul ce qui change figure dans le correctif ; les sous-objets sont complets', () => {
    const {p} = one({'style.effects.glow': true, 'style.typography.textScale.title': 120});
    expect(Object.keys(p.patch).sort()).toEqual(['effects', 'typography']);
    expect(p.patch.effects).toEqual({...doc.style.effects, glow: true});
    expect(p.patch.typography!.font).toBe(doc.style.typography.font);
  });
  test('une valeur déjà en place ne fait pas un changement', () => {
    const r = one({'style.theme': 'souvenir', 'style.folds': false}); expect(r.p.empty).toBe(true); expect(r.p.lines).toEqual([]);
  });
  test('les textes : seulement sous-titre et dédicace, espaces repliés', () => {
    const {p, next} = one({'texts.subtitle': '  Notre\n  Loire ', 'texts.dedication': 'Pour toujours', 'texts.title': 'Paris'});
    expect(p.texts).toEqual({subtitle: 'Notre Loire', dedication: 'Pour toujours'}); expect(next.texts.title).toBe(doc.texts.title);
    expect(p.ignored).toHaveLength(1);
  });
  test('un texte masqué sur l\'affiche est signalé', () => {
    const d = D({style: {typography: {show: {dedication: false}}}}), r = parseDescribe('{"changes":{"texts.dedication":"Salut"}}', d);
    expect(r.ok && r.proposals[0].notes[0]).toContain('masquée');
  });
  test('le gabarit : Deux lieux et Ciel jamais, un gabarit de carte oui', () => {
    expect(one({'style.layout': 'diptych'}).p.ignored[0]).toContain('état propre'); expect(one({'style.layout': 'sky'}).p.empty).toBe(true);
    expect(one({'style.layout': 'postcard'}).next.style.layout).toBe('postcard');
  });
  test('illustration seule : rien de la carte ; carte + illustration : pas de gabarit ni de marge', () => {
    const i = one({'style.theme': 'night', ambiance: 'nuit', 'style.typography.font': 'bebas', 'style.effects.foil': true}, 'illustration');
    expect(i.p.ignored).toHaveLength(2); expect(i.next.style.theme).toBe(doc.style.theme); expect(i.next.style.typography.font).toBe('bebas');
    const m = one({'style.layout': 'heart', 'style.margin': 8, 'style.theme': 'night'}, 'map-illustration');
    expect(m.p.ignored).toHaveLength(2); expect(m.next.style.layout).toBe(doc.style.layout); expect(m.next.style.theme).toBe('night');
  });
  test('contraste faible : prévenu, rien n\'est corrigé', () => {
    const {p, next} = one({'style.colors.text': '#F4EFE6', 'style.colors.paper': '#F4EFE6'});
    expect(p.notes[0]).toContain('contraste'); expect(next.style.colors.text).toBe('#F4EFE6');
  });
  test('l\'adoption ne change que les réglages annoncés : annuler, c\'est revenir au document d\'origine', () => {
    const {d, next} = one({'style.theme': 'night', 'texts.dedication': 'Autre'});
    expect(next).not.toEqual(d);
    expect(diff(d, next).every(p => p.startsWith('style.') || p === 'texts.dedication')).toBe(true);
    expect(applyVariant(d, {patch: {}})).toEqual(d);
  });
});
