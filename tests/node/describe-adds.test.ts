/* « Décrire en mots » : ajouts demandés par noms de lieux (lecture stricte, plafonds, lignes affichées, résolution par le géocodeur simulé). */
import {describe, expect, test, vi} from 'vitest';
import {readAdditions, lookupsOf, addsLines, ADD_LOOKUPS_MAX, ADD_STEPS_MAX} from '../../src/features/describe-adds.js';
import {parseDescribe} from '../../src/features/describe-parse.js';
import {buildDescribePrompt, byteLength, PROMPT_MAX_BYTES} from '../../src/features/describe-prompt.js';
import {applyVariant} from '../../src/features/variants.js';
import {applyAdds} from '../../src/features/describe-resolve.js';
import {D} from './support.js';


const rd = (raw: unknown, doc = D({kind: 'map'})) => { const ignored: string[] = []; return {out: readAdditions(raw, doc, ignored), ignored}; };
const route = {name: 'Balade', steps: ['Place de la Concorde, Paris', 'Jardin des Tuileries, Paris', 'Musée du Louvre, Paris']};

describe('lecture des additions', () => {
  test('un itinéraire, une zone, un mot et une flèche valides', () => {
    const {out, ignored} = rd({route, zones: [{place: 'Le Marais, Paris', name: 'Le Marais', treatment: 'hatch', color: 'park'}], notes: [{kind: 'word', text: 'Notre café', near: 'Café de Flore, Paris'}, {kind: 'arrow', from: 'Gare de Lyon, Paris', to: 'Place de la Bastille, Paris', color: 'frame'}]});
    expect(ignored).toEqual([]); expect(out!.route!.steps).toHaveLength(3); expect(out!.zones[0]).toMatchObject({treatment: 'hatch', color: 'park'}); expect(out!.notes).toHaveLength(2);
    expect(lookupsOf(out!)).toHaveLength(7); expect(addsLines(out!, D({kind: 'map'})).at(-1)).toContain('7 lieux');
  });
  test('refuse les coordonnées, les noms trop courts ou trop longs, les caractères de contrôle', () => {
    const {out, ignored} = rd({route: {steps: ['48.85, 2.35', 'Paris', 'ab', 'x'.repeat(200), 'Tour\u0000 Eiffel, Paris']}});
    expect(out).toBeNull(); expect(ignored.join(' | ')).toContain('coordonnées'); expect(ignored.join(' | ')).toContain('trop court'); expect(ignored.join(' | ')).toContain('plus de 120'); expect(ignored.join(' | ')).toContain('contrôle');
    expect(ignored.at(-1)).toContain('au moins deux étapes');
  });
  test('plafonds : étapes, zones et annotations restants, requêtes', () => {
    const steps = Array.from({length: 14}, (_, i) => `Lieu numéro ${i}, Paris`);
    expect(rd({route: {steps}}).out!.route!.steps).toHaveLength(ADD_STEPS_MAX);
    const zones = Array.from({length: 5}, (_, i) => ({place: `Quartier ${i}, Paris`}));
    const r = rd({zones}); expect(r.out!.zones).toHaveLength(3); expect(r.ignored).toHaveLength(2);
    const full = D({kind: 'map', places: {zones: [1, 2, 3].map(i => ({pts: [[0, 0], [0, 1], [1, 1]], name: 'z' + i}))}});
    const f = rd({zones: [{place: 'Quartier A, Paris'}]}, full); expect(f.out).toBeNull(); expect(f.ignored[0]).toContain('a déjà 3 zones');
    const notes = Array.from({length: 30}, (_, i) => ({kind: 'word', text: 'm' + i, near: `Endroit ${i}, Paris`}));
    expect(rd({notes}).out!.notes.length).toBeLessThanOrEqual(12);
    expect(ADD_LOOKUPS_MAX).toBeGreaterThanOrEqual(ADD_STEPS_MAX);
  });
  test('valeurs inconnues, genre inconnu, illustration seule', () => {
    const a = rd({zones: [{place: 'Le Marais, Paris', treatment: 'dots', color: 'custom'}], notes: [{kind: 'poem', text: 'a'}, {kind: 'word', text: 'x'.repeat(41), near: 'Paris, France'}], extra: 1});
    expect(a.out!.zones[0]).toMatchObject({treatment: undefined, color: undefined}); expect(a.ignored.join(' | ')).toContain('genre « poem » inconnu'); expect(a.ignored.join(' | ')).toContain('41 caractères'); expect(a.ignored.join(' | ')).toContain('ajout inconnu');
    const i = rd({route}, D({kind: 'illustration'})); expect(i.out).toBeNull(); expect(i.ignored[0]).toContain('illustration');
    expect(rd('x').ignored[0]).toContain('objet'); expect(rd(undefined).out).toBeNull();
  });
});

describe('le repère de l\'affiche', () => {
  test('« @repere » ou un champ absent désigne le repère ; une flèche sans départ ni arrivée est refusée', () => {
    const {out, ignored} = rd({notes: [{kind: 'word', text: 'amour'}, {kind: 'arrow', from: 'Gare de Lyon, Paris', to: '@repere'}, {kind: 'arrow', to: 'Bastille, Paris'}, {kind: 'arrow'}, {kind: 'arrow', from: '@repere', to: '@repere'}]});
    expect(out!.notes).toHaveLength(3); expect(out!.notes[0]).toMatchObject({near: '@repere'}); expect(lookupsOf(out!)).toEqual(['Gare de Lyon, Paris', 'Bastille, Paris']);
    expect(ignored.join(' | ')).toContain('absents'); expect(ignored.join(' | ')).toContain('identiques');
    expect(addsLines(out!, D({kind: 'map'})).join('\n')).toContain('Mot « amour » près du repère');
  });
});

