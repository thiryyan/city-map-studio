// « Décrire en mots » (#142) : le prompt, la lecture de la réponse et le rapport, sous Node.
// 46 réponses de test (tests/fixtures/describe/ : style ChatGPT, style Gemini, hors vocabulaire, hostiles, et trois réponses réelles de Claude,
// ChatGPT et Gemini du 01/12/2026, porte 4), lues avec leurs attentes (cases.json, relues une à une). Propriétés de tout le lot : aucune exception, aucun champ modifié hors liste
// blanche, document d'origine intact, aucune pollution de prototype, résultat accepté tel quel par le schéma.
import {readFileSync} from 'node:fs';
import {describe, expect, test} from 'vitest';
import {normDoc, type PosterDoc} from '../../src/core/doc/schema.js';
import {PROMPT_MAX_BYTES, REQUEST_MAX, buildDescribePrompt, byteLength, cleanRequest} from '../../src/features/describe-prompt.js';
import {MAX_PROPOSALS, MAX_RESPONSE, extractJson, parseDescribe} from '../../src/features/describe-parse.js';
import {PosterDocSchema} from '../../src/core/doc/schema.js';
import {OPTIONS, RULES, allowedPaths, appliesTo, leafOf, optionsFor, ruleOf, schemaAccepts} from '../../src/features/describe-rules.js';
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
  const ALL = {compo: true, retouch: true, text: true, rings: true, extras: true, adds: true, trip: true, fine: true, mode: 'guided' as const, subject: 'é'.repeat(300)};
  test('28 Ko au plus, pour chaque type d\'affiche, même avec la demande la plus longue, toutes les familles et un sujet', () => {
    const long = 'é'.repeat(REQUEST_MAX + 200);
    for (const kind of ['map', 'illustration', 'map-illustration'] as const) {
      expect(byteLength(buildDescribePrompt(D({kind}), ask)), kind).toBeLessThanOrEqual(PROMPT_MAX_BYTES);
      expect(byteLength(buildDescribePrompt(D({kind}), long)), kind + ', demande longue').toBeLessThanOrEqual(PROMPT_MAX_BYTES);
      expect(byteLength(buildDescribePrompt(D({kind, output: {orientation: 'landscape'}}), long, ALL)), kind + ', tout coché').toBeLessThanOrEqual(PROMPT_MAX_BYTES);
    }
  });
  test('familles facultatives : absentes tant que la case n\'est pas cochée, complètes une fois cochées ; le sujet n\'est écrit que s\'il est donné', () => {
    const base = buildDescribePrompt(D({kind: 'map-illustration'}), ask);
    expect(base).not.toContain('illustration.mix.compo'); expect(base).not.toContain('illustration.bright'); expect(base).not.toContain('illusText'); expect(base).not.toContain('SUJET');
    for (const kind of ['map', 'illustration', 'map-illustration'] as const) {
      const all = buildDescribePrompt(D({kind}), ask, ALL);
      for (const r of RULES.filter(x => x.opt && appliesTo(x, kind))) expect(all, `${kind} : ${r.path}`).toContain(r.path + ' :');
      for (const r of RULES.filter(x => x.opt && !appliesTo(x, kind))) expect(all, `${kind} : ${r.path} ne doit pas être proposé`).not.toContain(r.path + ' :');
      expect(all).toContain('SUJET'); expect(all).toContain('é'.repeat(120)); expect(all).not.toContain('é'.repeat(121));
    }
    expect(buildDescribePrompt(D({kind: 'map-illustration'}), ask, {compo: true})).toContain('illustration.mix.swap');
    expect(buildDescribePrompt(D({kind: 'map-illustration'}), ask, {compo: true})).not.toContain('side-by-side');   // en portrait
    expect(buildDescribePrompt(D({kind: 'map-illustration', output: {orientation: 'landscape'}}), ask, {compo: true})).toContain('side-by-side');
    expect(optionsFor('map')).toEqual(['text', 'rings', 'extras', 'adds', 'trip', 'fine']); expect(optionsFor('illustration')).toEqual(['retouch', 'text']); expect(optionsFor('map-illustration')).toEqual([...OPTIONS]);
  });
  test('dialogue : l\'IA propose, questionne et fait valider avant le JSON ; questions adaptées au type d\'affiche et aux familles cochées', () => {
    const plain = buildDescribePrompt(D({kind: 'map-illustration'}), ask);
    expect(plain).not.toContain('DÉROULEMENT'); expect(plain).toContain('RÉPONSE : un seul bloc JSON');
    const q = (kind: 'map' | 'illustration' | 'map-illustration', o: object) => buildDescribePrompt(D({kind}), ask, {mode: 'guided' as const, ...o});
    const m = q('map-illustration', {compo: true, retouch: true, text: true});
    for (const w of ['DÉROULEMENT', '1. Propose-moi 3 directions', '2. Pose-moi en une seule fois', '3. Résume', '4. Réponds alors par le seul bloc JSON', '5. Si je demande ensuite un ajustement', 'RÉPONSE FINALE (étape 4)', 'composition (forme', 'retouches de l\'image (douce', 'style des textes (']) expect(m, w).toContain(w);
    expect(q('map-illustration', {})).not.toContain('composition (forme'); expect(q('map-illustration', {})).not.toContain('retouches de l\'image (douce'); expect(q('map', {compo: true, retouch: true})).not.toContain('retouches de l\'image (douce');
    expect(q('illustration', {})).not.toContain('densité de la carte'); expect(q('map', {})).toContain('densité de la carte');
    const op = buildDescribePrompt(D({kind: 'map'}), ask, {mode: 'options'});
    expect(op).toContain('DÉROULEMENT (une étape'); expect(op).toContain('1. Propose-moi 3 directions'); expect(op).toContain('Sans me poser d\'autre question'); expect(op).toContain('3 propositions'); expect(op).toContain('RÉPONSE (étape 2)');
    expect(op).not.toContain('2. Pose-moi en une seule fois'); expect(op).not.toContain('DÉROULEMENT GUIDÉ');
    expect(m).toContain('DÉROULEMENT GUIDÉ'); expect(buildDescribePrompt(D({kind: 'map'}), ask, {mode: 'direct'})).not.toContain('DÉROULEMENT');
    expect(q('map', {subject: 'mariage'})).toContain('et le sujet'); expect(q('map', {})).not.toContain('et le sujet');
  });
  test('couverture : chaque réglage du schéma est dans la liste blanche, ou écarté ici avec sa raison', () => {
    const EXCLUDED: Record<string, string> = {
      schemaVersion: 'technique', kind: 'décision du 30/11 : pas le type d\'affiche', places: 'décision du 30/11 : pas les lieux, repères, ciel ; seul l\'aspect de l\'itinéraire (places.route.show, smooth) est proposé', 'texts.title': 'décision du 30/11', 'texts.names': 'décision du 30/11', 'texts.date': 'décision du 30/11',
      'texts.label1': 'décision du 30/11', 'texts.label2': 'décision du 30/11', 'texts.coordsManual': 'coordonnées : un lieu', qr: 'contenu et code QR : jamais proposés', wave: 'onde sonore : contenu propre', output: 'format et fichier : hors style',
      'style.ring': 'contour des formes : détail', 'style.attribution': 'mention des sources : obligatoire', 'style.friezeShift': 'état propre au gabarit Frise', 'style.friezeScale': 'état propre au gabarit Frise', 'style.friezeStyle': 'état propre au gabarit Frise',
      'style.sky': 'état propre au gabarit Ciel', 'style.typography.show': 'ne masque aucun texte', 'style.typography.textScaleBy': 'mémoire interne par gabarit', 'style.typography.lineOrder': 'ordre des lignes : détail', 'style.layerOrder': 'ordre des calques : détail de composition',
      'style.typography.illusText.free': 'position libre en coordonnées', 'style.typography.illusText.ffree': 'position libre en coordonnées', 'style.typography.illusText.fpos': 'position du pied : détail', 'style.typography.illusText.plate.color': 'détail', 'style.typography.illusText.plate.gap': 'détail',
      'style.typography.illusText.map.free': 'position libre', 'style.typography.illusText.map.ffree': 'position libre', 'style.typography.illusText.map.fpos': 'détail', 'style.typography.illusText.mix.free': 'position libre', 'style.typography.illusText.mix.ffree': 'position libre',
      'style.typography.illusText.mix.fpos': 'détail', 'style.typography.illusText.mix.zone': 'zone des textes : détail', 'illustration.fit': 'cadrage : geste', 'illustration.ox': 'cadrage : geste', 'illustration.oy': 'cadrage : geste', 'illustration.upscale': 'qualité d\'export',
      'illustration.img': 'l\'image', 'illustration.prompt': 'consigne du prompt d\'illustration',
      'style.rings.dists': 'ondes : distances saisies à la main',
      'style.loupe.free': 'place de la loupe posée à la main (geste)', 'style.typography.type': 'typographie type : choix fait dans le panneau (#197)', 'style.typography.all': 'typographie par texte : réglage fin fait à la main (#197)', 'style.typography.lines': 'typographie par texte : réglage fin fait à la main (#197)'};
    const un = (n: any): any => { while (n && (n.type === 'optional' || n.type === 'nullable') && n.wrapped) n = n.wrapped; return n; };
    const leaves = (n: any, p: string, o: string[]) => { n = un(n); if (n?.type === 'object') for (const [k, c] of Object.entries(n.entries)) leaves(c, p ? `${p}.${k}` : k, o); else o.push(p); };
    const all: string[] = []; leaves(PosterDocSchema, '', all);
    const have = new Set(RULES.map(r => r.path)), left = all.filter(p => !have.has(p) && !Object.keys(EXCLUDED).some(e => p === e || p.startsWith(e + '.')));
    expect(left, 'réglages ni dans la liste blanche ni écartés : ajoutez-les à RULES (src/features/describe-rules.ts) ou ici, avec la raison').toEqual([]);
    for (const e of Object.keys(EXCLUDED)) expect(all.some(p => p === e || p.startsWith(e + '.')), `exclusion périmée : ${e}`).toBe(true);
  });
  test('contient la demande, le contrat de réponse et tout le vocabulaire permis du type d\'affiche', () => {
    for (const kind of ['map', 'illustration', 'map-illustration'] as const) {
      const p = buildDescribePrompt(D({kind}), ask);
      expect(p).toContain(`« ${ask} »`); expect(p).toContain('"proposals"'); expect(p).toContain('"changes"'); expect(p).toContain('"explanation"');
      for (const r of RULES.filter(x => appliesTo(x, kind) && !x.opt)) expect(p, `${kind} : ${r.path}`).toContain(r.path.split('.').pop()!);
      for (const r of RULES.filter(x => !appliesTo(x, kind) && !x.opt && !/colors|effects|ornaments|layers|textScale|texts/.test(x.path))) expect(p, `${kind} : ${r.path} ne doit pas être proposé`).not.toContain(r.path + ' ');
    }
    expect(buildDescribePrompt(D(), ask)).toContain('les couleurs suivent le thème) : souvenir');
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
  test('ondes de distance : espacement, couleur, style et place des distances proposés par l\'IA, valeurs contrôlées', () => {
    const {next, p} = one({'style.rings.on': true, 'style.rings.mode': 'walk', 'style.rings.walk': 10, 'style.rings.color': 'custom', 'style.rings.ink': '#00aa44', 'style.rings.fade': 'flat', 'style.rings.fill': 'alt', 'style.rings.lblPos': 'arc', 'style.rings.width': 2, 'style.rings.accent': 2});
    expect(next.style.rings).toMatchObject({on: true, mode: 'walk', walk: 10, color: 'custom', ink: '#00aa44', fade: 'flat', fill: 'alt', lblPos: 'arc', width: 2, accent: 2});
    expect(p.ignored).toEqual([]);
    const bad = one({'style.rings.mode': 'zigzag', 'style.rings.walk': 7, 'style.rings.width': 99, 'style.rings.ink': 'rouge'});
    expect(bad.p.ignored.length).toBeGreaterThanOrEqual(3); expect(bad.next.style.rings).toMatchObject({mode: 'auto', walk: 5, width: 1});
  });
  test('Mes ajouts et itinéraire : styles communs et aspect de l\'itinéraire proposés, appliqués en une étape ; sans itinéraire, ignoré', () => {
    const changes = {'style.zoneStyle.color': 'water', 'style.zoneStyle.alpha': 0.5, 'style.zoneStyle.outline': false, 'style.noteStyle.color': 'text', 'style.noteStyle.size': 1.5,
      'style.routeStyle.color': 'frame', 'style.routeStyle.width': 2, 'style.routeStyle.dash': true, 'places.route.show': false, 'places.route.smooth': true};
    const route = {pts: [[47.58, 1.33], [47.59, 1.34]], show: true, smooth: false};
    const d = D({places: {route}}), r = parseDescribe(JSON.stringify({proposals: [{title: 't', explanation: 'e', changes}]}), d);
    if (!r.ok) throw new Error(r.error);
    const p = r.proposals[0], next = applyVariant(d, {patch: p.patch, texts: p.texts, places: p.places});
    expect(p.ignored).toEqual([]); expect(p.places).toEqual({route: {show: false, smooth: true}});
    expect(next.style.zoneStyle).toMatchObject({color: 'water', alpha: 0.5, outline: false}); expect(next.style.noteStyle).toMatchObject({color: 'text', size: 1.5}); expect(next.style.routeStyle).toMatchObject({color: 'frame', width: 2, dash: true});
    expect(next.places.route).toMatchObject({show: false, smooth: true}); expect(next.places.route!.pts).toEqual(route.pts); expect(d.places.route!.show).toBe(true);
    expect(p.lines.join(' ')).toContain('Teinte des zones : Repère → Eau'); expect(p.lines.join(' ')).toContain("Affichage de l'itinéraire : oui → non");
    const none = one({'places.route.show': false, 'style.routeStyle.width': 2});
    expect(none.p.ignored.join(' ')).toContain('aucun itinéraire'); expect(none.p.places).toEqual({}); expect(none.next.style.routeStyle.width).toBe(2);
    const bad = one({'style.zoneStyle.color': 'custom', 'style.zoneStyle.alpha': 0.9, 'style.noteStyle.size': 5, 'style.rings.mode': 'custom'});
    expect(bad.p.ignored).toHaveLength(4); expect(bad.p.empty).toBe(true);
  });
  test('cases « Ondes et loupe », « Mes ajouts et itinéraire », « Tracé et effets fins » : absentes tant que non cochées, valeurs permises une fois cochées', () => {
    const ask = 'plus chaleureuse', off = buildDescribePrompt(D({kind: 'map'}), ask);
    for (const p of ['style.rings.mode', 'style.loupe.zoom', 'style.zoneStyle.color', 'places.route.smooth', 'style.routeStyle.dash', 'style.trace.major', 'style.shadow.dir', 'style.halo.shape']) expect(off, p).not.toContain(p);
    expect(off).not.toContain('style.rings.on');
    const rings = buildDescribePrompt(D({kind: 'map'}), ask, {rings: true});
    expect(rings).toContain('style.rings.mode : auto (automatique) | fixed (pas fixe) | growing (progressif) | walk (minutes à pied)'); expect(rings).not.toMatch(/style\.rings\.mode : [^\n]*custom/);
    expect(rings).toContain('style.rings.step : 100 | 250 | 500 | 1000 | 2000 | 5000'); expect(rings).toContain('style.rings.color : marker'); expect(rings).toContain('style.loupe.zoom :'); expect(rings).not.toContain('style.zoneStyle');
    const extras = buildDescribePrompt(D({kind: 'map'}), ask, {extras: true});
    expect(extras).toContain('style.zoneStyle.color : marker (Repère) | water (Eau)'); expect(extras).not.toMatch(/style\.zoneStyle\.color : [^\n]*custom/); expect(extras).toContain('ce chemin ne crée ni ne déplace rien'); expect(extras).not.toContain('AJOUTS PAR NOMS'); expect(extras).toContain('places.route.smooth :'); expect(extras).not.toContain('style.rings');
    const fine = buildDescribePrompt(D({kind: 'map'}), ask, {fine: true});
    expect(fine).toContain('style.trace.major :'); expect(fine).toContain('style.shadow.dir :'); expect(fine).toContain('style.halo.shape : circle (cercle) | heart (cœur)'); expect(fine).not.toContain('style.rings'); expect(fine).not.toContain('drawn');
    const ill = buildDescribePrompt(D({kind: 'illustration'}), ask, {rings: true, extras: true, fine: true});
    for (const p of ['style.rings', 'style.zoneStyle', 'places.route', 'style.trace']) expect(ill, p).not.toContain(p);
    // les trois cases ne se proposent que sur une affiche avec carte
    expect(optionsFor('illustration')).toEqual(['retouch', 'text']); expect(optionsFor('map-illustration')).toEqual([...OPTIONS]);
    // l'état actuel n'est cité que pour les cases cochées
    expect(off).not.toContain('"style.rings.on"'); expect(rings).toContain('"style.rings.on"'); expect(extras).toContain('"style.routeStyle.width"');
    // le déroulement guidé pose les questions des cases cochées
    const g = buildDescribePrompt(D({kind: 'map'}), ask, {rings: true, extras: true, fine: true, mode: 'guided'});
    expect(g).toContain('ondes de distance et loupe'); expect(g).toContain('mes ajouts'); expect(g).toContain('tracé fin de la carte'); expect(off).not.toContain('tracé fin de la carte');
  });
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

describe('familles facultatives : lecture et adoption (#182)', () => {
  const reply = (changes: Record<string, unknown>) => JSON.stringify({proposals: [{title: 'T', explanation: 'E', changes}]});
  test('composition et retouches : appliquées en un correctif d\'illustration, bornes et valeurs contrôlées', () => {
    const doc = D({kind: 'map-illustration'}), r = parseDescribe(reply({'illustration.mix.compo': 'vignette', 'illustration.mix.vshape': 'square', 'illustration.mix.size': 60, 'illustration.mix.px': 20, 'illustration.bright': 15, 'illustration.vintage': 'light', 'illustration.mix.cut': 99}), doc);
    expect(r.ok).toBe(true); if (!r.ok) return;
    const p = r.proposals[0];
    expect(p.illus.mix).toMatchObject({compo: 'vignette', vshape: 'square', size: 60, px: 20}); expect(p.illus.bright).toBe(15); expect(p.illus.vintage).toBe('light');
    expect(p.ignored.join(' ')).toContain('hors bornes'); expect(p.empty).toBe(false);
    expect(p.lines.join(' ')).toContain('Composition'); expect(p.lines.join(' ')).toContain('Luminosité : 0 → 15'); expect(p.lines.join(' ')).toContain('selon la composition → 20');
    const next = applyVariant(doc, {patch: p.patch, texts: p.texts, illus: p.illus});
    expect(next.illustration.mix.compo).toBe('vignette'); expect(next.illustration.mix.cut).toBeNull(); expect(doc.illustration.mix.compo).toBe('medallion');
    expect(normDoc(next)).toBeTruthy();
  });
  test('côte à côte demande le paysage ; composition sans effet hors Carte + illustration', () => {
    expect(parseDescribe(reply({'illustration.mix.compo': 'side-by-side'}), D({kind: 'map-illustration'}))).toMatchObject({ok: true, proposals: [{empty: true}]});
    const land = parseDescribe(reply({'illustration.mix.compo': 'side-by-side'}), D({kind: 'map-illustration', output: {orientation: 'landscape'}}));
    expect(land.ok && land.proposals[0].illus.mix?.compo).toBe('side-by-side');
    const m = parseDescribe(reply({'illustration.mix.compo': 'fade'}), D({kind: 'map'}));
    expect(m.ok && m.proposals[0].empty).toBe(true);
  });
  test('style des textes : couleur « auto » ou #rrggbb, plaques, positions propres au type d\'affiche', () => {
    const doc = D({kind: 'illustration'});
    const r = parseDescribe(reply({'style.typography.illusText.color': '#FFAA00', 'style.typography.illusText.shadow': '', 'style.typography.illusText.plate.line': 'double', 'style.typography.illusText.pos': 'bottom-left',
      'style.typography.illusText.mix.pos': 'top-left', 'style.typography.illusText.outline': 'rouge'}), doc);
    expect(r.ok).toBe(true); if (!r.ok) return;
    const t = r.proposals[0].patch.typography!.illusText;
    expect(t.color).toBe('#FFAA00'); expect(t.shadow).toBe(''); expect(t.plate.line).toBe('double'); expect(t.pos).toBe('bottom-left'); expect(t.mix.pos).toBe(doc.style.typography.illusText.mix.pos);
    expect(r.proposals[0].ignored).toHaveLength(2);   // position de Carte + illustration sans effet ici ; « rouge » n'est pas une couleur
  });
});
