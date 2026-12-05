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
describe('flèche à main levée', () => {
  test('courbe à droite du sens de marche ; pointe symétrique autour de la tangente d\'arrivée ; pointe bornée', () => {
    const A = {x: 0, y: 0}, B = {x: 100, y: 0}, p = arrowPath(A, B, 20);
    expect(p.C.y).toBeGreaterThan(0);   // écran : y vers le bas, à droite en allant vers l'est
    const d = (q: {x: number; y: number}) => Math.hypot(q.x - B.x, q.y - B.y);
    expect(d(p.left)).toBeCloseTo(20); expect(d(p.right)).toBeCloseTo(20);
    expect(arrowPath(A, {x: 10, y: 0}, 20)).toSatisfy((q: ReturnType<typeof arrowPath>) => Math.hypot(q.left.x - 10, q.left.y) <= 4 + 1e-9);
  });
});
