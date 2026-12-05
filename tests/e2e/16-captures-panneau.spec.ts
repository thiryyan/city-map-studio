// Parcours 16 (#139, étape 1 de #132) : captures du panneau, filet de sécurité visuel avant que les lots 2 et 3 de l'Horizon 3 ajoutent de l'interface
// et avant la réorganisation de css/app.css. Quatre étapes, modes Carte et Illustration, sections repliées et dépliées, Modifier, fenêtre ;
// à 412 × 892 (téléphone) et en deux colonnes (1100 × 760). Comparaison à tolérance nulle, Chromium figé comme les 57 références.
// L'aperçu (carte, affiche) et les vignettes dessinées dans le panneau (canevas, galerie de Variantes, tirées au hasard et calculées en différé)
// sont masqués : ils sont couverts par les 57 références ; seuls la mise en page et les textes du panneau sont comparés. Le résumé de « Mesures de
// performance » l'est aussi : son contenu (« aucune mesure » ou « 1 ✓ ») dépend de l'événement « inactive » de la carte GPU, que le réseau coupé rend aléatoire.
// Les images de référence dépendent du Chromium et des polices de l'image Docker de la CI (le texte est en `system-ui`) : elles se produisent
// par `npm run test:captures:docker` ou par le lancement manuel de la CI (option « refs », artefact « captures-panneau »), jamais sur une autre
// machine, dans le dossier `16-captures-panneau.spec.ts-snapshots/` relu dans la pull request. Tant que ce dossier est absent, le parcours est
// ignoré (message explicite) ; dès qu'il est présent, tout écart d'un pixel fait échouer la CI.
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import type {Page} from '@playwright/test';
import {expect, openApp, settled, test, useFileEngine} from './support.js';

const BASE = fileURLToPath(new URL('./16-captures-panneau.spec.ts-snapshots', import.meta.url));
const UPDATING = process.env.CMS_CAPTURES === '1';   // production des références (script test:captures)
test.skip(!UPDATING && !existsSync(BASE), 'références des captures absentes : npm run test:captures:docker, ou lancement manuel « refs » de la CI (#139)');

const VIEWS: [string, {width: number; height: number}][] = [['mobile', {width: 412, height: 892}], ['deux-colonnes', {width: 1100, height: 760}]];
const STEPS: [string, string][] = [['story', 'L’histoire'], ['place', 'Le lieu'], ['look', 'L’allure'], ['object', 'L’objet']];

/** Capture du panneau et de la barre d'actions : l'aperçu et le numéro de version (#app-version, qui change à chaque version) sont masqués, les animations coupées, le curseur caché */
async function shot(page: Page, name: string) {
  name = `${page.viewportSize()!.width < 600 ? 'mobile' : 'deux-colonnes'}-${name}`;
  await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
  await page.evaluate(() => document.fonts.ready);
  await expect(page).toHaveScreenshot(name + '.png', {mask: [page.locator('#stage'), page.locator('#panel canvas'), page.locator('#variants-grid'), page.locator('#app-version'), page.locator('#fold-about-perf > summary')], maxDiffPixels: 0, animations: 'disabled', caret: 'hide'});
}
/** Ouvre l'application, moteur Fichier ; les changements des 2,5 premières secondes ne créent pas d'étape d'historique (l'état chargé est le point de
 *  départ) : on attend la fin de cette fenêtre de calme (observée, pas chronométrée) pour que l'état du bouton Annuler ne dépende pas de la vitesse de la machine */
async function start(page: Page) {
  await openApp(page, {consent: true, welcomed: true}); await useFileEngine(page);
  await settled(page);
}
const setFolds = (page: Page, step: string, open: boolean) =>
  page.evaluate(([n, o]) => document.querySelectorAll<HTMLDetailsElement>(`#tab-${n} details`).forEach(d => { d.open = o as boolean; }), [step, open]);
const kind = (page: Page, label: string) => page.getByRole('tab', {name: 'L’histoire'}).click().then(() => page.getByRole('group', {name: "Type d'affiche"}).getByRole('button', {name: label, exact: true}).click());

for (const [view, size] of VIEWS) {
  test.describe(view, () => {
    test.use({viewport: size, hasTouch: view === 'mobile', isMobile: view === 'mobile'});

    test('étapes, mode Carte : sections repliées puis dépliées', async ({page, pageErrors}) => {
      await start(page);
      for (const [id, name] of STEPS) {
        await page.getByRole('tab', {name}).click(); await setFolds(page, id, false);
        await shot(page, `carte-${id}-repliee`);
        await setFolds(page, id, true);
        await shot(page, `carte-${id}-depliee`);
      }
      expect(pageErrors).toEqual([]);
    });

    test('mode Illustration : composition, prompt et image', async ({page, pageErrors}) => {
      await start(page);
      await kind(page, 'Carte + illus.');
      await page.getByRole('tab', {name: 'L’allure'}).click(); await setFolds(page, 'look', false);
      await page.locator('#fold-look-illus').evaluate((d: HTMLDetailsElement) => { d.open = true; });   // groupe « Éléments de l'illustration » : replié par setFolds
      for (const [seg, label] of [['compo', 'Composition'], ['prompt', 'Prompt'], ['image', 'Image']] as const) {
        await page.locator('#illustration-step-seg').getByRole('button', {name: label, exact: true}).click();
        await expect(page.locator(`#illustration-${seg}`)).toBeVisible();
        await shot(page, `illustration-${seg}`);
      }
      await kind(page, 'Illustration');
      await page.getByRole('tab', {name: 'L’allure'}).click();
      await shot(page, 'illustration-seule-allure');
      expect(pageErrors).toEqual([]);
    });

    test('Modifier et fenêtre « À propos et dépannage »', async ({page, pageErrors}) => {
      await start(page);
      await page.getByRole('toolbar', {name: 'Actions'}).getByRole('button', {name: /^Modifier/}).click();
      await expect(page.locator('#app')).toHaveAttribute('data-intent', /.+/);
      await shot(page, 'modifier');
      await page.getByRole('toolbar', {name: 'Actions'}).getByRole('button', {name: /^Terminer/}).click();
      await page.getByRole('button', {name: 'À propos et dépannage'}).click();
      await expect(page.getByRole('dialog', {name: 'À propos et dépannage'})).toBeVisible();
      await shot(page, 'fenetre-a-propos');
      expect(pageErrors).toEqual([]);
    });
  });
}
