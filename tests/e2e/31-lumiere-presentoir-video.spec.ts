// Parcours 31 (#169, lot 3 de l'Horizon 5) : lumière sur l'affiche, Présentoir (#view=gift) et vidéo en boucle.
// Le réseau est coupé hors du site (support.ts) : la carte du Présentoir ne reçoit aucune tuile, mais l'écran, l'accord réseau, la sécurité
// (rien dans IndexedDB, aucun téléchargement sans geste) et la scène s'éprouvent sans elle.
import AxeBuilder from '@axe-core/playwright';
import {readFileSync} from 'node:fs';
import {expect, openApp, tab, test, useFileEngine} from './support.js';

/** Violations « serious » ou « critical » (critère de fusion : aucune) */
const serious = async (page: import('@playwright/test').Page) => (await new AxeBuilder({page}).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze())
  .violations.filter(v => v.impact === 'serious' || v.impact === 'critical').flatMap(v => v.nodes.map(n => `${v.id} : ${n.target.join(' ')}`));
const dbs = (page: import('@playwright/test').Page) => page.evaluate(async () => (await indexedDB.databases()).map(d => d.name));

test('Lumière : fenêtre, options cachées, eau, ambiance, mur noir', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true}); await useFileEngine(page);
  await page.evaluate(() => { (window as any).__cms.doc; });
  await tab(page, 'object');
  await page.locator('#btn-light').click();
  const dlg = page.getByRole('dialog', {name: 'Lumière sur l\'affiche'});
  await expect(dlg).toBeVisible();
  await expect(dlg.locator('.light-poster')).toBeVisible({timeout: 30000});
  await expect(dlg.locator('.light-poster')).toHaveAttribute('data-mode', /webgl|css/);
  // les options sont cachées derrière un bouton discret
  const gear = dlg.getByRole('button', {name: 'Options de lumière'});
  const chips = dlg.getByRole('toolbar', {name: 'Effets de lumière'});
  await expect(gear).toHaveAttribute('aria-expanded', 'false'); await expect(chips).toBeHidden();
  await gear.click(); await expect(chips).toBeVisible();
  await expect(chips.getByRole('button', {name: 'Eau'})).toHaveAttribute('aria-pressed', 'true');   // l'eau est allumée d'office
  for (const n of ['Dorure', 'Jour et nuit']) await expect(chips.getByRole('button', {name: n}), n + ' retiré').toHaveCount(0);
  await expect(dlg.getByText(/Mur (clair|sombre)|Papier kraft/), 'un seul mur : le noir').toHaveCount(0);
  await chips.getByRole('button', {name: 'Eau'}).click();
  await expect(chips.getByRole('button', {name: 'Eau'})).toHaveAttribute('aria-pressed', 'false');
  const tone = chips.getByRole('button', {name: /Assombrir et allumer la ville|Éclaircir l'affiche/});
  await tone.click(); await expect(tone).toHaveAttribute('aria-pressed', 'true');   // l'ambiance se bascule sans toucher à l'eau
  await expect(chips.getByRole('button', {name: 'Eau'})).toHaveAttribute('aria-pressed', 'false');
  expect(await serious(page), 'axe-core : fenêtre Lumière').toEqual([]);
  await dlg.getByRole('button', {name: 'Fermer'}).click();
  await expect(dlg).toBeHidden();
  expect(await dbs(page)).toContain('city-map-studio');   // l'atelier, lui, enregistre
});

test('Lumière : palier CSS de repli et mouvement réduit', async ({page, pageErrors}) => {
  await page.emulateMedia({reducedMotion: 'reduce'});
  await page.addInitScript(() => localStorage.setItem('cms:consent', '1')); await page.addInitScript(() => localStorage.setItem('cms:welcomed', '1'));
  await page.goto('/index.html?test&lumiere=css');
  await page.waitForFunction(() => !!(window as any).__cms?.doc && document.getElementById('poster'));
  await useFileEngine(page); await tab(page, 'object');
  await page.locator('#btn-light').click();
  const poster = page.locator('.light-poster'); await expect(poster).toHaveAttribute('data-mode', 'css', {timeout: 30000});
  await expect(poster.locator('.light-css .lc-poster').first()).toBeVisible();
  await page.getByRole('button', {name: 'Options de lumière'}).click();   // la note se lit dans les options
  await expect(page.getByText('Mouvement réduit')).toBeVisible();
});

