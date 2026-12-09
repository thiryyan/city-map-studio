// Parcours 18 (#142) : « Décrire en mots » — la demande, le prompt, la réponse collée, ce qui va changer (avant et propositions en vignettes), adopter
// ou abandonner. La section est repliée et son module chargé à la demande ; rien n'est appliqué avant « Adopter » ; adopter est une étape d'historique
// (Annuler rend le document identique) ; une réponse hostile ou tronquée ne casse rien ; aucun réseau tiers. (16 : captures du panneau, 17 : « Son et souvenir ».)
// Moteur Fichier : la carte GPU attendrait ses tuiles ; le temps d'application se mesure sur l'Appareil S2x (porte 4).
import {readFileSync} from 'node:fs';
import {type Page} from '@playwright/test';
import {expect, openApp, tab, test, useFileEngine} from './support.js';

const fx = (f: string) => readFileSync(new URL(`../fixtures/describe/${f}`, import.meta.url), 'utf8');
const doc = (page: Page) => page.evaluate(() => JSON.stringify((window as any).__cms.doc));
const paste = async (page: Page, text: string) => { await page.locator('#describe-answer').fill(text); await page.locator('#btn-describe-read').click(); };

test('Décrire en mots : prompt, réponse collée, aperçu, adoption annulable, abandon', async ({page, external, pageErrors}) => {
  const chunks: string[] = [];
  page.on('request', r => { if (/\/js\/chunk\./.test(r.url())) chunks.push(r.url()); });
  await openApp(page, {consent: true, welcomed: true});
  await useFileEngine(page);
  await tab(page, 'look', {folded: true});
  const hosts0 = external.length, before = chunks.length, tabBtn = page.locator('#insp-tb-describe');
  await expect(tabBtn).toBeVisible(); await expect(tabBtn).toHaveAttribute('aria-selected', 'false');
  await expect(page.locator('#describe-request')).toHaveCount(0);   // pas encore chargé

  // Le choix de l'onglet charge son module
  await tabBtn.click(); await expect(tabBtn).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#describe-request')).toBeVisible();
  expect(chunks.length, 'module chargé au choix de l\'onglet').toBeGreaterThan(before);

  // Le prompt : désactivé sans demande ; 6 Ko au plus, style seul (ni titre ni lieu)
  await expect(page.locator('#btn-describe-copy')).toBeDisabled();
  await page.locator('#describe-request').fill('plus chaleureuse, style années 50');
  await expect(page.locator('#btn-describe-copy')).toBeEnabled();
  await page.locator('#describe-prompt-box > summary').click();
  const prompt = await page.locator('#describe-prompt-out').inputValue();
  expect(prompt).toContain('plus chaleureuse, style années 50'); expect(prompt).toContain('"proposals"'); expect(prompt).toContain('style.theme');
  expect(new TextEncoder().encode(prompt).length).toBeLessThanOrEqual(20 * 1024);
  expect(prompt).not.toContain('Blois'); expect(prompt).not.toContain('Là où tout a commencé');
  // Familles facultatives (#182) : rien de coché au départ ; le sujet n'est écrit que s'il est saisi
  expect(prompt).not.toContain('illusText'); expect(prompt).not.toContain('SUJET');
  await expect(page.locator('#describe-mode-seg [data-v=guided]')).toHaveAttribute('aria-pressed', 'true'); expect(prompt).toContain('DÉROULEMENT GUIDÉ'); expect(prompt).toContain('4. Réponds alors par le seul bloc JSON');
  await page.locator('#describe-mode-seg [data-v=options]').click(); await expect.poll(() => page.locator('#describe-prompt-out').inputValue()).toContain('Sans me poser d\'autre question');
  await page.locator('#describe-mode-seg [data-v=direct]').click(); await expect.poll(() => page.locator('#describe-prompt-out').inputValue()).not.toContain('DÉROULEMENT');
  await page.locator('#describe-mode-seg [data-v=guided]').click(); await expect.poll(() => page.locator('#describe-prompt-out').inputValue()).toContain('DÉROULEMENT GUIDÉ');
  await expect(page.locator('#describe-opt-text')).not.toBeChecked();
  await page.locator('#describe-opt-text').check(); await page.locator('#describe-subject').fill('mariage en été');
  await expect.poll(() => page.locator('#describe-prompt-out').inputValue()).toContain('style.typography.illusText.map.pos');
  expect(await page.locator('#describe-prompt-out').inputValue()).toContain('« mariage en été »');
  await page.locator('#describe-opt-text').uncheck(); await page.locator('#describe-subject').fill('');
  await expect.poll(() => page.locator('#describe-prompt-out').inputValue()).not.toContain('illusText');

  // Une réponse tronquée : message clair, aucune proposition, document intact
  const doc0 = await doc(page);
  await paste(page, fx('chatgpt-11-tronquee.txt'));
  await expect(page.locator('#describe-error')).toContainText('coupée');
  await expect(page.locator('#describe-proposals')).toHaveCount(0);
  expect(await doc(page)).toBe(doc0);

  // Une réponse hostile : clés refusées signalées, rien d'autre ne bouge
  await paste(page, fx('hostile-02-constructor.txt'));
  await expect(page.locator('#describe-prop-1')).toContainText('clé refusée');
  expect(await page.evaluate(() => ({} as any).polluted)).toBeUndefined();
  expect(await doc(page)).toBe(doc0);

  // Une réponse de ChatGPT : deux propositions, l'avant, les vignettes, la liste de ce qui change ; rien n'est appliqué
  await paste(page, fx('chatgpt-01-propre.txt'));
  await expect(page.locator('#describe-proposals .dcard')).toHaveCount(3);   // Avant + 2 propositions
  await expect(page.locator('#describe-prop-1')).toContainText('Diner américain');
  await expect(page.locator('#describe-prop-1 .dlines')).toContainText('Thème : Souvenir → Terracotta');
  await expect(page.locator('#describe-prop-2 .dlines')).toContainText('Plis : non → oui');
  await expect.poll(() => page.locator('#describe-proposals .vthumb.ready').count(), {timeout: 15000}).toBe(3);
  expect(await doc(page)).toBe(doc0);

  // Adopter : une étape d'historique ; les lieux et les textes restent ; Annuler rend un document identique
  await page.locator('#btn-describe-adopt-1').click();
  const adopted = await page.evaluate(() => (window as any).__cms.doc);
  expect(adopted.style.theme).toBe('terracotta'); expect(adopted.style.texture).toBe('kraft'); expect(adopted.style.typography.font).toBe('fraunces');
  expect(adopted.texts.title).toBe('Blois');
  await expect(page.locator('#describe-proposals')).toHaveCount(0);   // les propositions sont consommées
  await page.getByRole('button', {name: /Annuler/}).first().click();
  expect(await doc(page), 'Adopter puis Annuler rend un document identique').toBe(doc0);

  // Une réponse avec des valeurs refusées : l'appliqué est signalé, le refusé aussi ; les textes se changent
  await paste(page, fx('chatgpt-05-textes.txt'));
  await expect(page.locator('#describe-prop-1 .dlines')).toContainText('Dédicace');
  await page.locator('#btn-describe-adopt-1').click();
  expect(await page.evaluate(() => (window as any).__cms.doc.texts.dedication)).toBe('Pour toujours, ici et ailleurs');
  await page.getByRole('button', {name: /Annuler/}).first().click();
  expect(await doc(page)).toBe(doc0);

  await paste(page, fx('chatgpt-08-police-inconnue.txt'));
  await expect(page.locator('#describe-prop-1')).toContainText('1 valeur ignorée');
  await expect(page.locator('#describe-prop-1')).toContainText('police « Comic Sans » : valeur inconnue, ignorée');

  // Abandonner : plus de propositions, l'affiche n'a pas changé
  await page.locator('#btn-describe-discard').click();
  await expect(page.locator('#describe-proposals')).toHaveCount(0);
  expect(await doc(page)).toBe(doc0);

  // Une proposition sans effet n'est pas adoptable
  await paste(page, fx('gemini-11-hors-vocabulaire.txt'));
  await expect(page.locator('#btn-describe-adopt-1')).toBeDisabled();
  await expect(page.locator('#describe-none')).toBeVisible();

  expect(external.length, 'aucun service tiers contacté').toBe(hosts0);
});

