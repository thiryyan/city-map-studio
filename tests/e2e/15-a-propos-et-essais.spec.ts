// « À propos et dépannage » (#135) : version et appareil en tête, deux groupes repliés, procédure guidée avec raccourcis, parcours à cocher,
// scénario d'essais (affiches de démonstration, 3 passages, rapport Markdown, historique local) sans toucher à l'affiche de l'utilisateur.
import type {Locator} from '@playwright/test';
import {mkdirSync, writeFileSync} from 'node:fs';
import {about, expect, openApp, test, useFileEngine} from './support.js';

/** Déplie le groupe s'il est replié (l'état déplié est gardé sur l'appareil) */
const unfold = async (dlg: Locator, id: string) => { const d = dlg.locator('#' + id); if (!(await d.evaluate((e: HTMLDetailsElement) => e.open))) await d.locator('> summary').click(); };

test('la fenêtre : version, appareil et écran en tête, deux groupes repliés', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true});
  await about(page);
  const dlg = page.getByRole('dialog', {name: 'À propos et dépannage'});
  // En tête : version (numéro et empreinte), appareil, écran ; la version précède les groupes
  await expect(dlg.locator('#app-version')).toContainText(/Version : \d+\.\d+\.\d+/);
  await expect(dlg.locator('#about-device')).toContainText('Appareil :'); await expect(dlg.locator('#about-screen')).toContainText('Écran :');
  const order = await dlg.evaluate(d => [...d.querySelectorAll('#app-version, #fold-about-diag, #fold-about-perf')].map(e => e.id));
  expect(order).toEqual(['app-version', 'fold-about-diag', 'fold-about-perf']);
  // Deux groupes, repliés par défaut ; le bouton « Mettre à jour » n'apparaît que si une version est disponible
  for (const id of ['fold-about-diag', 'fold-about-perf']) await expect(dlg.locator('#' + id)).not.toHaveAttribute('open', '');
  await expect(dlg.locator('#about-update')).toHaveCount(0);
  // Le diagnostic reste ici ; moteur, accord et taille du texte sont dans « Préférences » (#182)
  await expect(dlg.locator('#btn-diag')).toBeHidden();
  await dlg.locator('#fold-about-diag > summary').click();
  await expect(dlg.locator('#btn-diag')).toBeVisible(); await expect(dlg.locator('#lnk-prefs')).toBeVisible();
  await expect(dlg.locator('#engine-seg, #btn-ui-larger')).toHaveCount(0);
  await dlg.locator('#lnk-prefs').click();
  await expect(page.locator('#prefs')).toBeVisible(); await expect(page.locator('#about')).toBeHidden();
  await expect(page.locator('#prefs #engine-seg')).toBeHidden();   // groupe replié (#207)
  await page.locator('#fold-prefs-engine > summary').click();
  await expect(page.locator('#prefs #engine-seg')).toBeVisible(); await expect(page.locator('#prefs #consent-info')).toBeVisible();
  await page.locator('#btn-ui-larger').click(); await expect(page.locator('#ui-scale-text')).not.toHaveText('100 %');
  await page.locator('#prefs-close').click(); await expect(page.locator('#prefs')).toBeHidden();
  expect(pageErrors).toEqual([]);
});

test('procédure guidée : une carte par test, raccourci « Aller à… » qui ferme la fenêtre et ouvre la section ; liste de contrôle à cocher gardée sur l\'appareil', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true});
  await useFileEngine(page);
  await about(page);
  const dlg = page.getByRole('dialog', {name: 'À propos et dépannage'});
  await dlg.locator('#fold-about-perf > summary').click();
  // Deux parties distinctes : essais automatiques (un bouton) et essais à la main (ouverture, geste, vidéo prête) ; les autres cartes servent à recouper
  await expect(dlg.locator('#perf-h-auto')).toBeVisible(); await expect(dlg.locator('#btn-perf-run')).toBeVisible();
  await expect(dlg.locator('#perf-manual .perf-card')).toHaveCount(3); await expect(dlg.locator('#perf-recoup .perf-card')).toHaveCount(8);
  await dlg.locator('#perf-recoup > summary').click(); await dlg.locator('#perf-card-variantes > summary').click();
  await expect(dlg.locator('#perf-card-variantes')).toContainText('≤ 2,5 s'); await expect(dlg.locator('#perf-card-variantes')).toContainText('à relever');
  await dlg.locator('#perf-card-variantes [data-go]').click();
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await expect(page.getByRole('tab', {name: 'L’allure'})).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#fold-inspire')).toHaveJSProperty('open', true);
  await expect(page.locator('#insp-tb-variants')).toHaveAttribute('aria-selected', 'true');
  // Parcours complet : cases cochées gardées après rechargement
  await about(page); await unfold(dlg, 'fold-about-perf');
  await dlg.locator('#perf-course > summary').click();
  const first = dlg.locator('#perf-course input[type=checkbox]').first();
  await first.check(); await expect(dlg.locator('#perf-course > summary')).toContainText('1 / 8');
  await page.reload(); await page.waitForFunction(() => !!(window as any).__cms?.doc);
  await about(page); await unfold(dlg, 'fold-about-perf');
  await dlg.locator('#perf-course > summary').click();
  await expect(dlg.locator('#perf-course input[type=checkbox]').first()).toBeChecked();
  await dlg.locator('#perf-course-reset').click(); await expect(dlg.locator('#perf-course input:checked')).toHaveCount(0);
  expect(pageErrors).toEqual([]);
});

