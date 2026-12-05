// Parcours 3 : ambiance, thème, police : chaque choix change l'affiche, et « Annuler » rétablit l'état.
import {fold, frames, more, expect, openApp, tab, test, useFileEngine} from './support.js';

/** Empreinte de l'affiche composée (petite taille) : change dès qu'un pixel change */
const poster = (page: import('@playwright/test').Page) => page.evaluate(async () => {
  const r = await (window as any).__cms.composePoster(155, 219), d = r.canvas.getContext('2d').getImageData(0, 0, 155, 219).data;
  let s = 0; for (let i = 0; i < d.length; i += 4) s = (s * 31 + d[i] + d[i + 1] * 3 + d[i + 2] * 7) % 1000000007; return s;
});

test('ambiance, thème et police changent l\'affiche et s\'annulent', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true});
  await useFileEngine(page);
  const st = <T,>(expr: string) => page.evaluate(`(()=>{const st=__cms.doc; return ${expr}})()`) as Promise<T>;
  const p0 = await poster(page), start = await st<string>('JSON.stringify([st.style.theme, st.style.typography.font, st.style.layout])');

  // Style › ambiance : applique thème, gabarit, repère et papier d'un coup
  await tab(page, 'look');
  await page.locator('#ambiances [data-v=voyage]').click();
  await expect.poll(() => st('[st.style.theme, st.style.layout, st.style.markerStyle, st.style.texture]')).toEqual(['terracotta', 'travel', 'pin', 'kraft']);
  const p1 = await poster(page); expect(p1).not.toBe(p0);

  // Thème : section dépliée, filtre par catégorie (Sombres), puis choix d'une pastille
  await page.locator('#theme-box > summary').click();
  await page.locator('#theme-cats .chip', {hasText: 'Sombres'}).click();
  const dark = page.locator('#themes .theme:visible'); expect(await dark.count()).toBeGreaterThan(0);
  await expect(page.locator('#themes .theme[data-v=night]')).toBeVisible();
  await page.locator('#themes .theme[data-v=night]').click();
  await expect.poll(() => st('st.style.theme')).toBe('night');
  expect(await st('st.style.colors.land === __cms.THEMES.night.c.land')).toBe(true);
  const p2 = await poster(page); expect(p2).not.toBe(p1);
  await page.locator('#theme-cats .chip', {hasText: 'Tous'}).click();

  // Gabarit
  await page.locator('#layouts .card[data-v=heart]').click();
  await expect.poll(() => st('st.style.layout')).toBe('heart');

  // Polices : L'allure › Plus de réglages ; catégorie Manuscrites, puis une police
  await more(page, 'look');
  await page.locator('#font-cats .chip', {hasText: 'Manuscrites'}).click();
  const script = page.locator('#font-seg button:visible').first(); await expect(script).toBeVisible();
  const key = await script.getAttribute('data-v');
  await script.click();
  await expect.poll(() => st('st.style.typography.font')).toBe(key);
  const p3 = await poster(page); expect(p3).not.toBe(p2);

  // Annuler ×N : retour à l'état de départ, affiche identique
  for (let i = 0; i < 12 && await st<string>('JSON.stringify([st.style.theme, st.style.typography.font, st.style.layout])') !== start; i++) {
    await page.getByRole('toolbar', {name: 'Actions'}).getByRole('button', {name: 'Annuler'}).click(); await page.waitForTimeout(150);
  }
  expect(await st('JSON.stringify([st.style.theme, st.style.typography.font, st.style.layout])')).toBe(start);
  expect(await poster(page)).toBe(p0);
  await expect(page.getByRole('toolbar', {name: 'Actions'}).getByRole('button', {name: 'Rétablir'})).toBeEnabled();

  // Vignettes des sélecteurs (ambiances, gabarits) dessinées à l'affichage de l'étape ; repères à l'étape Le lieu
  await tab(page, 'look');
  await expect.poll(() => page.evaluate(() => new Set([...document.querySelectorAll<HTMLCanvasElement>('#ambiances canvas')].map(c => c.toDataURL())).size)).toBe(13);
  await expect.poll(() => page.evaluate(() => new Set([...document.querySelectorAll<HTMLCanvasElement>('#layouts canvas')].map(c => c.toDataURL())).size)).toBeGreaterThan(8);
  await expect(page.locator('#duos [role=radio][aria-checked=true]')).toHaveCount(1);
  await expect(page.locator('#theme-box #theme-cur')).not.toBeEmpty();
  await tab(page, 'place');
  await expect.poll(() => page.evaluate(() => new Set([...document.querySelectorAll<HTMLCanvasElement>('#marks canvas')].map(c => c.toDataURL())).size)).toBeGreaterThan(5);
  await expect(page.locator('#m-colors .chip.on')).toHaveCount(1);

  // Réglages de la carte (composants de L'allure) : effet, calque masqué et note « Sans effet » avec son bouton
  await tab(page, 'look'); await more(page, 'look');
  await page.getByLabel('Eau hachurée').check();
  await expect.poll(() => st('st.style.effects.hatch')).toBe(true);
  await page.locator('input[data-k="style.layers.buildings"]').uncheck();
  await page.getByLabel('Bâtiments en contour').check();
  await expect(page.getByText('Sans effet : le calque « Bâtiments » est masqué.')).toBeVisible();
  await page.getByRole('button', {name: 'Afficher les bâtiments'}).click();
  await expect.poll(() => st('st.style.layers.buildings')).toBe(true);
  await page.getByLabel('Halo du souvenir').check();
  await expect(page.getByLabel('Rayon autour du repère')).toBeVisible();   // le rayon n'apparaît qu'avec le halo ou le quartier

  // Inspecteur : en Modifier, un toucher court sur le titre le choisit, « Régler » ouvre L'histoire, section Titre (champ du titre au focus)
  await tab(page, 'object');
  await page.getByRole('toolbar', {name: 'Actions'}).getByRole('button', {name: /^(Modifier|Terminer)/}).click(); await page.waitForTimeout(600);   // le panneau se réduit, l'affiche s'agrandit
  const at = await page.evaluate(() => {
    const e = (window as any).__cms.journal.find((x: any) => x.kind === 'title'), cv = document.getElementById('cv-over') as HTMLCanvasElement, r = document.getElementById('poster')!.getBoundingClientRect();
    return {x: r.left + (e.bbox.x1 + e.bbox.x2) / 2 * r.width / cv.width, y: r.top + (e.bbox.y1 + e.bbox.y2) / 2 * r.height / cv.height, section: e.section};
  });
  expect(at.section).toBe('story.title');
  // Le journal donne aussi un libellé à chaque élément, sur la couche d'accessibilité de l'aperçu
  await expect(page.getByRole('button', {name: /^Titre : .+, toucher pour modifier$/})).toHaveCount(1);
  await page.touchscreen.tap(at.x, at.y);
  // Texte (#166) : le premier toucher le choisit (contour, « Écrire · Régler ») ; « Régler » mène au champ du panneau, comme l'inspecteur
  await expect(page.locator('#text-sel')).toBeVisible();
  await page.getByRole('group', {name: 'Texte choisi'}).getByRole('button', {name: 'Régler'}).click();
  await expect(page.getByRole('tab', {name: 'L’histoire'})).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('input[data-k="texts.title"]')).toBeFocused();
  expect(await page.evaluate(() => (window as any).__cms.ui.framing)).toBe(false);   // la Modification est refermée : le panneau est libre
  expect(pageErrors).toEqual([]);
});

