// Calques personnels (#187, lot 21) : zones et annotations bornées par le schéma (budget du lien partagé), mots vides et flèches sans
// pointe écartés ; flèche : courbe à droite du sens de marche, pointe ouverte symétrique, jamais plus longue que 40 % de la flèche.
import {describe, expect, test} from 'vitest';
import {PosterDocSchema} from '../../src/core/doc/schema.js';
import {parseLenient} from '../../src/core/doc/lenient.js';
import {NOTES_MAX, OUTLINE_MAX, ZONES_MAX} from '../../src/content/enums.js';
import {arrowPath} from '../../src/render/personal-layers.js';

const P = (o: object) => parseLenient(PosterDocSchema, o, () => {});
const pt = {lat: 48.85, lon: 2.35};
describe('schéma', () => {
  test('zones : trois au plus, contours tronqués, trois points au moins ; style par défaut', () => {
    const z = {pts: Array.from({length: 400}, (_, i) => [48.85 + i * 1e-5, 2.35]), name: 'Le Marais'};
    const d = P({places: {zones: Array(5).fill(z)}});
    expect(d.places.zones).toHaveLength(ZONES_MAX); expect(d.places.zones[0]!.pts).toHaveLength(OUTLINE_MAX);
    expect(P({places: {zones: [{pts: [[48, 2], [48.1, 2]]}]}}).places.zones).toEqual([]);
    expect(d.style.zoneStyle).toEqual({color: 'marker', alpha: 0.3, outline: true});
  });
  test('annotations : douze au plus, mot vide et flèche sans pointe écartés, mot tronqué ; style par défaut', () => {
    const d = P({places: {notes: [{kind: 'word', a: pt, text: '   '}, {kind: 'arrow', a: pt}, {kind: 'word', a: pt, text: 'x'.repeat(90)}, ...Array(20).fill({kind: 'arrow', a: pt, b: pt})]}});
    expect(d.places.notes).toHaveLength(NOTES_MAX); expect(d.places.notes[0]!.text).toHaveLength(40);
    expect(d.style.noteStyle).toEqual({color: 'marker', size: 1});
  });
});
describe('mes ajouts : réglages propres à chaque élément', () => {
  const ring = Array.from({length: 6}, (_, i) => [48.85 + i * 1e-3, 2.35 + (i % 2) * 1e-3]);
  test('une zone ou une note sans réglage propre n\'en reçoit pas : elle suit les réglages communs (anciennes affiches inchangées)', () => {
    const d = P({places: {zones: [{pts: ring, name: 'Marais'}], notes: [{kind: 'word', a: pt, text: 'Ici'}]}});
    expect(d.places.zones[0]).toEqual({pts: ring, name: 'Marais'});
    expect(d.places.notes[0]).toEqual({kind: 'word', a: pt, text: 'Ici'});
  });
  test('réglages propres conservés : traitement, encre, opacité, contour, nom écrit, masqué ; taille et encre d\'une note', () => {
    const d = P({places: {zones: [{pts: ring, name: 'A', treatment: 'hatch', color: 'water', alpha: 0.5, outline: false, label: true, hidden: true}],
      notes: [{kind: 'arrow', a: pt, b: pt, color: 'text', size: 1.5, hidden: true}]}});
    expect(d.places.zones[0]).toMatchObject({treatment: 'hatch', color: 'water', alpha: 0.5, outline: false, label: true, hidden: true});
    expect(d.places.notes[0]).toMatchObject({color: 'text', size: 1.5, hidden: true});
  });
  test('couleur dédiée et style de flèche conservés ; champ invalide écarté sans perdre la note', () => {
    const d = P({places: {notes: [{kind: 'arrow', a: pt, b: pt, color: 'custom', ink: '#12ab34', width: 2.5, dash: 'dotted', head: 'filled', curve: 'straight'},
      {kind: 'arrow', a: pt, b: pt, color: 'custom', ink: 'rouge', width: 9, dash: 'wavy'}]}});
    expect(d.places.notes[0]).toMatchObject({color: 'custom', ink: '#12ab34', width: 2.5, dash: 'dotted', head: 'filled', curve: 'straight'});
    expect(d.places.notes).toHaveLength(2); expect(d.places.notes[1]!.ink).toBeUndefined(); expect(d.places.notes[1]!.width).toBeUndefined(); expect(d.places.notes[1]!.dash).toBeUndefined();
  });
  test('valeurs hors bornes ou inconnues : le champ est écarté, l\'élément reste', () => {
    const d = P({places: {zones: [{pts: ring, name: 'A', treatment: 'dots', alpha: 3}]}});
    expect(d.places.zones).toHaveLength(1);
    expect(d.places.zones[0]!.treatment).toBeUndefined(); expect(d.places.zones[0]!.alpha).toBeUndefined();
  });
});
describe('flèche à main levée', () => {
  test('courbe à droite du sens de marche ; pointe symétrique autour de la tangente d\'arrivée ; pointe bornée', () => {
    const A = {x: 0, y: 0}, B = {x: 100, y: 0}, p = arrowPath(A, B, 20);
    expect(p.C.y).toBeGreaterThan(0);   // écran : y vers le bas, à droite en allant vers l'est
    const d = (q: {x: number; y: number}) => Math.hypot(q.x - B.x, q.y - B.y);
    expect(d(p.left)).toBeCloseTo(20); expect(d(p.right)).toBeCloseTo(20);
    expect(arrowPath(A, {x: 10, y: 0}, 20)).toSatisfy((q: ReturnType<typeof arrowPath>) => Math.hypot(q.left.x - 10, q.left.y) <= 4 + 1e-9);
  });
});