test('« Lancer les essais » : confirmation, 3 passages sur affiches de démonstration, rapport, historique ; l\'affiche de l\'utilisateur n\'est pas touchée', async ({page, pageErrors}) => {
  test.setTimeout(240000);
  await openApp(page, {consent: true, welcomed: true});
  await useFileEngine(page);
  await page.waitForTimeout(1500);
  const snap = () => page.evaluate(() => JSON.stringify((window as any).__cms.doc));
  const before = await snap();
  await about(page);
  const dlg = page.getByRole('dialog', {name: 'À propos et dépannage'});
  await dlg.locator('#fold-about-perf > summary').click();
  // Aucun essai sans bouton ; la confirmation annonce la durée et peut être annulée
  await expect(dlg.locator('#perf-report')).toHaveCount(0);
  await dlg.locator('#btn-perf-run').click();
  await expect(dlg.locator('#perf-confirm')).toContainText('environ une minute'); await expect(dlg.locator('#perf-confirm')).toContainText('votre affiche');
  await dlg.locator('#btn-perf-nogo').click(); await expect(dlg.locator('#btn-perf-run')).toBeVisible();
  // Lancement : progression, bouton Annuler, puis rapport
  await dlg.locator('#btn-perf-run').click(); await dlg.locator('#btn-perf-go').click();
  await expect(dlg.locator('#perf-running')).toBeVisible(); await expect(dlg.locator('#btn-perf-cancel')).toBeVisible();
  await expect(dlg.locator('#perf-report')).toBeVisible({timeout: 200000});
  const rows = dlg.locator('#perf-report-rows > div');
  await expect(rows).toHaveCount(10);
  const text = await dlg.locator('#perf-report-rows').innerText();
  for (const l of ['Variantes, grille de 9 vignettes', 'Variantes, première vignette', 'Série de 6 vignettes', 'Export A4', 'Export 10 × 15', 'Réglage visible', 'Geste sur la carte', 'Code QR visible après la saisie', 'Onde prête après le choix du fichier', 'Décrire en mots, proposition adoptée']) expect(text).toContain(l);
  expect(text).toMatch(/médiane .* · pire .* \(3 passages\)/);
  expect(text, 'code QR et Décrire en mots rejoués, sans délai dépassé').not.toMatch(/interrompu|non joué|illisible|délai dépassé/);
  // L'affiche en cours est celle d'avant, à l'octet près, et rien n'a été enregistré à sa place
  expect(await snap()).toBe(before);
  expect(await page.evaluate(() => (window as any).__cms.ui.comparing)).toBe(false);
  // Historique local : un rapport gardé, copiable, effaçable ; clé de stockage cms:
  await expect(dlg.locator('#perf-history')).toContainText('1 gardé');
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('cms:perf:reports') || '[]'));
  expect(stored).toHaveLength(1); expect(stored[0].text).toContain('| Mesure | Résultat | Budget | |'); expect(stored[0].text).toContain('- Appareil :');
  // Tendance de performance (#150) : le rapport de CI est publié en artefact (perf-report/) ; scripts/perf-trend.mjs le compare à tests/perf/baseline.json
  // (informatif : alerte au-delà de +30 %, jamais bloquant). Les temps sont ceux de la machine de CI, pas ceux de l'Appareil S2x.
  mkdirSync('perf-report', {recursive: true});
  writeFileSync('perf-report/essais-ci.json', JSON.stringify({version: stored[0].version, at: stored[0].at, rows: stored[0].rows.map((r: {k: string; label: string; median: number | null; worst: number | null}) => ({k: r.k, label: r.label, median: r.median, worst: r.worst}))}, null, 2) + '\n');
  writeFileSync('perf-report/essais-ci.md', stored[0].text + '\n');
  // Les budgets officiels figurent aussi dans la liste des mesures
  await expect(dlg.locator('#perf-out')).toContainText('Variantes, grille de 9 vignettes');
  await dlg.locator('#btn-perf-clear').click(); await expect(dlg.locator('#perf-history')).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('cms:perf:reports'))).toBeNull();
  expect(pageErrors).toEqual([]);
});

test('annuler en cours de route : rapport partiel, affiche intacte', async ({page, pageErrors}) => {
  test.setTimeout(120000);
  await openApp(page, {consent: true, welcomed: true});
  await useFileEngine(page);
  await page.waitForTimeout(1000);
  const before = await page.evaluate(() => JSON.stringify((window as any).__cms.doc));
  await about(page);
  const dlg = page.getByRole('dialog', {name: 'À propos et dépannage'});
  await dlg.locator('#fold-about-perf > summary').click();
  await dlg.locator('#btn-perf-run').click(); await dlg.locator('#btn-perf-go').click();
  await expect(dlg.locator('#btn-perf-cancel')).toBeVisible();
  await dlg.locator('#btn-perf-cancel').click();
  await expect(dlg.locator('#perf-report')).toContainText('partiel', {timeout: 60000});
  expect(await page.evaluate(() => JSON.stringify((window as any).__cms.doc))).toBe(before);
  expect(pageErrors).toEqual([]);
});
