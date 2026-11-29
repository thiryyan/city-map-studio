// Magasin de l'état (#118) : seul point d'écriture, révisions, instantanés, rendu avec un état temporaire.
import {beforeEach, describe, expect, test} from 'vitest';
import {DEFAULT_STATE} from '../../src/content/config.js';
import {normState, st, ui} from '../../src/core/doc/state.js';
import {replaceState, revision, snapshotDoc, update, withState} from '../../src/core/doc/store.js';

beforeEach(() => { replaceState(normState(structuredClone(DEFAULT_STATE))); ui.thumb = false; });

describe('update', () => {
  test('modifie l\'état, rend la valeur de la recette et incrémente la révision', () => {
    const r0 = revision.value;
    expect(update(d => (d.zoom = 17))).toBe(17);
    expect(st.zoom).toBe(17);
    expect(revision.value).toBe(r0 + 1);
  });
  test('une écriture sur un objet imbriqué est visible partout', () => {
    update(d => { d.texts.title = 'Tours'; });
    expect(snapshotDoc().texts.title).toBe('Tours');
  });
});

describe('snapshotDoc', () => {
  test('copie indépendante : modifier la copie ou l\'état ne change pas l\'autre', () => {
    const s = snapshotDoc(); s.texts.title = 'Copie';
    expect(st.texts.title).not.toBe('Copie');
    update(d => { d.texts.subtitle = 'Après'; });
    expect(s.texts.subtitle).not.toBe('Après');
  });
});

describe('replaceState', () => {
  test('garde l\'identité de st, remplace tout, `extra` l\'emporte', () => {
    const same = st, next = normState({texts: {title: 'Autre'}, zoom: 12}) as typeof st;
    replaceState(next, {engine: 'file'});
    expect(st).toBe(same);
    expect(st.texts.title).toBe('Autre'); expect(st.zoom).toBe(12); expect(st.engine).toBe('file');
  });
});

describe('withState (vignettes)', () => {
  test('applique le correctif le temps de la fonction puis rétablit l\'état à l\'identique, sans révision', () => {
    const before = JSON.stringify(st), r0 = revision.value;
    const seen = withState({theme: 'nuit', zoom: 9}, () => [st.theme, st.zoom, ui.thumb]);
    expect(seen).toEqual(['nuit', 9, true]);
    expect(JSON.stringify(st)).toBe(before); expect(ui.thumb).toBe(false);
    expect(revision.value).toBe(r0);
  });
  test('rétablit l\'état même si la fonction échoue ; refuse une fonction asynchrone', () => {
    const z = st.zoom;
    expect(() => withState({zoom: 5}, () => { throw new Error('boum'); })).toThrow('boum');
    expect(st.zoom).toBe(z);
    expect(() => withState({zoom: 5}, () => Promise.resolve(1) as never)).toThrow(/asynchrone interdite/);
    expect(st.zoom).toBe(z);
  });
});
