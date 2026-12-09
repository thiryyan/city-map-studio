// Parcours 64 (#206) : « Données de l'appareil » (Préférences) : taille par catégorie, export, suppression confirmée, sauvegarde complète, restauration, remise à zéro.
import {readFileSync} from 'node:fs';
import {aboutEngine, expect, openApp, test} from './support.js';
import type {Page} from '@playwright/test';

const GJ = {type: 'FeatureCollection', features: [
  {type: 'Feature', geometry: {type: 'Polygon', coordinates: [[[1.333, 47.585], [1.338, 47.585], [1.338, 47.588], [1.333, 47.588], [1.333, 47.585]]]}, properties: {building: 'yes'}},
  {type: 'Feature', geometry: {type: 'LineString', coordinates: [[1.33, 47.584], [1.34, 47.589]]}, properties: {highway: 'residential', name: 'Rue du Test'}},
  {type: 'Feature', geometry: {type: 'Point', coordinates: [1.3359, 47.5861]}, properties: {place: 'city', name: 'Blois'}}]};
const section = async (page: Page) => { const no = page.getByRole('button', {name: 'Travailler hors ligne'}); if (await no.isVisible()) await no.click(); await aboutEngine(page); const f = page.locator('#fold-prefs-data'); if (!(await f.evaluate(e => (e as HTMLDetailsElement).open))) await f.locator('> summary').click(); await expect(page.locator('#dd-list li')).toHaveCount(6); };
const cat = (page: Page, id: string) => page.locator(`#dd-list [data-cat="${id}"]`);
/** Clique et attend le rechargement de la page qui suit */
const reloads = async (page: Page, click: () => Promise<void>) => { await Promise.all([page.waitForEvent('load', {timeout: 15000}), click()]); await page.waitForFunction(() => !!(window as any).__cms?.doc && document.getElementById('poster'), null, {timeout: 20000}); };

test('données de l\'appareil : mesure, export, suppression, sauvegarde, restauration, remise à zéro', async ({page, pageErrors}) => {
  await openApp(page, {welcomed: true});
  const refuse = page.getByRole('button', {name: 'Travailler hors ligne'}); if (await refuse.isVisible()) await refuse.click();
  await page.evaluate(() => { localStorage.setItem('cms:uiScale', '130'); (window as any).__cms.setEngine('file', true); });
  await aboutEngine(page);
  await page.locator('#file-in').setInputFiles({name: 'ville.geojson', mimeType: 'application/geo+json', buffer: Buffer.from(JSON.stringify(GJ))});
  await page.waitForFunction(() => !!(window as any).__cms.osmData, null, {timeout: 10000});
  await page.locator('#prefs-close').click();
  await section(page);
  // Mesure par catégorie
  await expect(cat(page, 'maps')).toContainText('1 carte'); await expect(cat(page, 'recipes')).toContainText('aucun enregistrement'); await expect(cat(page, 'prefs')).toContainText('réglage');
  await expect(page.locator('#dd-total')).toContainText('Total estimé');
  // Export d'une catégorie : un fichier de sauvegarde
  const [dl] = await Promise.all([page.waitForEvent('download'), cat(page, 'maps').locator('[data-dd-export]').click()]);
  expect(dl.suggestedFilename()).toMatch(/^city-map-studio-maps-\d{4}-\d{2}-\d{2}\.cmsbak$/);
  expect(readFileSync((await dl.path())!).subarray(0, 10).toString()).toBe('CMSBACKUP1');
  // Sauvegarde complète
  const [full] = await Promise.all([page.waitForEvent('download'), page.locator('#dd-backup').click()]);
  expect(full.suggestedFilename()).toMatch(/^city-map-studio-sauvegarde-/); const fullPath = (await full.path())!;
  // Suppression des cartes : confirmation d'abord, puis rechargement
  await cat(page, 'maps').locator('[data-dd-delete]').click();
  await expect(page.locator('#dd-confirm')).toContainText('définitive'); await expect(page.locator('#dd-confirm-export')).toBeVisible();
  await page.locator('#dd-cancel').click(); await expect(page.locator('#dd-confirm')).toHaveCount(0); await expect(cat(page, 'maps')).toContainText('1 carte');
  await cat(page, 'maps').locator('[data-dd-delete]').click();
  await reloads(page, () => page.locator('#dd-confirm-go').click());
  await section(page); await expect(cat(page, 'maps')).toContainText('aucun enregistrement');
  // Restauration de la sauvegarde complète : la carte revient
  await page.locator('#dd-restore-in').setInputFiles(fullPath);
  await expect(page.locator('#dd-confirm')).toContainText('Restaurer'); await expect(page.locator('#dd-confirm')).toContainText('1 carte');
  await reloads(page, () => page.locator('#dd-confirm-go').click());
  await section(page); await expect(cat(page, 'maps')).toContainText('1 carte');
  // Un fichier qui n'est pas une sauvegarde est refusé
  await page.locator('[data-dd-import="maps"]').setInputFiles({name: 'x.cmsbak', mimeType: 'application/octet-stream', buffer: Buffer.from('rien')});
  await expect(page.locator('#dd-note')).toContainText('pas une sauvegarde');
  // Remise à zéro : accord explicite requis
  await page.locator('#dd-wipe').click();
  await expect(page.locator('#dd-confirm')).toContainText('Remettre l\'application à zéro'); await expect(page.locator('#dd-confirm-go')).toBeDisabled();
  await page.locator('#dd-wipe-ack').check(); await expect(page.locator('#dd-confirm-go')).toBeEnabled();
  await reloads(page, () => page.locator('#dd-confirm-go').click());
  expect(await page.evaluate(() => localStorage.getItem('cms:uiScale'))).toBeNull();
  await section(page); await expect(cat(page, 'maps')).toContainText('aucun enregistrement');
  expect(pageErrors).toEqual([]);
});
