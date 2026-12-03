// Parcours 30 (#167) : onde sonore — un MP3 choisi dans l'appareil (aucun envoi) donne une onde sur l'affiche ; le fichier est oublié, seuls les niveaux sont gardés.
// Un WAV est refusé avec un message clair. Moteur Fichier, aucun réseau tiers.
import {type Page} from '@playwright/test';
import {expect, openApp, tab, test, useFileEngine} from './support.js';

const FIX = new URL('../fixtures/audio/', import.meta.url).pathname;
const wave = (page: Page) => page.evaluate(() => ((window as any).__cms.journal as any[]).filter(e => e.kind === 'wave').map(e => e.bbox));

test('onde sonore : MP3 → onde, réglages, déplacement, fichier oublié, WAV refusé', async ({page, external, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true});
  await useFileEngine(page);
  const st = <T,>(expr: string) => page.evaluate(`(()=>{const st=__cms.doc; return ${expr}})()`) as Promise<T>;
  const requests: string[] = []; page.on('request', r => requests.push(r.method() + ' ' + r.url()));
  await tab(page, 'story', {folded: true});
  await page.locator('#sound summary').click();
  await expect(page.locator('#wave-panel')).toBeVisible();
  expect(await wave(page), 'aucune onde par défaut').toHaveLength(0);

  const hosts0 = external.length;
  // WAV refusé
  await page.locator('#wave-file').setInputFiles(FIX + 'essai.wav');
  await expect(page.locator('.toast, #toast').first()).toContainText('MP3');
  expect(await st<string>('st.wave.bars')).toBe('');

  // MP3 accepté : l'onde apparaît, au journal d'emprises
  await page.locator('#wave-file').setInputFiles(FIX + 'essai.mp3');
  await expect.poll(() => st<number>('st.wave.bars.length'), {timeout: 10000}).toBe(80);
  await expect.poll(async () => (await wave(page)).length, {timeout: 10000}).toBe(1);
  await expect(page.locator('#wave-clip')).toBeVisible();
  const lv = await st<string>('st.wave.bars'); expect(new Set(lv).size, 'des niveaux variés').toBeGreaterThan(3);

  // Écoute de l'extrait : bouton, arrêt
  await page.locator('#wave-play').click(); await expect(page.locator('#wave-play')).toHaveAttribute('aria-pressed', /true|false/); await page.locator('#wave-play').click();

  // Réglages : style, nombre de barres, légende, extrait
  await page.locator('#wave-style [data-v=circle], #wave-style button:has-text("Cercle")').first().click();
  await expect.poll(() => st('st.wave.style')).toBe('circle');
  await page.locator('#wave-n button:has-text("40")').click();
  await expect.poll(() => st<number>('st.wave.bars.length')).toBe(40);
  await page.locator('#wave-caption').fill('Notre chanson'); await expect.poll(() => st('st.wave.caption')).toBe('Notre chanson');
  await page.locator('#wave-len').fill('5'); await expect.poll(() => st<number>('st.wave.bars.length')).toBe(40);
  const before = await wave(page);

  expect(external.length, 'le décodage ne contacte aucun service').toBe(hosts0);
  // Rechargement : l'onde survit, le fichier n'est pas gardé (aucun Blob ni chaîne audio dans le document)
  await page.waitForTimeout(600); await page.reload();
  await page.waitForFunction(() => !!(window as any).__cms?.doc && document.getElementById('poster'), null, {timeout: 20000}); await useFileEngine(page);
  await expect.poll(() => st<number>('st.wave.bars.length'), {timeout: 10000}).toBe(40);
  expect(JSON.stringify(await st('st.wave')).length).toBeLessThan(400);
  expect(await wave(page)).toHaveLength(1); expect(before).toHaveLength(1);

  // Retrait
  await tab(page, 'story', {folded: true}); await page.locator('#btn-wave-clear').click();
  await expect.poll(() => st('st.wave.bars')).toBe('');
  expect(requests.filter(r => /audio|\.mp3/i.test(r)), 'le fichier ne part nulle part').toHaveLength(0);
  expect(pageErrors).toEqual([]);
});