test('Sections repliables : repliées par défaut, choix rappelé sur la ligne, état gardé après rechargement', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true});
  await tab(page, 'look', {folded: true});
  await page.locator('#fold-look-core > summary').click();   // « Réglages de l'allure » (#151) : replié par défaut, il contient Thème, Gabarit et Typographie
  for (const id of ['fold-layout', 'fold-typo']) await expect(page.locator(`#${id}`)).toHaveJSProperty('open', false);   // comme « Thème »
  await expect(page.locator('#fold-layout-cur')).not.toBeEmpty();   // le gabarit courant est rappelé sur la ligne
  await expect(page.locator('#fold-typo-cur')).not.toBeEmpty();
  await expect(page.locator('#look-duos-root .duos')).toBeHidden();
  await page.locator('#fold-typo > summary').click();
  await expect(page.locator('#look-duos-root .duos')).toBeVisible();
  // Le choix de la section ouverte se répercute sur son rappel
  await page.locator('#fold-layout > summary').click();
  const before = await page.locator('#fold-layout-cur').textContent();
  await page.locator('#layouts button:not(.on)').first().click();
  await expect(page.locator('#fold-layout-cur')).not.toHaveText(before!);
  await page.reload();
  await page.waitForFunction(() => !!(window as any).__cms?.doc && document.getElementById('poster'));
  await tab(page, 'look', {folded: true});
  await expect(page.locator('#fold-typo')).toHaveJSProperty('open', true);   // l'état déplié est mémorisé
  // Étape 2 et étape 4
  await tab(page, 'place', {folded: true});
  await expect(page.locator('#fold-marker')).toHaveJSProperty('open', false);
  await expect(page.locator('#fold-marker-cur')).not.toBeEmpty();
  await tab(page, 'object', {folded: true});
  for (const id of ['fold-render', 'fold-review', 'fold-saves']) await expect(page.locator(`#${id}`)).toHaveJSProperty('open', false);
  await expect(page.locator('#fold-render-cur')).toContainText('A4');
  await page.locator('#fold-render > summary').click();
  await expect(page.locator('#format-seg')).toBeVisible();
  // Une section repliée contenant la cible est rouverte : « Voir » (relecture) ouvre « Style du repère » à l'étape Le lieu
  await tab(page, 'place'); await page.evaluate(() => { document.querySelector<HTMLElement>('#marks .card[data-v=pin]')!.click(); });
  await expect.poll(() => page.evaluate(() => (window as any).__cms.doc.style.markerStyle)).toBe('pin');
  await page.evaluate(() => { (document.getElementById('fold-marker') as HTMLDetailsElement).open = false; });
  await tab(page, 'object'); 
  await page.getByRole('button', {name: /^Voir : Repère/}).click();
  await expect(page.getByRole('tab', {name: 'Le lieu'})).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#fold-marker')).toHaveJSProperty('open', true);
  expect(pageErrors).toEqual([]);
});