test('Présentoir : accueil, accord réseau au clic, rien d\'écrit ni de téléchargé', async ({page, browser, pageErrors}) => {
  await openApp(page, {welcomed: true}); await useFileEngine(page);
  const link: string = await page.evaluate(async () => (await (window as any).__cms.encodeShare()).url.replace('#a=', '#view=gift&a='));
  expect(link).toMatch(/#view=gift&a=[zj]/);
  // le destinataire ouvre le lien dans un navigateur neuf (même origine : IndexedDB et localStorage ne sont pas ceux de l'atelier)
  const ctx = await browser.newContext({viewport: {width: 412, height: 892}, isMobile: true, hasTouch: true, locale: 'fr-FR'});
  const gift = await ctx.newPage(), external: string[] = []; const downloads: string[] = []; gift.on('download', d => downloads.push(d.suggestedFilename()));
  await gift.route('**/*', r => { const u = new URL(r.request().url()); if (u.hostname === '127.0.0.1' || u.protocol === 'data:' || u.protocol === 'blob:') return r.continue(); external.push(u.hostname); return r.abort(); });
  const before = external.length;
  await gift.goto(link.replace(/^.*?\/index\.html/, '/index.html?test'));
  await expect(gift.getByRole('heading', {name: 'Une affiche vous attend'})).toBeVisible({timeout: 20000});
  await expect(gift.getByRole('button', {name: 'Découvrir'})).toBeVisible();
  await expect(gift.getByRole('button', {name: /atelier/i}), 'le Présentoir ne renvoie pas vers l\'atelier').toHaveCount(0);
  await expect(gift.locator('#tabs, [role=tablist]'), 'aucun menu de l\'atelier').toHaveCount(0);
  expect(external.slice(before), 'aucune connexion avant « Découvrir »').toEqual([]);
  await expect(gift.getByText(/OpenFreeMap/)).toBeVisible();   // l'écran annonce le chargement de la carte
  expect(await serious(gift), 'axe-core : écran du Présentoir').toEqual([]);
  // le lien ne vaut accord qu'au clic : rien n'est lu ni écrit
  expect(await dbs(gift), 'aucune base IndexedDB créée par le lien').toEqual([]);
  expect(await gift.evaluate(() => localStorage.getItem('cms:consent'))).toBeNull();
  await gift.getByRole('button', {name: 'Découvrir'}).click();
  await expect.poll(() => external.slice(before).includes('tiles.openfreemap.org'), {timeout: 30000}).toBe(true);
  expect(await gift.evaluate(() => localStorage.getItem('cms:consent'))).toBe('1');   // « Découvrir » vaut accord réseau
  await gift.waitForTimeout(1500);
  expect(downloads, 'aucun téléchargement sans geste').toEqual([]);
  expect(await dbs(gift), 'toujours rien dans IndexedDB').toEqual([]);
  await ctx.close();
});

test('Présentoir : lien invalide ou affiche non offrable', async ({page, pageErrors}) => {
  await page.goto('/index.html?test#view=gift&a=zAAAA');
  await expect(page.getByRole('heading', {name: 'Lien illisible'})).toBeVisible({timeout: 20000});
  expect(await dbs(page)).toEqual([]);
});

test('Vidéo en boucle : MP4 H.264 ou raison affichée', async ({page, pageErrors}) => {
  test.setTimeout(120000);
  await openApp(page, {consent: true, welcomed: true}); await useFileEngine(page);
  await tab(page, 'object');
  await page.locator('#video-format [data-v="4x5"]').click();
  await page.locator('#btn-video').click();
  const out = page.locator('#video-out'), status = page.locator('#video-status');
  await expect(out.or(status.filter({hasText: /MP4|impossible|ne sait pas/}))).toBeVisible({timeout: 90000});
  if (await out.count()) {
    await expect(status).toContainText(/Vidéo prête/);
    const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('#video-dl').click()]);   // geste : le fichier part au clic
    expect(dl.suggestedFilename()).toMatch(/^affiche-.*-boucle-4x5\.mp4$/);
    const bytes = readFileSync((await dl.path())!), text = bytes.toString('latin1');
    expect(text.slice(4, 8), 'boîte ftyp d\'un fichier MP4').toBe('ftyp');
    expect(text, 'H.264 (avc1) et non WebM').toContain('avc1'); expect(text).toContain('moov'); expect(text.slice(0, 4096)).not.toContain('webm');
    expect(bytes.length, 'environ 1,5 Mo (3 Mbit/s, 4 s)').toBeGreaterThan(200_000); expect(bytes.length).toBeLessThan(3_000_000);
    // lisible par le navigateur : 1080 × 1350, 4 s
    const meta = await page.evaluate(() => new Promise<{w: number; h: number; d: number} | null>(res => { const v = document.getElementById('video-out') as HTMLVideoElement;
      const f = () => res({w: v.videoWidth, h: v.videoHeight, d: v.duration }); v.readyState >= 1 ? f() : (v.onloadedmetadata = f, v.onerror = () => res(null)); }));
    if (meta) { expect([meta.w, meta.h]).toEqual([1080, 1350]); expect(meta.d).toBeCloseTo(4, 0); }
  } else await expect(status).toContainText(/MP4|image fixe|impossible/);
});
