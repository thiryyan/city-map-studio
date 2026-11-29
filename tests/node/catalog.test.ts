// Catalogue (#120) : thèmes et ambiances sont des données. Ils ne sont pas rendus un à un (tests/browser/scenarios.ts) ;
// chaque entrée est vérifiée ici : couleurs complètes et valides, réglages d'ambiance tous reconnus par le schéma.
import {describe, expect, test} from 'vitest';
import {AMBIANCES, THEMES} from '../../src/content/config.js';
import {DEFAULT_DOC} from '../../src/core/doc/schema.js';
import {D} from './support.js';

const HEX = /^#[0-9A-Fa-f]{6}$/;

describe('thèmes', () => {
  test.each(Object.entries(THEMES))('%s : toutes les couleurs du document, au format #RRGGBB', (_k, t) => {
    for (const key of Object.keys(DEFAULT_DOC.style.colors)) expect(t.c[key as keyof typeof t.c], key).toMatch(HEX);
  });
  test.each(Object.entries(THEMES))('%s : thème et couleurs conservés par le schéma', (k, t) => {
    const s = D({style: {theme: k, colors: {...t.c}}});
    expect(s.style.theme).toBe(k); expect(s.style.colors).toEqual(Object.fromEntries(Object.keys(DEFAULT_DOC.style.colors).map(c => [c, t.c[c as keyof typeof t.c]])));
  });
});

describe('ambiances', () => {
  test.each(AMBIANCES.map(a => [a[0], a[2]] as const))('%s : chaque réglage est reconnu, aucun n\'est remplacé par sa valeur par défaut', (_k, p) => {
    const s = D({style: {theme: p.theme, colors: {...THEMES[p.theme].c}, typography: {font: p.font, fontTitle: p.fontTitle}, layout: p.layout, markerStyle: p.markerStyle, texture: p.texture,
      folds: !!p.folds, effects: p.fx || {}, ornaments: p.orn || {}}});
    expect(s.style.theme).toBe(p.theme); expect(s.style.typography.font).toBe(p.font); expect(s.style.typography.fontTitle).toBe(p.fontTitle);
    expect(s.style.layout).toBe(p.layout); expect(s.style.markerStyle).toBe(p.markerStyle); expect(s.style.texture).toBe(p.texture);
    for (const [k, v] of Object.entries(p.fx || {})) expect(s.style.effects[k], 'fx.' + k).toBe(v);
    for (const [k, v] of Object.entries(p.orn || {})) expect(s.style.ornaments[k], 'orn.' + k).toBe(v);
  });
});