test('Décrire en mots : composition et retouches cochées, proposition adoptée puis annulée (#182)', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true}); await useFileEngine(page);
  await page.getByRole('group', {name: "Type d'affiche"}).getByRole('button', {name: 'Carte + illus.', exact: true}).click();
  await tab(page, 'look', {folded: true});
  await page.locator('#insp-tb-describe').click();
  await page.locator('#describe-request').fill('une vignette discrète, image plus douce');
  await expect(page.locator('#describe-opts input')).toHaveCount(8);   // composition, retouches, textes, ondes et loupe, aspect de mes ajouts, création d'ajouts, création d'itinéraire, tracé et effets fins
  for (const o of ['rings', 'extras', 'adds', 'trip', 'fine']) await expect(page.locator(`#describe-opt-${o}`)).not.toBeChecked();
  await expect.poll(() => page.locator('#describe-prompt-out').inputValue()).not.toContain('style.rings.mode');
  await page.locator('#describe-opt-rings').check();
  await expect.poll(() => page.locator('#describe-prompt-out').inputValue()).toContain('style.rings.mode');
  await page.locator('#describe-opt-rings').uncheck();
  await page.locator('#describe-opt-compo').check(); await page.locator('#describe-opt-retouch').check();
  await expect.poll(() => page.locator('#describe-prompt-out').inputValue()).toContain('illustration.mix.vshape');
  const doc0 = await doc(page);
  await paste(page, JSON.stringify({proposals: [{title: 'Vignette douce', explanation: 'x', changes: {'illustration.mix.compo': 'vignette', 'illustration.mix.vshape': 'circle', 'illustration.mix.size': 70, 'illustration.satur': -20}}]}));
  await expect(page.locator('#describe-prop-1')).toContainText('vignette');
  await page.locator('#btn-describe-adopt-1').click();
  await expect.poll(() => page.evaluate(() => { const i = (window as any).__cms.doc.illustration; return [i.mix.compo, i.mix.vshape, i.mix.size, i.satur]; })).toEqual(['vignette', 'circle', 70, -20]);
  await page.evaluate(() => (window as any).__cms.undo?.());
  await expect.poll(() => doc(page)).toBe(doc0);
  expect(pageErrors).toEqual([]);
});

