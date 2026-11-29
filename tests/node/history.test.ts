// Historique Annuler / Rétablir (#118, #16) : étapes regroupées, bornées, rétablies avec le moteur courant.
import {beforeEach, describe, expect, test, vi} from 'vitest';
import '../../src/core/cms.js';
import {on} from '../../src/core/events.js';
import {DEFAULT_STATE} from '../../src/content/config.js';
import {applySnap, commitHistory, hist, HIST_MAX, histSnap, recordHistory} from '../../src/core/doc/history.js';
import {normState, st} from '../../src/core/doc/state.js';
import {replaceState, update} from '../../src/core/doc/store.js';

beforeEach(() => {
  vi.useFakeTimers();
  replaceState(normState(structuredClone(DEFAULT_STATE)));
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
  test('le moteur cartographique n\'entre pas dans l\'étape', () => {
    update(d => { d.engine = 'file'; }); recordHistory();
    expect(hist.past).toHaveLength(0);
    expect(JSON.parse(histSnap()).engine).toBeUndefined();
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
    update(d => { d.zoom = 11; }); recordHistory();
    expect(hist.past).toHaveLength(0);
  });
});

describe('applySnap et commitHistory', () => {
  test('applySnap remplace l\'état en gardant le moteur, et signale si la vue a changé', () => {
    const snap = JSON.stringify({...structuredClone(DEFAULT_STATE), zoom: 9, texts: {...DEFAULT_STATE.texts, title: 'Retour'}});
    update(d => { d.engine = 'file'; });
    const applied = vi.fn(); const off = on('history:applied', applied);
    applySnap(snap); off();
    expect(st.texts.title).toBe('Retour'); expect(st.zoom).toBe(9); expect(st.engine).toBe('file');
    expect(applied).toHaveBeenCalledWith({viewChanged: true});
    expect(hist.quietUntil).toBeGreaterThan(Date.now());
  });
  test('commitHistory fige l\'étape en cours tout de suite et émet state:commit', () => {
    const commit = vi.fn(); const off = on('state:commit', commit);
    update(d => { d.texts.title = 'Figé'; }); commitHistory(0); off();
    expect(commit).toHaveBeenCalled(); expect(hist.past).toHaveLength(1);
  });
});
