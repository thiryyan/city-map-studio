// Parcours 20 (#150) : réglages dépendants (§ 6.1 du dossier technique). Chaque règle des composants d'étape (`DepNote`, sections masquées) est
// rejouée AVEC sa condition (la note paraît, son bouton la résout) et SANS (aucune note) : un réglage sans effet n'est jamais muet.
import type {Page} from '@playwright/test';
import {expect, fold, more, openApp, tab, test, useFileEngine} from './support.js';

const note = (page: Page, text: string | RegExp) => page.locator('.depnote').filter({hasText: text});
const toggle = (page: Page, k: string) => page.locator(`input[data-k="${k}"]`);
const set = async (page: Page, k: string, on: boolean) => { await toggle(page, k).setChecked(on); await expect(toggle(page, k)).toBeChecked({checked: on}); };
const ready = async (page: Page) => { await openApp(page, {consent: true, welcomed: true}); await useFileEngine(page); };
const look = async (page: Page) => { await tab(page, 'look'); await more(page, 'look'); };
/** Pose les calques et effets de départ (tout visible, aucun effet) */
const base = async (page: Page) => {
  await look(page);
  for (const k of ['parks', 'buildings']) await set(page, `style.layers.${k}`, true);
  for (const k of ['outline', 'dots', 'parkHatch', 'glow']) await set(page, `style.effects.${k}`, false);
};