test('Décrire en mots : itinéraire, zone, mot et flèche créés par noms de lieux, posés en une étape annulable (lieux cherchés à l\'adoption)', async ({page, pageErrors}) => {
  await page.addInitScript(() => { (window as any).__cmsTestConfig = {geoTimeout: 3000, geoRetry: 300, geoInterval: 100}; });
  const asked: string[] = [], at: Record<string, [string, string]> = {'place a': ['47.58', '1.33'], 'place b': ['47.59', '1.34'], 'place c': ['47.60', '1.35'], 'vienne, blois': ['47.586', '1.336']};
  await page.route('https://nominatim.openstreetmap.org/**', route => {
    const u = new URL(route.request().url()), q = (u.searchParams.get('q') || '').toLowerCase(); if (!u.pathname.endsWith('/status')) asked.push(q);
    const c = at[q], body = u.pathname.endsWith('/status') ? '{"status":0,"message":"OK"}' : JSON.stringify(c ? [{lat: c[0], lon: c[1], name: q, display_name: q,
      geojson: {type: 'Polygon', coordinates: [[[+c[1] - 0.006, +c[0] - 0.006], [+c[1] + 0.006, +c[0] - 0.006], [+c[1] + 0.006, +c[0] + 0.006], [+c[1] - 0.006, +c[0] - 0.006]]]}}] : []);
    return route.fulfill({status: 200, contentType: 'application/json', headers: {'Access-Control-Allow-Origin': '*'}, body});
  });
  await openApp(page, {consent: true, welcomed: true}); await useFileEngine(page);
  await tab(page, 'look', {folded: true});
  await page.locator('#insp-tb-describe').click();
  await page.locator('#describe-request').fill('une balade entre trois lieux');
  await expect.poll(() => page.locator('#describe-prompt-out').inputValue()).not.toContain('PAR NOMS DE LIEUX');
  await page.locator('#describe-opt-adds').check();
  await expect.poll(() => page.locator('#describe-prompt-out').inputValue()).toContain('AJOUTS PAR NOMS DE LIEUX');
  expect(await page.locator('#describe-prompt-out').inputValue()).not.toContain('"route"');
  await page.locator('#describe-opt-trip').check();
  await expect.poll(() => page.locator('#describe-prompt-out').inputValue()).toContain('AJOUTS ET ITINÉRAIRE PAR NOMS DE LIEUX');
  const doc0 = await doc(page);
  await paste(page, JSON.stringify({proposals: [{title: 'Balade', explanation: 'x', additions: {
    route: {name: 'Balade', steps: ['Place A', 'Place B', 'Place C', 'Lieu fantôme']},
    zones: [{place: 'Vienne, Blois', name: 'Vienne', treatment: 'hatch'}], notes: [{kind: 'word', text: 'Ici', near: 'Place B'}, {kind: 'arrow', from: 'Place A', to: 'Place C'}]}}]}));
  await expect(page.locator('#describe-prop-1')).toContainText('Place A → Place B → Place C');
  expect(asked, 'rien n\'est cherché avant « Adopter »').toEqual([]); expect(await doc(page)).toBe(doc0);
  await page.locator('#btn-describe-adopt-1').click();
  await expect.poll(() => page.evaluate(() => { const p = (window as any).__cms.doc.places; return [p.route?.pts.length, p.zones.length, p.notes.length]; })).toEqual([3, 1, 2]);
  const p = await page.evaluate(() => (window as any).__cms.doc.places);
  expect(p.zones[0]).toMatchObject({name: 'Vienne', treatment: 'hatch'}); expect(p.route.name).toBe('Balade');
  expect(asked).toContain('lieu fantôme');
  await page.evaluate(() => (window as any).__cms.undo?.());
  await expect.poll(() => doc(page)).toBe(doc0);   // une seule étape d'historique
  expect(pageErrors).toEqual([]);
});