test('polices du titre et du texte : choisir une police ne ramène pas la rangée au début et la garde visible', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true}); await useFileEngine(page);
  await tab(page, 'look'); await more(page, 'look'); await fold(page, 'fold-more-texts');
  for (const [id, field] of [['font-title-seg', 'fontTitle'], ['font-seg', 'font']] as const) {
    const row = page.locator('#' + id);
    await row.evaluate(e => { e.scrollLeft = e.scrollWidth; });                       // la police voulue est loin à droite
    await expect.poll(() => row.evaluate(e => e.scrollLeft)).toBeGreaterThan(300);
    const last = row.locator('button:visible').last(), key = (await last.getAttribute('data-v'))!;
    await last.click();
    await expect.poll(() => page.evaluate(f => (window as any).__cms.doc.style.typography[f], field)).toBe(key);
    await frames(page, 6);
    expect(await row.evaluate(e => e.scrollLeft), 'la rangée ne repart pas tout à gauche').toBeGreaterThan(300);
    const [r, b] = await Promise.all([row.boundingBox(), row.locator(`button[data-v="${key}"]`).boundingBox()]);
    expect(b!.x, 'le choix reste visible').toBeGreaterThanOrEqual(r!.x - 1); expect(b!.x + b!.width).toBeLessThanOrEqual(r!.x + r!.width + 1);
    await expect(row.locator(`button[data-v="${key}"]`)).toHaveAttribute('aria-checked', 'true');
  }
  expect(pageErrors).toEqual([]);
});

