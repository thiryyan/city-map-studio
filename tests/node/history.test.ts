// Historique Annuler / Rétablir (#118, #16) : étapes regroupées, bornées, rétablies avec le moteur courant.
import {beforeEach, describe, expect, test, vi} from 'vitest';
import '../../src/core/cms.js';
import {on} from '../../src/core/events.js';
import {defaultDoc} from '../../src/core/doc/schema.js';
import {D} from './support.js';
import {applySnap, commitHistory, hist, HIST_MAX, HIST_MAX_BYTES, histSnap, recordHistory} from '../../src/core/doc/history.js';
import {replaceState, update} from '../../src/core/doc/store.js';
import {doc} from '../../src/core/doc/state.js';

beforeEach(() => {
  vi.useFakeTimers();
  replaceState(defaultDoc());
  hist.past.length = 0; hist.future.length = 0; hist.cur = null; hist.quietUntil = 0;
  recordHistory();   // état de départ
});

describe('recordHistory', () => {
  test('un changement crée une étape ; un état identique n\'en crée pas', () => {
    recordHistory(); expect(hist.past).toHaveLength(0);
    update(d => { d.texts.title = 'A'; }); recordHistory();
    expect(hist.past).toHaveLength(1);
    recordHistory(); expect(hist.past).toHaveLength(1);
  });
  test('l\'étape est un instantané complet du document (v2), sans moteur', () => {
    update(d => { d.texts.title = 'X'; }); recordHistory();
    const snap = JSON.parse(histSnap());
    expect(snap.schemaVersion).toBe(2); expect(snap.engine).toBeUndefined(); expect(snap.texts.title).toBe('X');
  });
  test('borné à 2 Mo : les étapes les plus anciennes sont retirées', () => {
    const big = 'x'.repeat(400 * 1024);
    for (let i = 0; i < 12; i++) { update(d => { d.texts.title = big + i; }); recordHistory(); }
    const total = [...hist.past, ...hist.future, hist.cur!].reduce((n, s) => n + new TextEncoder().encode(s).length, 0);
    expect(total).toBeLessThanOrEqual(HIST_MAX_BYTES); expect(hist.past.length).toBeGreaterThan(0); expect(hist.past.length).toBeLessThan(11);
    expect(JSON.parse(hist.past[hist.past.length - 1]).texts.title.endsWith('10')).toBe(true);   // la plus récente est gardée
  });
  test('borné à HIST_MAX étapes, les plus anciennes écartées', () => {
    for (let i = 0; i < HIST_MAX + 10; i++) { update(d => { d.texts.title = 'T' + i; }); recordHistory(); }
    expect(hist.past).toHaveLength(HIST_MAX);
    expect(JSON.parse(hist.past[0]).texts.title).toBe('T9');
  });
  test('une nouvelle étape vide le « rétablir » et émet history:changed', () => {
    hist.future.push('{}');
    const seen = vi.fn(); const off = on('history:changed', seen);
    update(d => { d.texts.title = 'B'; }); recordHistory(); off();
    expect(hist.future).toHaveLength(0); expect(seen).toHaveBeenCalledTimes(1);
  });
  test('pendant l\'instant de calme qui suit un retour arrière, l\'étape n\'est pas créée', () => {
    hist.quietUntil = Date.now() + 5000;
    update(d => { d.places.zoom = 11; }); recordHistory();
    expect(hist.past).toHaveLength(0);
  });
});

describe('applySnap et commitHistory', () => {
  test('applySnap remplace le document, et signale si la vue a changé', () => {
    const snap = JSON.stringify(D({places: {zoom: 9}, texts: {title: 'Retour'}}));
    const applied = vi.fn(); const off = on('history:applied', applied);
    applySnap(snap); off();
    expect(doc.texts.title).toBe('Retour'); expect(doc.places.zoom).toBe(9);
    expect(applied).toHaveBeenCalledWith({viewChanged: true});
    expect(hist.quietUntil).toBeGreaterThan(Date.now());
  });
  test('applySnap relit aussi un instantané d\'avant la version 2 (état nu)', () => {
    applySnap(JSON.stringify({texts: {title: 'Ancien'}, zoom: 12, mode: 'illus'}));
    expect(doc.texts.title).toBe('Ancien'); expect(doc.places.zoom).toBe(12); expect(doc.kind).toBe('illustration');
  });
  test('commitHistory fige l\'étape en cours tout de suite et émet state:commit', () => {
    const commit = vi.fn(); const off = on('state:commit', commit);
    update(d => { d.texts.title = 'Figé'; }); commitHistory(0); off();
    expect(commit).toHaveBeenCalled(); expect(hist.past).toHaveLength(1);
  });
});
