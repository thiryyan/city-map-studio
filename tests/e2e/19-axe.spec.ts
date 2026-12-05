// Parcours 19 (#150) : audit automatique axe-core (@axe-core/playwright, MPL-2.0, dépendance de développement) sur les quatre étapes
// × trois types d'affiche, sections ouvertes, puis sur chaque fenêtre. Échec sur « serious » et « critical ». Identifiants uniques vérifiés à part.
import AxeBuilder from '@axe-core/playwright';
import type {Page} from '@playwright/test';
import {about, expect, openApp, tab, test, useFileEngine} from './support.js';

/** Exceptions justifiées, chacune suivie par une issue : `règle|sélecteur` → référence. Vide tant que tout passe. */
const EXCEPTIONS: Record<string, string> = {};

const TYPES = [['Carte', 'map'], ['Carte + illus.', 'map-illustration'], ['Illustration', 'illustration']] as const;
const STEPS = ['story', 'place', 'look', 'object'] as const;

/** Violations « serious » et « critical » de la page (ou d'un sous-arbre), au format lisible */
async function audit(page: Page, include?: string) {
  const b = new AxeBuilder({page}).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']);
  if (include) b.include(include);
  const r = await b.analyze();
  return r.violations.filter(v => v.impact === 'serious' || v.impact === 'critical')
    .flatMap(v => v.nodes.map(n => `${v.id} (${v.impact}) : ${n.target.join(' ')} — ${n.failureSummary?.split('\n').slice(1, 2).join('').trim()}`))
    .filter(l => !Object.keys(EXCEPTIONS).some(k => l.startsWith(k.split('|')[0]) && l.includes(k.split('|')[1] ?? '')));
}
const setType = async (page: Page, name: string) => {
  await page.getByRole('tab', {name: 'L’histoire'}).click();
  await page.getByRole('group', {name: "Type d'affiche"}).getByRole('button', {name, exact: true}).click();
};

for (const [name, id] of TYPES) {
  test(`axe-core : quatre étapes, type « ${name} », sections ouvertes`, async ({page, pageErrors}) => {
    await openApp(page, {consent: true, welcomed: true});
    await useFileEngine(page);
    await setType(page, name);
    await expect(page.getByRole('group', {name: "Type d'affiche"}).getByRole('button', {name, exact: true})).toHaveAttribute('aria-pressed', 'true');
    const found: string[] = [];
    for (const s of STEPS) {
      await tab(page, s);
      await page.evaluate(n => document.querySelectorAll<HTMLDetailsElement>(`#tab-${n} details`).forEach(d => { d.open = true; }), s);   // aussi « Plus de réglages »
      found.push(...(await audit(page, '#panel')).map(l => `[${id} · ${s}] ${l}`));
    }
    expect(found, 'violations axe-core « serious » ou « critical »').toEqual([]);
    // Identifiants uniques dans toute la page (règle « duplicate-id » retirée d'axe-core 4.x : vérifiée ici)
    const dup = await page.evaluate(() => { const c: Record<string, number> = {}; document.querySelectorAll('[id]').forEach(e => { c[e.id] = (c[e.id] || 0) + 1; }); return Object.entries(c).filter(([, n]) => n > 1).map(([i]) => i); });
    expect(dup, 'identifiants uniques').toEqual([]);
    expect(pageErrors).toEqual([]);
  });
}

test('axe-core : la page entière (aperçu, barre d\'étapes) et chaque fenêtre ouverte', async ({page, pageErrors}) => {
  await openApp(page);                                                    // premier lancement : la demande d'accord est ouverte
  await expect(page.locator('#consent')).toHaveClass(/show/);
  const found: string[] = (await audit(page)).map(l => `[accord] ${l}`);
  await page.getByRole('button', {name: 'Travailler hors ligne'}).click();
  await useFileEngine(page);
  found.push(...(await audit(page)).map(l => `[page] ${l}`));
  await about(page);
  await page.evaluate(() => document.querySelectorAll<HTMLDetailsElement>('#about details').forEach(d => { d.open = true; }));
  found.push(...(await audit(page)).map(l => `[à propos] ${l}`));
  await page.locator('#about-close').click();
  await page.locator('#btn-express-story').click();
  await expect(page.locator('#express')).toBeVisible();
  found.push(...(await audit(page)).map(l => `[express] ${l}`));
  await page.locator('#express').getByRole('button', {name: /Plus tard/}).click();
  await tab(page, 'object');
  await page.getByRole('button', {name: 'Voir l\'affiche au mur'}).click();
  await expect(page.getByRole('dialog', {name: 'Aperçu au mur'})).toBeVisible();
  found.push(...(await audit(page)).map(l => `[aperçu au mur] ${l}`));
  expect(found, 'violations axe-core « serious » ou « critical »').toEqual([]);
  expect(pageErrors).toEqual([]);
});

