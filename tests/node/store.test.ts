// Magasin du document (#118) : seul point d'écriture, révisions, instantanés, rendu avec un état temporaire.
import {beforeEach, describe, expect, test} from 'vitest';
import {defaultDoc} from '../../src/core/doc/schema.js';
import {parts, replaceState, revision, snapshotDoc, update, withState} from '../../src/core/doc/store.js';
import {doc, ui} from '../../src/core/doc/state.js';
import {D} from './support.js';

beforeEach(() => { replaceState(defaultDoc()); ui.thumb = false; });

describe('update', () => {
  test('modifie le document, rend la valeur de la recette et incrémente la révision', () => {
    const r0 = revision.value;
    expect(update(d => (d.places.zoom = 17))).toBe(17);
    expect(doc.places.zoom).toBe(17);
    expect(revision.value).toBe(r0 + 1);
  });
  test('une écriture sur un objet imbriqué est visible partout', () => {
    update(d => { d.texts.title = 'Tours'; });
    expect(snapshotDoc().texts.title).toBe('Tours');
  });
});

describe('tailles des textes par gabarit (#182)', () => {
  test('chaque gabarit retrouve ses tailles ; un gabarit jamais réglé reprend les tailles courantes', () => {
    update(d => { d.style.layout = 'classic'; });
    update(d => { d.style.typography.textScale.title = 200; d.style.typography.textScaleAll = 120; });
    update(d => { d.style.layout = 'souvenir'; });   // jamais réglé : tailles courantes conservées
    expect(doc.style.typography.textScale.title).toBe(200);
    update(d => { d.style.typography.textScale.title = 40; });
    update(d => { d.style.layout = 'classic'; });
    expect(doc.style.typography.textScale.title).toBe(200); expect(doc.style.typography.textScaleAll).toBe(120);
    update(d => { d.style.layout = 'souvenir'; });
    expect(doc.style.typography.textScale.title).toBe(40);
  });
});

describe('snapshotDoc', () => {
  test('copie indépendante : modifier la copie ou le document ne change pas l\'autre', () => {
    const s = snapshotDoc(); s.texts.title = 'Copie';
    expect(doc.texts.title).not.toBe('Copie');
    update(d => { d.texts.subtitle = 'Après'; });
    expect(s.texts.subtitle).not.toBe('Après');
  });
});

describe('replaceState', () => {
  test('garde l\'identité de doc et remplace tout', () => {
    const same = doc;
    replaceState(D({texts: {title: 'Autre'}, places: {zoom: 12}}));
    expect(doc).toBe(same);
    expect(doc.texts.title).toBe('Autre'); expect(doc.places.zoom).toBe(12);
  });
});

describe('withState (vignettes)', () => {
  test('applique le correctif (chemins pointés) le temps de la fonction puis rétablit le document à l\'identique, sans révision', () => {
    const before = JSON.stringify(doc), r0 = revision.value;
    const seen = withState({'style.theme': 'night', 'places.zoom': 9}, () => [doc.style.theme, doc.places.zoom, ui.thumb]);
    expect(seen).toEqual(['night', 9, true]);
    expect(JSON.stringify(doc)).toBe(before); expect(ui.thumb).toBe(false);
    expect(revision.value).toBe(r0);
  });
  test('rétablit le document même si la fonction échoue ; refuse une fonction asynchrone', () => {
    const z = doc.places.zoom;
    expect(() => withState({'places.zoom': 5}, () => { throw new Error('boum'); })).toThrow('boum');
    expect(doc.places.zoom).toBe(z);
    expect(() => withState({'places.zoom': 5}, () => Promise.resolve(1) as never)).toThrow(/asynchrone interdite/);
    expect(doc.places.zoom).toBe(z);
  });
});

describe('signals par partie', () => {
  test('une partie ne change de valeur que si son contenu change', () => {
    const t0 = parts.texts.value, s0 = parts.style.value;
    update(d => { d.texts.title = 'Tours'; });
    expect(parts.texts.value).not.toBe(t0); expect(parts.texts.value.title).toBe('Tours');
    expect(parts.style.value).toBe(s0);   // le style n'a pas bougé : pas de nouveau rendu des composants qui le lisent
    const t1 = parts.texts.value; update(d => { d.texts.title = 'Tours'; });
    expect(parts.texts.value).toBe(t1);
  });
});
