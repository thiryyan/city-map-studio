/* « Décrire en mots » : résolution des noms de lieux avec un géocodeur simulé (aucun réseau). */
import {beforeEach, describe, expect, test, vi} from 'vitest';
const calls: string[] = [];
const PLACES: Record<string, [number, number]> = {'place a': [48.80, 2.30], 'place b': [48.90, 2.40], 'place c': [48.85, 2.35]};
vi.mock('../../src/services/geocoder.js', () => ({geocoder: {
  search: vi.fn(async (q: string) => { calls.push('s:' + q); const p = PLACES[q.toLowerCase()]; if (!p) return []; return [{lat: p[0], lon: p[1], name: q}]; }),
  outline: vi.fn(async (q: string) => { calls.push('o:' + q); const p = PLACES[q.toLowerCase()]; return p ? {name: q, pts: [[p[0], p[1]], [p[0], p[1] + 0.01], [p[0] + 0.01, p[1]]]} : null; }),
}}));
const {resolveAdditions} = await import('../../src/features/describe-resolve.js');
const {readAdditions} = await import('../../src/features/describe-adds.js');
const {D} = await import('./support.js');

const adds = (raw: unknown) => readAdditions(raw, D({kind: 'map'}), [])!;
beforeEach(() => { calls.length = 0; });

describe('résolution des lieux', () => {
  test('cherche chaque nom une fois, dans l\'ordre, zone par contour et le reste par point', async () => {
    const a = adds({route: {steps: ['Place A', 'Place B', 'place a']}, zones: [{place: 'Place C', name: 'Quartier C', treatment: 'outline'}], notes: [{kind: 'word', text: 'Ici', near: 'Place B'}, {kind: 'arrow', from: 'place a', to: 'Place C'}]});
    const prog: string[] = [];
    const r = await resolveAdditions(a, D({kind: 'map'}), (i, n, name) => prog.push(`${i}/${n}:${name}`));
    expect(r.missed).toEqual([]); expect(r.count).toBe(4);
    expect(r.items.route!.pts).toEqual([[48.8, 2.3], [48.9, 2.4], [48.8, 2.3]]); expect(r.items.route!.wpts).toHaveLength(3);
    expect(r.items.zones![0]).toMatchObject({name: 'Quartier C', treatment: 'outline'}); expect(r.items.notes).toHaveLength(2);
    expect(r.items.notes![1]).toMatchObject({kind: 'arrow', b: {lat: 48.85, lon: 2.35}});
    expect(prog).toEqual(['1/3:Place A', '2/3:Place B', '3/3:Place C']);
    expect(calls.filter(c => c.toLowerCase() === 's:place a')).toHaveLength(1);
    expect(r.focus).not.toBeNull();
  });
  test('lieu introuvable : l\'élément est laissé de côté et signalé ; moins de deux étapes : pas d\'itinéraire', async () => {
    const r = await resolveAdditions(adds({route: {steps: ['Place A', 'Nulle part']}, zones: [{place: 'Inconnu, Ville'}], notes: [{kind: 'word', text: 'Ici', near: 'Place B'}]}), D({kind: 'map'}));
    expect(r.items.route).toBeUndefined(); expect(r.items.zones).toBeUndefined(); expect(r.items.notes).toHaveLength(1); expect(r.count).toBe(1);
    expect(r.missed.join(' | ')).toContain('« Nulle part » introuvable'); expect(r.missed.join(' | ')).toContain('moins de deux étapes'); expect(r.missed.join(' | ')).toContain('aucun contour');
  });
  test('le repère n\'est pas cherché : ses coordonnées sont celles de l\'affiche', async () => {
    const doc = D({kind: 'map'}), r = await resolveAdditions(adds({notes: [{kind: 'word', text: 'amour'}, {kind: 'arrow', from: 'Place A', to: '@repere'}]}), doc);
    expect(calls).toEqual(['s:Place A']); expect(r.items.notes![0]!.a).toEqual({lat: doc.places.marker.lat, lon: doc.places.marker.lon}); expect(r.count).toBe(2);
  });
  test('emplacements : sans recherche, répartis dans le cadre (haut au nord, droite à l\'est), zone en ellipse, carte non recadrée', async () => {
    const doc = D({kind: 'map'}), r = await resolveAdditions(adds({zones: [{place: '@bas-droite'}], notes: [{kind: 'word', text: 'a', near: '@haut-gauche'}, {kind: 'arrow', from: '@bas-gauche', to: '@haut-droite'}]}), doc);
    expect(calls).toEqual([]); expect(r.count).toBe(3); expect(r.focus).toBeNull();
    const w = r.items.notes![0]!.a, c = doc.places.center; expect(w.lat).toBeGreaterThan(c.lat); expect(w.lon).toBeLessThan(c.lon);
    const z = r.items.zones![0]!; expect(z.pts).toHaveLength(16); expect(z.name).toBe('Zone en bas à droite');
    expect(z.pts.every(p => p[0] < c.lat && p[1] > c.lon)).toBe(true);
    const ar = r.items.notes![1]!; expect(ar.a.lon).toBeLessThan(ar.b!.lon); expect(ar.a.lat).toBeLessThan(ar.b!.lat);
  });
  test('interruption demandée : rien n\'est cherché de plus', async () => {
    await expect(resolveAdditions(adds({route: {steps: ['Place A', 'Place B']}}), D({kind: 'map'}), undefined, () => true)).rejects.toMatchObject({code: 'ABORTED'});
    expect(calls).toEqual([]);
  });
});
