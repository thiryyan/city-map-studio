// Parcours 4 : textes et plaques : saisie des lignes, affichage, taille, date, puis plaque (cartouche) du titre en mode Illustration.
import {fold, more, expect, openApp, tab, test, useFileEngine} from './support.js';

test('textes : saisie, affichage, taille, date ; plaque du titre en mode Illustration', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true});
  await useFileEngine(page);
  const st = <T,>(expr: string) => page.evaluate(`(()=>{const st=__cms.doc; return ${expr}})()`) as Promise<T>;
  const label = () => page.locator('#cv-over').getAttribute('aria-label');

  // Saisie : chaque champ met l'état à jour, et l'affiche (son libellé accessible) reprend le texte
  await tab(page, 'story');
  await page.locator('input[data-k="texts.title"]').fill('Périgueux');
  await page.locator('input[data-k="texts.subtitle"]').fill('Dordogne');
  await page.locator('input[data-k="texts.dedication"]').fill('Pour toujours, ici et ailleurs');
  await page.locator('input[data-k="texts.names"]').fill('Léa & Tom');
  await page.locator('input[data-k="texts.date"]').fill('Le 1er juillet 2023');
  expect(await st('[st.texts.title, st.texts.subtitle, st.texts.names, st.texts.date]')).toEqual(['Périgueux', 'Dordogne', 'Léa & Tom', 'Le 1er juillet 2023']);
  await expect.poll(label).toContain('Périgueux');
  expect(await label()).toContain('Léa & Tom');

  // Afficher / masquer une ligne : le texte quitte l'affiche et revient
  await page.locator('input[data-k="style.typography.show.names"]').uncheck();
  expect(await st('st.style.typography.show.names')).toBe(false);
  await expect.poll(label).not.toContain('Léa & Tom');
  await page.locator('input[data-k="style.typography.show.names"]').check();
  await expect.poll(label).toContain('Léa & Tom');

  // Le texte est dessiné à la composition : le titre et les noms sortent bien sur l'affiche
  const drawn = await page.evaluate(async () => {
    const seen: string[] = [], f = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (t: string, ...a: [number, number]) { seen.push(String(t)); return f.call(this, t, ...a); };
    try { await (window as any).__cms.composePoster(310, 439); } finally { CanvasRenderingContext2D.prototype.fillText = f; }
    return seen.join('|');
  });
  const flat = drawn.replace(/\|/g, '');   // le titre du gabarit Cadre est dessiné lettre à lettre (espacement)
  expect(flat).toMatch(/p[ée]rigueux/i);
  expect(flat).toMatch(/l[ée]a & tom/i);

  // Taille de tous les textes (curseur) : borne et enregistrée
  await more(page, 'story');
  await page.locator('#slider-ts-all').fill('130');
  await expect.poll(() => st('st.style.typography.textScaleAll')).toBe(130);

  // Ordre des lignes : monter / descendre, puis retour à l'ordre du gabarit
  await page.getByRole('button', {name: 'Descendre : Titre'}).click();
  await expect.poll(() => st('st.style.typography.lineOrder')).not.toBeNull();
  await page.getByRole('button', {name: 'Ordre du gabarit'}).click();
  await expect.poll(() => st('st.style.typography.lineOrder')).toBeNull();
  // Ligne masquée dont la taille a changé : note « Sans effet » avec son bouton
  await page.locator('input[data-k="style.typography.textScale.names"]').fill('120');
  await page.locator('input[aria-label="Afficher les noms"]').uncheck();
  await expect(page.getByText('Sans effet : les noms sont masqués sur l\'affiche.')).toBeVisible();
  await page.getByRole('button', {name: 'Les afficher'}).click();
  await expect.poll(() => st('st.style.typography.show.names')).toBe(true);

  // Date : la saisie libre est conservée telle quelle
  expect(await st('st.texts.date')).toBe('Le 1er juillet 2023');

  // Mode Illustration : le titre prend une plaque (cartouche) ; ses réglages de fond et de trait deviennent accessibles
  await page.getByRole('tab', {name: 'L’histoire'}).click(); await page.getByRole('group', {name: "Type d'affiche"}).getByRole('button', {name: 'Illustration', exact: true}).click();
  await tab(page, 'look'); await more(page, 'look'); await fold(page, 'fold-title-pos');
  await page.locator('#t-deco-seg button', {hasText: /cartouche/i}).first().click();
  await expect.poll(() => st('st.style.typography.illusText.deco.title')).toBe('cartouche');
  await expect(page.locator('#btn-plate-opts')).toBeVisible();
  await page.locator('#btn-plate-opts').click();
  await page.locator('#plate-line-seg [data-v=double]').click();
  await expect.poll(() => st('st.style.typography.illusText.plate.line')).toBe('double');
  await page.locator('#slider-plate-alpha').fill('0.5');
  await expect.poll(() => st('st.style.typography.illusText.plate.alpha')).toBeCloseTo(0.5, 1);

  // Position du titre (grille), ombre, contour et couleur des lettres : composants de la mise en page
  await page.locator('#t-pos-seg [data-v=top-right]').click();
  await expect.poll(() => st('st.style.typography.illusText.pos')).toBe('top-right');
  await expect(page.locator('#t-pos-seg [data-v=top-right]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#sw-shadow [data-v="#2C2A29"]').click();
  await expect.poll(() => st('st.style.typography.illusText.shadow')).toBe('#2C2A29');
  await expect(page.locator('#slider-shadow-off')).toBeVisible();   // le décalage n'apparaît qu'avec une ombre
  await page.locator('#sw-shadow [data-v=""]').click();
  await expect(page.locator('#slider-shadow-off')).toBeHidden();
  await fold(page, 'fold-foot-pos');   // « Lettres » : en bas du groupe Lignes du bas
  await page.locator('#sw-text [data-v="#FFFFFF"]').click();
  await expect.poll(() => st('st.style.typography.illusText.color')).toBe('#FFFFFF');
  expect(pageErrors).toEqual([]);
});
