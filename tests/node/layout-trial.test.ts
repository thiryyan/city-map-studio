// Un gabarit d'essai (#140) : un fichier de données (tests/fixtures/layouts/trial.ts) et une ligne de registre suffisent ;
// la liste affichée, le choix du schéma, la mise en page et les traits le prennent en compte, sans autre code.
import {describe, expect, test, vi} from 'vitest';

vi.mock('../../src/content/layouts/index.js', async importOriginal => {
  const orig = await importOriginal<typeof import('../../src/content/layouts/index.js')>();
  const {makeRegistry} = await import('../../src/content/layouts/registry.js');
  const {trial} = await import('../fixtures/layouts/trial.js');
  const R = makeRegistry([...orig.LAYOUT_DEFS, trial]);   // la ligne de registre
  return {...orig, LAYOUT_DEFS: R.defs, LAYOUT_LIST: R.list, layoutOf: R.layoutOf, traitsOf: R.traitsOf, layoutName: R.layoutName, needsPlace2: R.needsPlace2, needsSky: R.needsSky};
});
const {LAYOUTS} = await import('../../src/content/config.js');
const {geom} = await import('../../src/render/layout.js');
const {useLive} = await import('../../src/core/scene.js');
const {D} = await import('./support.js');

describe('gabarit d\'essai', () => {
  test('la liste affichée et le choix du schéma le contiennent', () => {
    expect(LAYOUTS.at(-1)).toEqual(['trial', 'Essai']);
    expect(D({style: {layout: 'trial'}}).style.layout).toBe('trial');
    expect(D({style: {layout: 'inconnu'}}).style.layout).toBe('souvenir');   // un nom hors registre redonne le défaut
  });
  test('geom() le met en page, dans les deux orientations', () => {
    const s = D({style: {layout: 'trial'}}); useLive(s, {} as never);
    const p = geom(s, 620, 877);
    expect(p.map).toMatchObject({x: p.m, y: p.m, w: 620 - 2 * p.m, h: 0.5 * 620}); expect(p.text!.y0).toBe(p.map.y + p.map.h + 0.03 * p.U);
    const sl = D({style: {layout: 'trial'}, output: {orientation: 'landscape'}}); useLive(sl, {} as never);
    const l = geom(sl, 877, 620);
    expect(l.map.w).toBe(877 * 0.5); expect(l.text!.x).toBe(l.map.x + l.map.w + 0.05 * l.U);
  });
});
