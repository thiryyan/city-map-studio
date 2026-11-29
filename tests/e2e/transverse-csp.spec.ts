// Garde-fou transversal : aucune violation de la politique de sécurité du contenu (CSP) sur un parcours complet, en http.
// MapLibre (worker blob:), données du ciel, export, aperçu au mur, diagnostic des services (réponses simulées en panne).
import {expect, openApp, test, useFileEngine} from './support.js';

test('aucune violation de la CSP sur un parcours complet', async ({page, pageErrors}) => {
  const logs: string[] = []; page.on('console', m => { if (m.text().includes('Content Security Policy')) logs.push(m.text()); });
  await page.addInitScript(() => { (window as any).__csp = []; document.addEventListener('securitypolicyviolation', e => (window as any).__csp.push(e.violatedDirective + ' ' + e.blockedURI)); });
  await page.unroute('**/*');
  await page.route('**/*', r => new URL(r.request().url()).hostname === '127.0.0.1' ? r.continue()
    : r.fulfill({status: 503, body: '', headers: {'Access-Control-Allow-Origin': '*'}}));   // services en panne : les requêtes partent, la CSP les laisse partir
  await openApp(page, {welcomed: true});
  await page.locator('#bConsentYes').click();                        // accord : MapLibre (worker blob:) démarre
  await page.waitForFunction(() => (window as any).__cms.mlLib === 'ok', null, {timeout: 20000});
  await useFileEngine(page);
  for (const tab of ['style', 'repere', 'textes', 'lieu']) await page.evaluate(t => (window as any).__cms.showTab(t), tab);
  await page.evaluate(() => (window as any).__cms.setLayout('sky'));   // données du ciel (script chargé à la demande)
  await page.waitForFunction(() => !!(window as any).SKY_DATA, null, {timeout: 20000});
  await page.evaluate(() => (window as any).__cms.setLayout('souvenir'));
  await page.evaluate(() => (window as any).__cms.showTab('export'));
  const [dl] = await Promise.all([page.waitForEvent('download', {timeout: 60000}), page.locator('#bExport').click()]);
  expect(dl.suggestedFilename()).toMatch(/\.png$/);
  await page.locator('#resClose').click();
  await page.locator('#bMockup').click(); await page.locator('#mockClose').click();
  await page.evaluate(() => (window as any).__cms.showTab('lieu'));
  await page.locator('#adv').evaluate(d => { (d as HTMLDetailsElement).open = true; });
  await page.locator('#bDiag').click();   // requêtes vers chaque service autorisé
  await page.waitForTimeout(1500);
  expect(await page.evaluate(() => (window as any).__csp), 'violations de la CSP').toEqual([]);
  expect(logs).toEqual([]);
  expect(pageErrors).toEqual([]);
});
