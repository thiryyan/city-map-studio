// Socle : bus d'événements typé, version de l'application, mesures de performance.
import {beforeEach, describe, expect, test, vi} from 'vitest';
import '../../src/core/cms.js';
import {build} from '../../src/core/build.js';
import {emit, on} from '../../src/core/events.js';
import {perf} from '../../src/core/perf.js';

describe('bus d\'événements', () => {
  test('abonnement, détail, désabonnement', () => {
    const got: unknown[] = []; const off = on('layer:synced', () => got.push('x'));
    emit('layer:synced'); off(); emit('layer:synced');
    expect(got).toEqual(['x']);
  });
  test('le détail arrive à l\'abonné', () => {
    const seen = vi.fn(); const off = on('illus:loaded', seen);
    emit('illus:loaded', true); off();
    expect(seen).toHaveBeenCalledWith(true);
  });
});

describe('build.label', () => {
  test('SemVer, ancien format daté, valeur inconnue', () => {
    expect(build.label('2.0.0-alpha.2+3522713')).toBe('2.0.0-alpha.2 (3522713)');
    expect(build.label('2.0.0')).toBe('2.0.0');
    expect(build.label('cms-2026-11-28-3522713')).toBe('28/11/2026 (3522713)');
    expect(build.label('cms-2026-11-28')).toBe('28/11/2026');
    expect(build.label('x')).toBe('x'); expect(build.label('')).toBe('inconnue'); expect(build.label()).toBe('inconnue');
  });
});
describe('perf', () => {
  const P = () => perf;
  beforeEach(() => vi.useFakeTimers());

  test('add : arrondi, détail, événement perf:mesure, journal borné à 200', () => {
    const seen = vi.fn(); const off = on('perf:mesure', seen);
    const m = P().add('reglage', 123.6, 'x'); off();
    expect(m).toMatchObject({k: 'reglage', ms: 124, info: 'x'}); expect(seen).toHaveBeenCalledWith(m);
    for (let i = 0; i < 250; i++) P().add('autre', i);
    expect(P().log.length).toBe(200);
  });
  test('ok : budgets tenus ou dépassés, mesure sans budget toujours bonne', () => {
    expect(P().ok({k: 'reglage', ms: 400, info: '', at: 0})).toBe(true);
    expect(P().ok({k: 'reglage', ms: 401, info: '', at: 0})).toBe(false);
    expect(P().ok({k: 'export-a4', ms: 6000, info: '', at: 0})).toBe(true);
    expect(P().ok({k: 'export-a3', ms: 99999, info: '', at: 0})).toBe(true);
  });
  test('start / end : la mesure se clôt à la bonne source, une seule fois', () => {
    P().start('export-a4', 'worker');
    expect(P().end('export-a4', 'page')).toBeNull();
    vi.advanceTimersByTime(0);
    const m = P().end('export-a4', 'worker');
    expect(m?.k).toBe('export-a4'); expect(m?.info).toBe('worker');
    expect(P().end('export-a4', 'worker')).toBeNull();
  });
  test('start / end : une mesure jamais aboutie (plus de 10 s) est abandonnée', () => {
    vi.spyOn(performance, 'now').mockReturnValueOnce(0).mockReturnValueOnce(11000);
    P().start('reglage'); expect(P().end('reglage')).toBeNull();
    vi.restoreAllMocks();
  });
  test('ready : seulement la première fois ; latest : dernière mesure de chaque type', () => {
    const first = P().ready('1'), again = P().ready('2');
    expect(first?.k).toBe('ouverture'); expect(again).toBeNull();
    P().add('reglage', 10); P().add('reglage', 20);
    expect(P().latest().filter(m => m.k === 'reglage')).toEqual([expect.objectContaining({ms: 20})]);
  });
});