test.describe('L\'allure : effets empêchés par un calque ou un autre effet', () => {
  test('parcs hachurés : note si les parcs sont masqués, bouton « Afficher les parcs »', async ({page, pageErrors}) => {
    await ready(page); await base(page);
    await set(page, 'style.effects.parkHatch', true);
    await expect(note(page, /Parcs et espaces verts/)).toHaveCount(0);                      // sans la condition : rien
    await set(page, 'style.layers.parks', false);
    await expect(note(page, /Sans effet : le calque « Parcs et espaces verts » est masqué/)).toHaveCount(1);
    await note(page, /Parcs/).getByRole('button', {name: 'Afficher les parcs'}).click();
    await expect(toggle(page, 'style.layers.parks')).toBeChecked(); await expect(note(page, /Parcs/)).toHaveCount(0);
    await set(page, 'style.layers.parks', false); await set(page, 'style.effects.parkHatch', false);   // effet coupé : plus de note
    await expect(note(page, /Parcs/)).toHaveCount(0);
    expect(pageErrors).toEqual([]);
  });
  test('bâtiments en contour : note si les bâtiments sont masqués', async ({page}) => {
    await ready(page); await base(page);
    await set(page, 'style.effects.outline', true);
    await expect(note(page, /Bâtiments/)).toHaveCount(0);
    await set(page, 'style.layers.buildings', false);
    await expect(note(page, /Sans effet : le calque « Bâtiments » est masqué/)).toHaveCount(1);
    await note(page, /Bâtiments/).getByRole('button', {name: 'Afficher les bâtiments'}).click();
    await expect(toggle(page, 'style.layers.buildings')).toBeChecked(); await expect(note(page, /Bâtiments/)).toHaveCount(0);
  });
  test('bâtiments pointillés : note si le contour l\'emporte, ou si les bâtiments sont masqués', async ({page}) => {
    await ready(page); await base(page);
    await set(page, 'style.effects.dots', true);
    await expect(note(page, /Bâtiments|contour/)).toHaveCount(0);                            // bâtiments visibles, pas de contour : aucun obstacle
    await set(page, 'style.effects.outline', true);
    await expect(note(page, /Sans effet avec « Bâtiments en contour », qui l'emporte/)).toHaveCount(1);
    await note(page, /l'emporte/).getByRole('button', {name: 'Retirer le contour'}).click();
    await expect(toggle(page, 'style.effects.outline')).not.toBeChecked(); await expect(note(page, /l'emporte/)).toHaveCount(0);
    await set(page, 'style.layers.buildings', false);
    await expect(note(page, /Sans effet : le calque « Bâtiments » est masqué/)).toHaveCount(1);
    await note(page, /Bâtiments/).getByRole('button', {name: 'Afficher les bâtiments'}).click();
    await expect(note(page, /Bâtiments|l'emporte/)).toHaveCount(0);
  });
  test('lueur : note sur fond clair seulement ; « Voir les thèmes sombres » filtre les thèmes sombres', async ({page}) => {
    await ready(page); await base(page);
    const theme = async (cat: string, id: string) => {
      const box = page.locator('#theme-box'); if (!(await box.evaluate(d => (d as HTMLDetailsElement).open))) await box.locator('> summary').click();
      await page.locator('#theme-cats .chip', {hasText: cat}).click(); await page.locator(`#themes .theme[data-v=${id}]`).click();
      await expect.poll(() => page.evaluate(() => (window as any).__cms.doc.style.theme)).toBe(id);
    };
    const GLOW = /Peu visible sur ce fond clair/;
    await set(page, 'style.effects.glow', false);
    await theme('Sombres', 'night'); await set(page, 'style.effects.glow', true);
    await expect(note(page, GLOW), 'fond sombre : aucune note').toHaveCount(0);
    await set(page, 'style.effects.glow', false);
    await theme('Tous', 'souvenir'); await expect(note(page, GLOW), 'effet coupé : aucune note').toHaveCount(0);
    await set(page, 'style.effects.glow', true);
    await expect(note(page, GLOW), 'fond clair, lueur activée').toHaveCount(1);
    await note(page, GLOW).getByRole('button', {name: 'Voir les thèmes sombres'}).click();
    await expect(page.locator('#theme-cats .chip[data-v=sombre]')).toHaveAttribute('aria-pressed', 'true');
  });
  test('rayon autour du repère : section masquée sans halo ni quartier', async ({page}) => {
    await ready(page); await look(page);
    await set(page, 'style.effects.halo', false); await set(page, 'style.effects.quarter', false);
    await expect(page.locator('#slider-focus')).toHaveCount(0);
    await set(page, 'style.effects.halo', true); await expect(page.locator('#slider-focus')).toBeVisible();
    await set(page, 'style.effects.halo', false); await set(page, 'style.effects.quarter', true); await expect(page.locator('#slider-focus')).toBeVisible();
    await set(page, 'style.effects.quarter', false); await expect(page.locator('#slider-focus')).toHaveCount(0);
  });
});

test.describe('L\'histoire : réglages empêchés par le gabarit ou par une ligne masquée', () => {
  const layout = async (page: Page, id: string) => { await page.evaluate(i => (window as any).__cms.setLayout(i), id); };
  const story = async (page: Page) => { await tab(page, 'story'); await more(page, 'story'); };

  test('sous-titre : note avec les gabarits qui ne l\'affichent pas (Souvenir), pas avec les autres', async ({page}) => {
    await ready(page); await story(page);
    await set(page, 'style.typography.show.subtitle', true);
    await layout(page, 'classic'); await expect(note(page, /n'affiche pas le sous-titre/)).toHaveCount(0);
    await layout(page, 'souvenir'); await expect(note(page, /Le gabarit « Souvenir » n'affiche pas le sous-titre/)).toHaveCount(1);
    await note(page, /sous-titre/).getByRole('button', {name: /Passer au gabarit/}).click();
    await expect(note(page, /n'affiche pas le sous-titre/)).toHaveCount(0);
    expect(await page.evaluate(() => (window as any).__cms.doc.style.layout)).not.toBe('souvenir');
    await layout(page, 'souvenir'); await set(page, 'style.typography.show.subtitle', false);   // sous-titre masqué : rien à signaler
    await expect(note(page, /n'affiche pas le sous-titre/)).toHaveCount(0);
  });
  test('gabarit « Lettres » : la typographie du titre est sans effet', async ({page}) => {
    await ready(page); await story(page);
    await set(page, 'style.typography.show.title', true);
    await layout(page, 'classic'); await expect(note(page, /Sans effet avec le gabarit « Lettres »/)).toHaveCount(0);
    await layout(page, 'typo'); await expect(note(page, /Sans effet avec le gabarit « Lettres »/)).toHaveCount(1);
    await note(page, /Lettres/).getByRole('button', {name: 'Passer au gabarit Cadre'}).click();
    await expect(note(page, /Lettres/)).toHaveCount(0);
    await layout(page, 'typo'); await set(page, 'style.typography.show.title', false);          // titre masqué : la note de ligne masquée remplace celle-ci
    await expect(note(page, /Sans effet avec le gabarit « Lettres »/)).toHaveCount(0);
  });
  test('ordre des lignes : sans effet avec un gabarit à ordre fixe, bouton « Ordre du gabarit »', async ({page}) => {
    await ready(page); await story(page);
    await layout(page, 'classic');
    await page.locator('#line-order-list button[data-d="1"]').first().click();                  // ordre personnalisé
    await expect(page.locator('#btn-order-reset')).toBeVisible();
    await expect(note(page, /chaque ligne y a sa place/)).toHaveCount(0);                      // gabarit à ordre libre : aucune note
    await layout(page, 'travel'); await expect(note(page, /Sans effet avec le gabarit « Voyage » : chaque ligne y a sa place/)).toHaveCount(1);
    await note(page, /chaque ligne/).getByRole('button', {name: 'Passer au gabarit Cadre'}).click();
    await expect(note(page, /chaque ligne/)).toHaveCount(0);
    await layout(page, 'travel'); await page.locator('#btn-order-reset').click();                // ordre du gabarit rétabli : plus de note
    await expect(note(page, /chaque ligne/)).toHaveCount(0);
  });
  test('ligne masquée : note si sa taille a été changée, bouton « L\'afficher » / « Les afficher »', async ({page}) => {
    await ready(page); await story(page); await layout(page, 'classic');
    const LINES: [string, RegExp, string][] = [
      ['title', /le titre est masqué/, "L'afficher"], ['subtitle', /le sous-titre est masqué/, "L'afficher"], ['dedication', /la dédicace est masquée/, "L'afficher"],
      ['names', /les noms sont masqués/, 'Les afficher'], ['date', /la date est masquée/, "L'afficher"], ['coords', /les coordonnées sont masquées/, 'Les afficher']];
    for (const [k, text, label] of LINES) {
      await set(page, `style.typography.show.${k}`, true);
      await set(page, `style.typography.show.${k}`, false);
      await expect(note(page, text), `${k} masqué à 100 % : rien à signaler`).toHaveCount(0);
      await page.locator(`input[data-k="style.typography.textScale.${k}"]`).evaluate((el: HTMLInputElement) => { el.value = '120'; el.dispatchEvent(new Event('input', {bubbles: true})); });
      await expect(note(page, text), `${k} masqué, taille changée`).toHaveCount(1);
      await note(page, text).getByRole('button', {name: label}).click();
      await expect(toggle(page, `style.typography.show.${k}`)).toBeChecked(); await expect(note(page, text)).toHaveCount(0);
      await page.locator(`input[data-k="style.typography.textScale.${k}"]`).evaluate((el: HTMLInputElement) => { el.value = '100'; el.dispatchEvent(new Event('input', {bubbles: true})); });
    }
  });
});

test.describe('Le lieu et le type d\'affiche : sections masquées', () => {
  test('itinéraire et « Deux lieux » : la note paraît seulement avec le gabarit Deux lieux, bouton de retour', async ({page}) => {
    await ready(page);
    const trk = (pts: [number, number][]) => `<gpx version="1.1" xmlns="http://www.topografix.com/GPX/1/1"><trk><trkseg>${pts.map(([a, o]) => `<trkpt lat="${a}" lon="${o}"/>`).join('')}</trkseg></trk></gpx>`;
    const pts: [number, number][] = Array.from({length: 40}, (_, i) => [47.5861 + i * 0.0002, 1.3359 + i * 0.0002]);
    await tab(page, 'place'); await fold(page, 'fold-route');
    await page.locator('#route-ai').evaluate(d => { (d as HTMLDetailsElement).open = true; });
    await page.getByRole('textbox', {name: /^GPX à coller/}).fill(trk(pts));
    await page.getByRole('button', {name: 'Importer le GPX collé'}).click();
    await expect(page.locator('#route-box')).toBeVisible();
    await expect(note(page, /Deux lieux/)).toHaveCount(0);
    await page.evaluate(() => (window as any).__cms.setLayout('diptych'));
    await expect(note(page, /Le gabarit « Deux lieux » n'affiche pas l'itinéraire/)).toHaveCount(1);
    await page.locator('#route-show').uncheck();                                               // itinéraire masqué : la note disparaît avec lui
    await expect(note(page, /Deux lieux/)).toHaveCount(0);
    await page.locator('#route-show').check();
    await note(page, /Deux lieux/).getByRole('button', {name: /Passer au gabarit/}).click();
    await expect(note(page, /Deux lieux/)).toHaveCount(0);
    await page.locator('#btn-del-route').click(); await expect(page.locator('#route-box')).toBeHidden();   // sans itinéraire : section masquée
  });
  test('contour de la forme : visible seulement avec un gabarit à forme (Médaillon, Cœur, Arche)', async ({page}) => {
    await ready(page); await look(page);
    for (const [id, shown] of [['classic', false], ['heart', true], ['medallion', true], ['arch', true], ['travel', false]] as const) {
      await page.evaluate(i => (window as any).__cms.setLayout(i), id);
      if (shown) await expect(page.locator('#ring-tog').locator('..')).toBeVisible(); else await expect(page.locator('#ring-tog').locator('..')).toBeHidden();
    }
  });
  test('repère : la section « Lieu de rencontre » n\'existe pas sans carte (Illustration), reparaît avec la carte', async ({page}) => {
    await ready(page);
    const type = async (n: string) => { await page.getByRole('tab', {name: 'L’histoire'}).click(); await page.getByRole('group', {name: "Type d'affiche"}).getByRole('button', {name: n, exact: true}).click(); };
    await tab(page, 'place'); await expect(page.locator('#marker-section')).toBeVisible();
    await type('Illustration'); await tab(page, 'place'); await expect(page.locator('#marker-section')).toBeHidden();
    await type('Carte + illus.'); await tab(page, 'place'); await expect(page.locator('#marker-section')).toBeVisible();
    await type('Carte'); await tab(page, 'look'); await expect(page.locator('#illustration-section')).toBeHidden();
  });
});
