// Parcours 16 (#141) : « Son et souvenir » — un code QR vers un lien ou un message. La section est repliée et son module chargé à la demande :
// rien n'est téléchargé tant qu'on ne l'ouvre pas ; le code apparaît sur l'affiche à la saisie (entrée du journal d'emprises), un lien http est refusé,
// l'emplacement et la légende se règlent, le toucher du code ouvre la section, le code survit au rechargement. Moteur Fichier, aucun réseau tiers.
import {type Page} from '@playwright/test';
import {expect, openApp, tab, test, useFileEngine} from './support.js';

const LINK = 'https://example.org/notre-chanson';
const entries = (page: Page) => page.evaluate(() => ((window as any).__cms.journal as any[]).filter(e => e.kind === 'qr').map(e => e.bbox));
const qrBox = async (page: Page) => { await expect.poll(async () => (await entries(page)).length, {timeout: 10000}).toBe(1); return (await entries(page))[0] as {x1: number; y1: number; x2: number; y2: number}; };

test('Son et souvenir : lien, message, légende, emplacement, toucher, rechargement', async ({page, external, pageErrors}) => {
  const chunks: string[] = [];
  page.on('request', r => { if (/\/js\/chunk\./.test(r.url())) chunks.push(r.url()); });
  await openApp(page, {consent: true, welcomed: true});
  await useFileEngine(page);
  await tab(page, 'story', {folded: true});
  const hosts0 = external.length, before = chunks.length, fold = page.locator('#sound');
  await expect(fold).toBeVisible(); await expect(fold).not.toHaveAttribute('open', '');
  expect(await entries(page), 'aucun code par défaut').toHaveLength(0);

  // L'ouverture de la section charge son module
  await fold.locator('summary').click();
  await expect(page.locator('#qr-content')).toBeVisible();
  expect(chunks.length, 'module du code chargé à l\'ouverture').toBeGreaterThan(before);

  // Lien https : le code apparaît
  await page.locator('#qr-content').fill(LINK);
  await expect(page.locator('#qr-status')).toContainText('caractères');
  const a = await qrBox(page);
  expect(a.x2 - a.x1).toBeGreaterThan(20); expect(a.x2).toBeLessThanOrEqual(await page.evaluate(() => (document.getElementById('cv-over') as HTMLCanvasElement).width));
  await expect(page.locator('#qr-read')).toContainText('A4');
  await expect(fold.locator('summary small')).toHaveText('lien');

  // Légende, puis emplacement : en haut à gauche de la carte, le bloc change de place
  await page.locator('#qr-caption').fill('Scannez pour écouter notre chanson');
  await page.getByRole('button', {name: 'Carte, en haut à gauche'}).click();
  await expect.poll(async () => (await qrBox(page)).x1).toBeLessThan(a.x1);
  expect(await page.evaluate(() => (window as any).__cms.doc.qr.pos)).toBe('map-tl');

  // Un lien http est refusé : message d'erreur, plus de code
  await page.locator('#qr-content').fill('http://example.org');
  await expect(page.locator('#qr-status')).toContainText('https://');
  await expect.poll(async () => (await entries(page)).length).toBe(0);

  // Message libre : le code revient, sans lien
  await page.getByRole('button', {name: 'Message', exact: true}).click();
  await page.locator('#qr-content').fill('Pour toi, toujours.');
  await qrBox(page);
  await expect(fold.locator('summary small')).toHaveText('message');

  // Toucher le code (inspecteur) : la section s'ouvre
  await tab(page, 'look');
  await page.evaluate(() => { const c = (window as any).__cms; c.inspect(c.journal.find((e: any) => e.kind === 'qr')); });
  await tab(page, 'story', {folded: true});
  await expect(page.locator('#qr-content')).toBeVisible();

  // Rechargement : le code est retrouvé et redessiné
  expect(external.length, 'le code ne contacte aucun service (calculé sur l\'appareil)').toBe(hosts0);
  await page.waitForTimeout(600);   // enregistrement différé de l'affiche
  await page.reload();
  await page.waitForFunction(() => !!(window as any).__cms?.doc && document.getElementById('poster'), null, {timeout: 20000});
  expect(await page.evaluate(() => (window as any).__cms.doc.qr.content)).toBe('Pour toi, toujours.');
  await useFileEngine(page);
  await qrBox(page);

  // Retirer le code
  await tab(page, 'story');   // ouvre les sections repliables
  await page.locator('#btn-qr-clear').click();
  await expect.poll(async () => (await entries(page)).length).toBe(0);
  expect(pageErrors).toEqual([]);
});
