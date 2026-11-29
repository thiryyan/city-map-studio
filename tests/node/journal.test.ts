// Journal d'emprises (src/render/layout-journal.ts, lot 2 H2, #126) : genres, sections, choix de l'élément le plus haut, libellés.
import {describe, expect, test} from 'vitest';
import {SECTION_OF, kindOf, labelOf, pickEntry} from '../../src/render/layout-journal.js';
import type {JournalEntry} from '../../src/core/ui-state.js';

const e = (key: string, x1: number, y1: number, x2: number, y2: number): JournalEntry => {
  const kind = ['map', 'illustration', 'plate', 'ornament', 'sky'].includes(key) ? key as JournalEntry['kind'] : kindOf(key);
  return {key, kind, section: SECTION_OF[kind], bbox: {x1, y1, x2, y2}};
};
describe('genres et sections', () => {
  test('une clé de ligne donne son genre ; les clés inconnues restent des textes', () => {
    expect(['title', 'subtitle', 'dedication', 'names', 'date', 'coords', 'marker'].map(kindOf)).toEqual(['title', 'subtitle', 'dedication', 'names', 'date', 'coords', 'marker']);
    expect(kindOf('attribution')).toBe('attribution'); expect(kindOf('legend')).toBe('legend'); expect(kindOf('plate:bloc')).toBe('text');
  });
  test('chaque genre a une section « étape.section » d\'une des quatre étapes', () => {
    for (const s of Object.values(SECTION_OF)) expect(s).toMatch(/^(story|place|look|object)\.[a-z]+$/);
    expect(SECTION_OF.title).toBe('story.title'); expect(SECTION_OF.marker).toBe('place.marker'); expect(SECTION_OF.plate).toBe('look.plates');
  });
  test('libellé lu par les lecteurs d\'écran', () => {
    expect(labelOf(e('title', 0, 0, 1, 1), 'Blois')).toBe('Titre : Blois, toucher pour modifier');
    expect(labelOf(e('map', 0, 0, 1, 1))).toBe('Carte, toucher pour modifier');
  });
});
describe('élément le plus haut', () => {
  const list = [e('map', 0, 0, 100, 100), e('marker', 40, 40, 60, 60), e('title', 10, 70, 90, 80), e('plate', 5, 65, 95, 95), e('ornament', 0, 0, 100, 100)];
  test('texte > repère > plaque > ornement > carte', () => {
    expect(pickEntry(list, 50, 75)?.kind).toBe('title');   // texte sur plaque
    expect(pickEntry(list, 50, 50)?.kind).toBe('marker');
    expect(pickEntry(list, 50, 90)?.kind).toBe('plate');
    expect(pickEntry(list, 20, 20)?.kind).toBe('ornament');
  });
  test('à rang égal, le plus petit ; hors de tout : null', () => {
    expect(pickEntry([e('map', 0, 0, 100, 100), e('sky', 20, 20, 60, 60), e('illustration', 0, 0, 100, 100)], 30, 30)?.kind).toBe('sky');
    expect(pickEntry(list, 200, 200)).toBeNull();
    expect(pickEntry([e('title', 10, 10, 10, 20)], 10, 15)).toBeNull();   // boîte vide
  });
});
