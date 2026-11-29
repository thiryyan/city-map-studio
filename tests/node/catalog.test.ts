// Catalogue (#120) : thèmes et ambiances sont des données. Ils ne sont pas rendus un à un (tests/browser/scenarios.ts) ;
// chaque entrée est vérifiée ici : couleurs complètes et valides, réglages d'ambiance tous reconnus par normState.
import {describe, expect, test} from 'vitest';
import {AMBIANCES, DEFAULT_STATE, THEMES} from '../../src/content/config.js';
import {normState} from '../../src/core/doc/state.js';

const HEX = /^#[0-9A-Fa-f]{6}$/;

describe('thèmes', () => {
  test.each(Object.entries(THEMES))('%s : toutes les couleurs du document, au format #RRGGBB', (_k, t) => {
    for (const key of Object.keys(DEFAULT_STATE.colors)) expect(t.c[key as keyof typeof t.c], key).toMatch(HEX);
  });
  test.each(Object.entries(THEMES))('%s : thème et couleurs conservés par normState', (k, t) => {
    const s = normState({theme: k, colors: {...t.c}} as never);
    expect(s.theme).toBe(k); expect(s.colors).toEqual(Object.fromEntries(Object.keys(DEFAULT_STATE.colors).map(c => [c, t.c[c as keyof typeof t.c]])));
  });
});

describe('ambiances', () => {
  test.each(AMBIANCES.map(a => [a[0], a[2]] as const))('%s : chaque réglage est reconnu, aucun n\'est remplacé par sa valeur par défaut', (_k, p) => {
    const s = normState({...p, colors: {...THEMES[p.theme].c}, fx: {...DEFAULT_STATE.fx, ...(p.fx || {})}, orn: {...DEFAULT_STATE.orn, ...(p.orn || {})}} as never) as unknown as Record<string, unknown>;
    for (const [key, v] of Object.entries(p)) {
      if (v && typeof v === 'object') for (const [sub, sv] of Object.entries(v)) expect((s[key] as Record<string, unknown>)[sub], `${key}.${sub}`).toEqual(sv);
      else expect(s[key], key).toEqual(v);
    }
  });
});
