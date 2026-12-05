// Magasin du document (#118) : seul point d'écriture, révisions, instantanés, rendu avec un état temporaire.
import {effect} from '@preact/signals-core';
import {beforeEach, describe, expect, test} from 'vitest';
import {defaultDoc} from '../../src/core/doc/schema.js';
import {lendDoc, lendState, parts, replaceState, revision, snapshotDoc, update, withState} from '../../src/core/doc/store.js';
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

describe('prêt d\'état pendant une écriture (rendu asynchrone des vignettes)', () => {
  // Les Variantes prêtent thème, couleurs et gabarit au document vivant le temps de rendre la carte d'une vignette (asynchrone) :
  // un geste de l'utilisateur dans cette fenêtre (glisser un texte, placer le titre) ne doit ni enregistrer ni historiser l'état prêté.
  const lent = () => ({'style.theme': 'terracotta', 'style.colors': {...doc.style.colors, paper: '#123456'}, 'style.layout': 'souvenir'});
  test('une écriture pendant le prêt ne voit jamais l\'état prêté : ni signal, ni abonné (historique, enregistrement)', () => {
    const theme = doc.style.theme, layout = doc.style.layout, paper = doc.style.colors.paper;
    const restore = lendState(lent());
    expect(doc.style.theme).toBe('terracotta');   // prêté, comme le rendu de la carte le lit
    const snaps: string[] = [];
    const stop = effect(() => { if (revision.value) snaps.push(snapshotDoc().style.theme + '|' + snapshotDoc().style.layout); });   // ce que l'historique et l'enregistrement figent
    snaps.length = 0;
    update(d => { d.style.typography.illusText.mix.pos = 'top-left'; });   // le geste de l'utilisateur
    stop();
    const seen = {theme: parts.style.value.theme, layout: parts.style.value.layout, paper: parts.style.value.colors.paper};
    restore();
    expect(seen).toEqual({theme, layout, paper});
    expect(snaps).toEqual([theme + '|' + layout]);
    expect(doc.style.theme).toBe(theme); expect(doc.style.layout).toBe(layout); expect(doc.style.colors.paper).toBe(paper);
    expect(doc.style.typography.illusText.mix.pos).toBe('top-left');   // le geste est conservé
  });
  test('un réglage changé par l\'utilisateur pendant le prêt n\'est pas écrasé au rétablissement', () => {
    const restore = lendState(lent());
    update(d => { d.style.theme = 'night'; });
    restore();
    expect(doc.style.theme).toBe('night');
  });
  test('le prêt reste appliqué pour le rendu après l\'écriture, jusqu\'au rétablissement', () => {
    const restore = lendState(lent());
    update(d => { d.texts.title = 'Tours'; });
    expect(doc.style.theme).toBe('terracotta');
    restore();
    expect(doc.style.theme).not.toBe('terracotta');
  });
  test('deux prêts qui se chevauchent, rétablis dans le désordre : le document retrouve ses valeurs', () => {
    const theme = doc.style.theme, zoom = doc.places.zoom;
    const a = lendState({'style.theme': 'terracotta'}), b = lendState({'style.theme': 'night', 'places.zoom': 3});
    expect(doc.style.theme).toBe('night');
    a();   // le premier se termine avant le second
    expect(doc.style.theme).toBe('night'); expect(doc.places.zoom).toBe(3);
    b();
    expect(doc.style.theme).toBe(theme); expect(doc.places.zoom).toBe(zoom);
    a(); b();   // rétablir deux fois ne change rien
    expect(doc.style.theme).toBe(theme);
  });
  test('une écriture imbriquée (un abonné qui écrit à son tour) ne fige pas l\'état prêté', () => {
    const theme = doc.style.theme;
    const restore = lendState({'style.theme': 'terracotta'});
    let first = true;
    const stop = effect(() => { if (revision.value && first) { first = false; update(d => { d.texts.subtitle = 'Suite'; }); } });
    update(d => { d.texts.title = 'Tours'; });
    stop(); restore();
    expect(doc.style.theme).toBe(theme); expect(doc.texts.title).toBe('Tours'); expect(doc.texts.subtitle).toBe('Suite');
  });
  test('lendDoc : les prêts pris pendant l\'essai (jamais rétablis) disparaissent avec le document prêté', () => {
    const before = JSON.stringify(snapshotDoc());
    const demo = defaultDoc(); demo.texts.title = 'Démo';
    const back = lendDoc(demo);
    lendState({'style.theme': 'night'});   // comme les essais de performance : pas de rétablissement propre
    update(d => { d.texts.subtitle = 'Pendant'; });
    back();
    update(d => { d.places.zoom = doc.places.zoom; });   // une écriture ordinaire après l'essai
    expect(JSON.stringify(snapshotDoc())).toBe(before);
  });
});
