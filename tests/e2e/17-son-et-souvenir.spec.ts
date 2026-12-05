// Parcours 17 (#141) : « Son et souvenir » — un code QR vers un lien ou un message. La section est repliée et son module chargé à la demande :
// rien n'est téléchargé tant qu'on ne l'ouvre pas ; le code apparaît sur l'affiche à la saisie (entrée du journal d'emprises), un lien http est refusé,
// l'emplacement et la légende se règlent, le toucher du code ouvre la section, le code survit au rechargement. Moteur Fichier, aucun réseau tiers.
import {type Page} from '@playwright/test';
import {expect, intentOf, openApp, saved, settled, setIntent, stable, tab, test, useFileEngine} from './support.js';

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
  await expect.poll(() => page.evaluate(() => (window as any).__cms.perfText())).toContain('Code QR visible après la saisie');   // mesure de la porte 4 (#149)
  await expect(page.locator('#qr-read')).toContainText('A4');
  await expect(page.locator('#sound-cur')).toHaveText('lien');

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
  await expect(page.locator('#sound-cur')).toHaveText('message');

  // Toucher le code (inspecteur) : la section s'ouvre
  await tab(page, 'look');
  await page.evaluate(() => { const c = (window as any).__cms; c.inspect(c.journal.find((e: any) => e.kind === 'qr')); });
  await tab(page, 'story', {folded: true});
  await expect(page.locator('#qr-content')).toBeVisible();

  // Rechargement : le code est retrouvé et redessiné
  expect(external.length, 'le code ne contacte aucun service (calculé sur l\'appareil)').toBe(hosts0);
  await saved(page);   // enregistrement différé de l'affiche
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

// #146 : déplacer le code en mode Modifier — choix « Code QR », glisser, aimantation, une étape d'historique, retour à un emplacement, clavier.
test('Code QR : glisser en mode Modifier, annuler, rétablir, revenir à un emplacement, clavier', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true});
  await useFileEngine(page);
  const qr = () => page.evaluate(() => (window as any).__cms.doc.qr) as Promise<{pos: string; free: {x: number; y: number} | null}>;
  const bar = page.getByRole('toolbar', {name: 'Actions'}), toggleEdit = () => bar.getByRole('button', {name: /^(Modifier|Terminer)/}).click();
  await tab(page, 'story', {folded: true});
  await page.locator('#sound summary').click();
  await page.locator('#qr-content').fill(LINK); await qrBox(page);
  expect((await qr()).free, 'aucune position libre au départ').toBeNull();
  await settled(page);   // l'histoire fige son étape avant le geste

  // Sans code, pas de choix « Code QR » ; avec code valide, il apparaît
  await toggleEdit();
  expect(await page.evaluate(() => (window as any).__cms.editIntent.available())).toContain('qr'); await setIntent(page, 'qr');
  expect(await intentOf(page)).toBe('qr'); await expect(page.locator('#toast')).toHaveText('Code QR · Glissez le code pour le déplacer');
  const hit = page.locator('#hit-qr'); await expect(hit).toBeVisible();

  // Glisser vers le centre de l'affiche : position libre, bloc entier dans l'affiche. L'affiche s'agrandit en Modification : son cadre et celui
  // de la zone de prise ne sont lus qu'une fois immobiles (lus pendant l'agrandissement, le geste partait d'ailleurs ou s'arrêtait trop tôt)
  await stable(page); await stable(page, '#hit-qr');
  const poster = (await page.locator('#poster').boundingBox())!, b = (await hit.boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down();
  await page.mouse.move(poster.x + poster.width * 0.5, poster.y + poster.height * 0.45, {steps: 8}); await page.mouse.up();
  await expect.poll(async () => (await qr()).free).not.toBeNull();
  const a = (await qr()).free!; expect(Math.abs(a.x - 0.5)).toBeLessThan(0.08); expect(Math.abs(a.y - 0.45)).toBeLessThan(0.08);
  const box = await qrBox(page), W = await page.evaluate(() => (document.getElementById('cv-over') as HTMLCanvasElement).width);
  expect(box.x1).toBeGreaterThan(0); expect(box.x2).toBeLessThan(W);
  await settled(page);

  // Annuler et rétablir restituent la position exacte (une seule étape pour tout le geste)
  await bar.getByRole('button', {name: 'Annuler'}).click(); await expect.poll(async () => (await qr()).free).toBeNull();
  await bar.getByRole('button', {name: 'Rétablir'}).click(); await expect.poll(async () => (await qr()).free).toEqual(a);

  // Glisser contre le bord bas : le bloc reste dans l'affiche, marge de sécurité de 5 mm comprise
  await stable(page, '#hit-qr'); const b2 = (await hit.boundingBox())!;
  await page.mouse.move(b2.x + b2.width / 2, b2.y + b2.height / 2); await page.mouse.down();
  await page.mouse.move(poster.x + poster.width * 0.5, poster.y + poster.height * 1.2, {steps: 12}); await page.mouse.up();
  await expect.poll(async () => (await qr()).free?.y ?? 0).toBeGreaterThan(0.8);
  const edge = (await qr()).free!; expect(edge.y).toBeLessThan(0.97);
  await settled(page);

  // « Revenir à un emplacement » dans le panneau
  await toggleEdit();   // Terminer
  await tab(page, 'story', {folded: true});
  await expect(page.getByRole('button', {name: 'Libre'})).toBeVisible();
  await page.locator('#btn-qr-unfree').click(); await expect.poll(async () => (await qr()).free).toBeNull();
  await expect(page.locator('#btn-qr-unfree')).toHaveCount(0);

  // Clavier : flèches en mode Modifier (1 %, Maj : 5 %), Origine revient à un emplacement
  await toggleEdit(); await setIntent(page, 'qr');
  await hit.focus(); await page.keyboard.press('ArrowRight');
  await expect.poll(async () => (await qr()).free).not.toBeNull();
  const k1 = (await qr()).free!; await page.keyboard.press('Shift+ArrowDown');
  await expect.poll(async () => ((await qr()).free?.y ?? 0) - k1.y).toBeGreaterThan(0.04);
  await page.keyboard.press('Home'); await expect.poll(async () => (await qr()).free).toBeNull();
  expect(pageErrors).toEqual([]);
});

test('Code QR : fond du code (papier, blanc, autre couleur)', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true});
  await useFileEngine(page);
  await tab(page, 'story', {folded: true});
  await page.locator('#sound summary').click();
  await page.locator('#qr-content').fill(LINK);
  await qrBox(page);
  const bg = () => page.evaluate(() => (window as any).__cms.doc.qr.bg);
  expect(await bg()).toBe('auto');
  const seg = page.locator('#qr-bg');
  await seg.getByRole('button', {name: 'Blanc'}).click();
  await expect.poll(bg).toBe('#ffffff');
  await seg.getByRole('button', {name: 'Autre'}).click();
  await expect(page.locator('#qr-bg-color')).toBeVisible();
  await page.locator('#qr-bg-theme button').nth(1).click();   // une couleur du thème
  await expect.poll(bg).toMatch(/^#[0-9a-f]{6}$/i); expect(await bg()).not.toBe('auto');
  await page.locator('#qr-bg-color').fill('#f4e9c8');
  await expect.poll(bg).toBe('#f4e9c8');
  await seg.getByRole('button', {name: 'Papier'}).click();
  await expect.poll(bg).toBe('auto');
  expect(pageErrors).toEqual([]);
});
