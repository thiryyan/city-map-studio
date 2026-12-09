// Parcours 1 : premier lancement et accord (RGPD) : aucune requête tierce avant l'accord, puis choix d'une ambiance.
import {about, aboutEngine, expect, openApp, test} from './support.js';

test('premier lancement : accord seul d\'abord, puis ambiance, annulation, mémorisation', async ({page, external, pageErrors}) => {
  await openApp(page);
  // La demande d'accord est la seule fenêtre ouverte ; rien n'a été demandé à un tiers
  await expect(page.locator('dialog[open]')).toHaveCount(1);
  await expect(page.locator('#consent')).toHaveClass(/show/);
  expect(external, 'aucune requête tierce avant l\'accord').toEqual([]);
  await expect(page.locator('#wel-strip')).toBeHidden();

  // « Travailler hors ligne » : demande fermée, moteur Fichier, état signalé en orange
  await page.getByRole('button', {name: 'Travailler hors ligne'}).click();
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  expect(await page.evaluate(() => (window as any).__cms.ui.engine)).toBe('file');
  await expect(page.locator('#banner')).toHaveClass(/show/); await expect(page.locator('#banner-text')).toContainText('Hors ligne');   // attente : écrite dans le bandeau (#182)
  expect(external).toEqual([]);
  // « À propos et dépannage » : le moteur Fichier est choisi et son bloc d'import est affiché (déduits de l'état)
  await aboutEngine(page);
  await expect(page.getByRole('button', {name: 'Hors ligne · fichier'})).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#file-block')).toBeVisible();
  await page.locator('#prefs-close').click();

  // Proposition d'ambiance : 13 vignettes distinctes, dans le panneau, sous l'affiche
  await expect(page.locator('#wel-strip')).toBeVisible();
  await expect(page.locator('#wel-amb button')).toHaveCount(13);
  const distinct = await page.evaluate(() => new Set([...document.querySelectorAll<HTMLCanvasElement>('#wel-amb canvas')].map(c => c.toDataURL())).size);
  expect(distinct).toBe(13);
  expect(await page.evaluate(() => !!document.getElementById('wel-strip')!.closest('#panel'))).toBe(true);

  // Choisir une ambiance l'applique, la marque, la mémorise ; « Annuler » revient au départ
  await page.locator('#wel-amb [data-v=naissance]').click();
  await expect.poll(() => page.evaluate(() => { const s = (window as any).__cms.doc; return [s.style.theme, s.style.layout, s.style.markerStyle]; })).toEqual(['sage', 'arch', 'feet']);
  await expect(page.locator('#wel-amb [data-v=naissance]')).toHaveAttribute('aria-pressed', 'true');
  expect(await page.evaluate(() => localStorage.getItem('cms:welcomed'))).toBe('1');
  await page.getByRole('toolbar', {name: 'Actions'}).getByRole('button', {name: 'Annuler'}).click();
  await expect.poll(() => page.evaluate(() => (window as any).__cms.doc.style.layout)).toBe('classic');

  // Fermer la proposition ; au rechargement, plus de proposition (l'accord, lui, est redemandé hors ligne)
  await page.getByRole('button', {name: /Fermer la proposition de départ/}).click();
  await expect(page.locator('#wel-strip')).toBeHidden();
  await page.reload();
  if (await page.locator('#consent.show').isVisible({timeout: 3000}).catch(() => false)) await page.getByRole('button', {name: 'Travailler hors ligne'}).click();
  await expect(page.locator('#wel-strip')).toBeHidden();
  expect(pageErrors).toEqual([]);
});

test('accord donné : mémorisé après rechargement, retirable', async ({page, external}) => {
  await openApp(page, {welcomed: true});
  await page.getByRole('button', {name: 'Afficher la carte', exact: true}).click();
  await expect(page.locator('#consent')).not.toHaveClass(/show/);
  expect(await page.evaluate(() => (window as any).__cms.consent)).toBe(true);
  await expect.poll(() => [...new Set(external)], {message: 'la carte contacte alors OpenFreeMap'}).toContain('tiles.openfreemap.org');
  await page.reload();
  await expect(page.locator('#consent')).not.toHaveClass(/show/);
  external.length = 0;
  await aboutEngine(page);   // À propos et dépannage
  await page.locator('#consent-info button').click();   // « Retirer l'accord » recharge la page
  await expect(page.locator('#consent')).toHaveClass(/show/);
  external.length = 0;   // requêtes encore en vol de la page quittée
  await page.waitForTimeout(1500);
  expect(external, 'après retrait : plus aucune requête tierce').toEqual([]);
});