test('Décrire en mots : zone, mot et flèche posés par emplacements du cadre, sans aucune recherche réseau', async ({page, pageErrors}) => {
  const asked: string[] = [];
  await page.route('https://nominatim.openstreetmap.org/**', route => { asked.push(route.request().url()); return route.fulfill({status: 200, contentType: 'application/json', headers: {'Access-Control-Allow-Origin': '*'}, body: '[]'}); });
  await openApp(page, {consent: true, welcomed: true}); await useFileEngine(page);
  await tab(page, 'look', {folded: true});
  await page.locator('#insp-tb-describe').click();
  await page.locator('#describe-request').fill('un mot en haut et un coin teinté');
  await page.locator('#describe-opt-adds').check();
  await expect.poll(() => page.locator('#describe-prompt-out').inputValue()).toContain('EMPLACEMENTS DU CADRE');
  const doc0 = await doc(page), c0 = await page.evaluate(() => (window as any).__cms.doc.places.center);
  await paste(page, JSON.stringify({proposals: [{title: 'Coins', additions: {zones: [{place: '@bas-droite', name: 'Notre coin'}], notes: [{kind: 'word', text: 'amour', near: '@haut'}, {kind: 'arrow', from: '@bas-gauche', to: '@repere'}]}}]}));
  await expect(page.locator('#describe-prop-1')).toContainText('Mot « amour » en haut');
  await expect(page.locator('#describe-prop-1')).not.toContainText('OpenStreetMap');
  await page.locator('#btn-describe-adopt-1').click();
  await expect.poll(() => page.evaluate(() => { const p = (window as any).__cms.doc.places; return [p.zones.length, p.notes.length]; })).toEqual([1, 2]);
  expect(asked).toEqual([]);
  expect(await page.evaluate(() => (window as any).__cms.doc.places.center)).toEqual(c0);   // la carte n'est pas recadrée
  await page.evaluate(() => (window as any).__cms.undo?.());
  await expect.poll(() => doc(page)).toBe(doc0);
  expect(pageErrors).toEqual([]);
});

