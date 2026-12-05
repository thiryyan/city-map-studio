// Parcours 49 (#187, lot 10) : tirage de la carte dans « Effets » : aucun par défaut ; chaque tirage change l'aperçu et affiche sa note ;
// relecture ; annulation ; « Aucun » rend l'aperçu d'origine.
import {expect, fold, more, openApp, settled, state, tab, test, useFileEngine} from './support.js';

test('tirages : cyanotype, néon, linogravure, taille-douce ; relecture, annulation', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true}); await useFileEngine(page);
  await tab(page, 'look'); await more(page, 'look'); await fold(page, 'fold-more-fx');
  await settled(page);
  const group = page.getByRole('group', {name: 'Tirage de la carte'}), poster = () => page.evaluate(() => (document.getElementById('vec-canvas') as HTMLCanvasElement).toDataURL());
  await expect(group.getByRole('button', {name: 'Aucun'})).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#print-hint')).toHaveCount(0);
  const origin = await poster(), seen: string[] = [origin];
  for (const [name, v, hint] of [['Cyanotype', 'cyanotype', 'bleu de Prusse'], ['Néon', 'neon', 'tubes lumineux'], ['Linogravure', 'lino', 'entailles'], ['Taille-douce', 'intaglio', 'tailles horizontales']] as const) {
    await group.getByRole('button', {name}).click();
    await expect.poll(() => state(page, 'st.style.print')).toBe(v);
    await expect(page.locator('#print-hint')).toContainText(hint);
    await expect.poll(async () => { const s = await poster(); return seen.every(b => b !== s); }).toBe(true);
    seen.push(await poster()); await settled(page);
  }
  await tab(page, 'object');
  await expect(page.locator('#changes-list li', {hasText: 'Effets de tracé'})).toContainText('tirage taille-douce');
  await tab(page, 'look');
  const undo = page.getByRole('toolbar', {name: 'Actions'}).getByRole('button', {name: 'Annuler'});
  await undo.click(); await expect.poll(() => state(page, 'st.style.print')).toBe('lino');
  await group.getByRole('button', {name: 'Aucun'}).click();
  await expect.poll(() => state(page, 'st.style.print')).toBe('none');
  await expect.poll(async () => (await poster()) === origin).toBe(true);
  expect(pageErrors).toEqual([]);
});
