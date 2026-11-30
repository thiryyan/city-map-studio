// Parcours 12 : aperçu au mur (fenêtre), couleurs d'après une photo, demande d'accord : contenus déduits de signals (src/ui/dialog-contents.tsx, image-colors.tsx).
import {expect, more, openApp, tab, test, useFileEngine} from './support.js';

test('aperçu au mur : mur, cadre et passe-partout ; couleurs d\'après une photo', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true});
  await useFileEngine(page);
  // Couleurs d'après une photo : une image 2 couleurs → nuancier, version claire puis sombre
  await tab(page, 'look'); await more(page, 'look');
  await expect(page.locator('#photo-pal')).toBeHidden();
  const png = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = c.height = 16; const x = c.getContext('2d')!; x.fillStyle = '#c0392b'; x.fillRect(0, 0, 8, 16); x.fillStyle = '#2c3e50'; x.fillRect(8, 0, 8, 16); return c.toDataURL('image/png').split(',')[1]; });
  await page.getByLabel('Une photo').setInputFiles({name: 'photo.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64')});
  await expect(page.locator('#photo-pal')).toBeVisible();
  await expect(page.locator('#photo-sw i').first()).toBeVisible();
  await expect(page.getByRole('group', {name: 'Version de la palette'}).getByRole('button', {name: 'Claire'})).toHaveAttribute('aria-pressed', 'true');
  const light = await page.evaluate(() => (window as any).__cms.doc.style.colors.paper);
  await page.getByRole('group', {name: 'Version de la palette'}).getByRole('button', {name: 'Sombre'}).click();
  await expect(page.getByRole('group', {name: 'Version de la palette'}).getByRole('button', {name: 'Sombre'})).toHaveAttribute('aria-pressed', 'true');
  expect(await page.evaluate(() => (window as any).__cms.doc.style.colors.paper)).not.toBe(light);

  // Aperçu au mur : la fenêtre s'ouvre, le mur et le cadre choisis sont marqués, le passe-partout suit la case
  await tab(page, 'object');
  await page.getByRole('button', {name: 'Voir l\'affiche au mur'}).click();
  await expect(page.locator('#mockup')).toHaveJSProperty('open', true);
  await expect(page.locator('#mock-walls .chip.on')).toHaveCount(1);
  await page.locator('#mock-walls .chip').nth(2).click();
  await expect(page.locator('#mock-walls .chip').nth(2)).toHaveClass(/\bon\b/);
  await page.locator('#mock-frames .chip', {hasText: 'Cadre noir'}).click();
  await expect(page.locator('#mock-frames .chip.on')).toHaveText('Cadre noir');
  await expect(page.getByRole('checkbox', {name: 'Passe-partout'})).toBeChecked();
  await page.getByRole('checkbox', {name: 'Passe-partout'}).uncheck();
  await expect(page.getByRole('checkbox', {name: 'Passe-partout'})).not.toBeChecked();
  await page.getByRole('dialog', {name: 'Aperçu au mur'}).getByRole('button', {name: 'Fermer'}).click();
  await expect(page.locator('#mockup')).toHaveJSProperty('open', false);
  expect(pageErrors).toEqual([]);
});

test('inspecteur : chaque section du journal ouvre une étape et trouve son champ', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true});
  const targets = await page.evaluate(() => Object.entries((window as any).__cms.TARGETS).map(([section, t]: [string, any]) => ({section, step: t.step, focus: t.focus})));
  expect(targets.length).toBeGreaterThan(10);
  for (const t of targets) {
    // la section Illustration n'est chargée qu'avec un type illustré (#139) : on le choisit, puis on attend son montage
    if (t.section === 'look.illustration') { await page.evaluate(() => document.querySelector<HTMLElement>('#mode-seg button[data-v="map-illustration"]')!.click()); await page.locator('#illustration-section input').first().waitFor({state: 'attached'}); }
    // journal donné : une emprise quelconque de cette section
    await page.evaluate(sec => (window as any).__cms.inspect({key: 'x', kind: 'text', bbox: {x1: 10, y1: 10, x2: 50, y2: 40}, section: sec}), t.section);
    await expect(page.locator(`#tb-${t.step}`), t.section).toHaveAttribute('aria-selected', 'true');
    // le champ visé existe dans l'étape (le mode illustré ou carte peut le masquer, jamais le retirer) et sa section est dépliée
    const found = await page.evaluate(([step, sel]) => { const el = document.querySelector<HTMLElement>(`#tab-${step} ${sel}`); return !!el && [...document.querySelectorAll<HTMLDetailsElement>(`#tab-${step} details`)].every(d => !d.contains(el) || d.open); }, [t.step, t.focus]);
    expect(found, `${t.section} → ${t.focus}`).toBe(true);
  }
  expect(pageErrors).toEqual([]);
});