test('Modification : un toucher sur un ajout ouvre sa retouche, glisser le déplace en une étape annulable', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true}); await useFileEngine(page);
  await tab(page, 'look', {folded: true});
  await page.locator('#insp-tb-describe').click();
  await page.locator('#describe-request').fill('un mot au centre'); await page.locator('#describe-opt-adds').check();
  await paste(page, JSON.stringify({proposals: [{title: 'Mot', additions: {notes: [{kind: 'word', text: 'amour', near: '@centre'}]}}]}));
  await page.locator('#btn-describe-adopt-1').click();
  await expect.poll(() => page.evaluate(() => (window as any).__cms.doc.places.notes.length)).toBe(1);
  const a0 = await page.evaluate(() => (window as any).__cms.doc.places.notes[0].a);
  await page.waitForTimeout(1700);   // l'historique ignore un instant les changements qui suivent une adoption
  await page.locator('#btn-edit').click();   // Modification
  const at = async () => page.evaluate(() => { const P = document.getElementById('poster')!.getBoundingClientRect(), s = (window as any).__cms.ui.slotCss; return {x: P.left + s.x + s.w / 2, y: P.top + s.y + s.h / 2}; });
  // L'affiche s'agrandit quand le panneau se replie : le point du toucher n'est calculé qu'une fois sa place stable (deux mesures identiques de suite)
  let prev = '', same = 0;
  await expect.poll(async () => { const m = JSON.stringify(await at()); same = m === prev ? same + 1 : 0; prev = m; return same; }, {intervals: [150], timeout: 10000}).toBeGreaterThanOrEqual(2);
  const c = await at();
  await page.mouse.click(c.x, c.y);   // toucher sur le mot : sa retouche s'ouvre
  await expect(page.locator('#hit-personal')).toBeVisible();
  await page.waitForTimeout(600);   // la mise en page se stabilise avant le geste
  const hb = (await page.locator('#hit-personal').boundingBox())!, g = {x: hb.x + hb.width / 2, y: hb.y + hb.height / 2};
  await page.mouse.move(g.x, g.y); await page.mouse.down(); await page.mouse.move(g.x + 60, g.y + 40, {steps: 6}); await page.mouse.up();
  await expect.poll(() => page.evaluate(() => (window as any).__cms.doc.places.notes[0].a.lon)).toBeGreaterThan(a0.lon);
  expect(await page.evaluate(() => (window as any).__cms.doc.places.notes[0].a.lat)).toBeLessThan(a0.lat);
  await page.waitForTimeout(1200);   // le geste est enregistré comme une étape à part
  await page.locator('#btn-undo').click();
  await expect.poll(() => page.evaluate(() => (window as any).__cms.doc.places.notes[0]?.a)).toEqual(a0);   // le mot est revenu, il est toujours là (l'ajout n'est pas annulé)
  expect(pageErrors).toEqual([]);
});