describe('emplacements du cadre', () => {
  test('« @haut-gauche »… acceptés (accents, majuscules, espaces) pour mots, flèches et zones, sans recherche ; inconnus refusés ; le repère n\'est pas une zone', () => {
    const {out, ignored} = rd({zones: [{place: '@Bas-Droite'}, {place: '@repere'}, {place: '@ailleurs'}], notes: [{kind: 'word', text: 'a', near: '@haut gauche'}, {kind: 'arrow', from: '@bas-gauche', to: '@Centre'}, {kind: 'word', text: 'b', near: '@milieu'}]});
    expect(out!.zones.map(z => z.place)).toEqual(['@bas-droite']); expect(out!.notes).toHaveLength(2); expect(out!.notes[0]).toMatchObject({near: '@haut-gauche'});
    expect(lookupsOf(out!)).toEqual([]); expect(ignored.join(' | ')).toContain('n\'est pas une zone'); expect(ignored.join(' | ')).toContain('« @milieu » inconnu');
    const L = addsLines(out!, D({kind: 'map'})); expect(L.join('\n')).toContain('Zone en bas à droite'); expect(L.join('\n')).toContain('Mot « a » en haut à gauche'); expect(L.join('\n')).toContain('Flèche : bas à gauche → centre'); expect(L.join('\n')).not.toContain('OpenStreetMap');
  });
  test('prompt : les emplacements sont décrits avec les ajouts', () => {
    const p = buildDescribePrompt(D({kind: 'map'}), 'x', {adds: true}); expect(p).toContain('@haut-gauche'); expect(p).toContain('@bas-droite'); expect(p).toContain('EMPLACEMENTS DU CADRE');
    expect(buildDescribePrompt(D({kind: 'map'}), 'x', {trip: true})).not.toContain('EMPLACEMENTS DU CADRE');
  });
});

describe('dans une proposition', () => {
  const answer = JSON.stringify({proposals: [{title: 'Balade', explanation: 'x', additions: {route}}, {title: 'Rien', changes: {}}]});
  test('additions seules : la proposition est adoptable, sans changement de style, avec lignes et sans coordonnées', () => {
    const r = parseDescribe(answer, D({kind: 'map'}));
    expect(r.ok).toBe(true); if (!r.ok) return;
    const [a, b] = r.proposals; expect(a!.empty).toBe(false); expect(a!.adds!.route!.steps).toHaveLength(3); expect(a!.lines.join('\n')).toContain('Place de la Concorde, Paris → Jardin des Tuileries, Paris'); expect(Object.keys(a!.patch)).toHaveLength(0);
    expect(b!.empty).toBe(true);
  });
  test('rien n\'est appliqué par la lecture : applyVariant ignore les additions non résolues', () => {
    const doc = D({kind: 'map'}), r = parseDescribe(answer, doc); if (!r.ok) throw new Error('lecture');
    const next = applyVariant(doc, {id: 'x', label: 'x', patch: {}, places: r.proposals[0]!.places, needsOwnMap: false});
    expect(next.places.route).toEqual(doc.places.route); expect(next.places.zones).toEqual(doc.places.zones);
  });
  test('applyAdds pose zones, annotations et itinéraire résolus, dans les plafonds', () => {
    const doc = D({kind: 'map'}), pts: [number, number][] = [[48.8, 2.3], [48.9, 2.4]];
    applyAdds(doc.places, {route: {name: 'B', pts, show: true, mode: 'gpx', smooth: false}, zones: [1, 2, 3, 4].map(i => ({pts: [[0, 0], [0, 1], [1, 1]] as [number, number][], name: 'z' + i})), notes: [{kind: 'word', a: {lat: 1, lon: 2}, text: 'Salut'}]});
    expect(doc.places.route!.pts).toEqual(pts); expect(doc.places.zones).toHaveLength(3); expect(doc.places.notes).toHaveLength(1);
  });
});

describe('prompt', () => {
  test('bloc d\'ajouts seulement pour la case cochée et une affiche avec carte, sans dépasser le plafond', () => {
    const ask = 'une balade à Paris';
    expect(buildDescribePrompt(D({kind: 'map'}), ask)).not.toContain('PAR NOMS DE LIEUX');
    const a = buildDescribePrompt(D({kind: 'map'}), ask, {adds: true}), t = buildDescribePrompt(D({kind: 'map'}), ask, {trip: true}), ab = buildDescribePrompt(D({kind: 'map'}), ask, {adds: true, trip: true});
    expect(a).toContain('"zones"'); expect(a).toContain('"notes"'); expect(a).not.toContain('"route"'); expect(a).toContain('Jamais de coordonnées');
    expect(t).toContain('"route"'); expect(t).not.toContain('"zones"'); expect(t).not.toContain('"notes"'); expect(t).toContain('ITINÉRAIRE PAR NOMS');
    expect(ab).toContain('"route"'); expect(ab).toContain('"zones"'); expect(ab).toContain('AJOUTS ET ITINÉRAIRE');
    expect(buildDescribePrompt(D({kind: 'illustration'}), ask, {adds: true, trip: true})).not.toContain('PAR NOMS DE LIEUX');
    expect(byteLength(buildDescribePrompt(D({kind: 'map-illustration'}), 'é'.repeat(900), {compo: true, retouch: true, text: true, rings: true, extras: true, adds: true, trip: true, fine: true, mode: 'guided', subject: 'é'.repeat(300)}))).toBeLessThanOrEqual(PROMPT_MAX_BYTES);
  });
});
void vi;