test('axe-core : thèmes de l\'interface Clair, Papier et Minuit (#184), panneau de chaque étape et fenêtre Préférences', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true}); await useFileEngine(page);
  const found: string[] = [];
  for (const theme of ['clair', 'papier', 'minuit']) {
    await page.evaluate(t => localStorage.setItem('cms:uiTheme', t), theme); await page.reload(); await page.waitForFunction(() => !!(window as any).__cms?.doc && document.getElementById('poster')); await useFileEngine(page);
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    for (const s of STEPS) { await tab(page, s); found.push(...(await audit(page, '#panel')).map(l => `[${theme} · ${s}] ${l}`)); }
    await page.locator('#btn-prefs').click(); await expect(page.locator('#prefs')).toBeVisible();
    found.push(...(await audit(page, '#prefs')).map(l => `[${theme} · préférences] ${l}`));
    await page.locator('#prefs-close').click();
  }
  expect(found, 'violations axe-core « serious » ou « critical »').toEqual([]);
  expect(pageErrors).toEqual([]);
});

test('axe-core : le contrôle détecte bien un défaut injecté', async ({page}) => {
  await openApp(page, {consent: true, welcomed: true});
  await page.evaluate(() => { const b = document.createElement('button'); b.id = 'zz-axe'; b.style.cssText = 'width:20px;height:20px;display:block'; document.getElementById('panel')!.prepend(b); });
  expect((await audit(page, '#panel')).some(l => l.startsWith('button-name'))).toBe(true);
});

test('axe-core : badges d’incompatibilité visibles (section repliée et onglet, #166)', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true}); await useFileEngine(page);
  await tab(page, 'look');
  await page.evaluate(() => { const d = document.getElementById('more-look') as HTMLDetailsElement; d.open = true; });
  await page.locator('input[data-k="style.layers.buildings"]').setChecked(false);
  await page.locator('input[data-k="style.effects.outline"]').setChecked(true);
  await page.locator('#more-look > summary').click();
  await expect(page.locator('#more-look > summary .cbadge')).toBeVisible();
  const look = await audit(page, '#panel');
  await tab(page, 'story');
  await expect(page.locator('#tabs .cbadge')).toBeVisible();
  expect([...look, ...await audit(page, '#panel')], 'violations axe-core « serious » ou « critical »').toEqual([]);
  expect(pageErrors).toEqual([]);
});

test('axe-core : texte choisi (mini-barre) et barre d’écriture ouverte (#166)', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true}); await useFileEngine(page);
  await page.getByRole('toolbar', {name: 'Actions'}).getByRole('button', {name: /^(Modifier|Terminer)/}).click(); await page.waitForTimeout(600);
  const at = await page.evaluate(() => { const e = (window as any).__cms.journal.find((x: any) => x.kind === 'title'), cv = document.getElementById('cv-over') as HTMLCanvasElement, r = document.getElementById('poster')!.getBoundingClientRect();
    return {x: r.left + (e.bbox.x1 + e.bbox.x2) / 2 * r.width / cv.width, y: r.top + (e.bbox.y1 + e.bbox.y2) / 2 * r.height / cv.height}; });
  await page.touchscreen.tap(at.x, at.y);
  await expect(page.locator('#text-minibar')).toBeVisible();
  const sel = await audit(page, '#text-minibar');
  await page.getByRole('button', {name: 'Écrire'}).click();
  await expect(page.locator('#writer')).toBeVisible();
  expect([...sel, ...await audit(page, '#writer')], 'violations axe-core « serious » ou « critical »').toEqual([]);
  expect(pageErrors).toEqual([]);
});
