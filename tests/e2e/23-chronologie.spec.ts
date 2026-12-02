// Parcours 23 (#152) : Chronologie. Jusqu'à six lieux datés, numérotés et reliés (droit ou en arc, plein ou pointillé) ; ordre modifiable ;
// « Cadrer tous les lieux » en une étape annulable ; l'histoire « Notre parcours » active numérotation et liaison.
import {expect, more, openApp, tab, test, useFileEngine} from './support.js';

const st = <T,>(page: import('@playwright/test').Page, expr: string) => page.evaluate(`(()=>{const st=__cms.doc; return ${expr}})()`) as Promise<T>;

test('Chronologie : six lieux au plus, dates, ordre, trait, cadrage annulable', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true});
  await useFileEngine(page);
  await tab(page, 'place'); await more(page, 'place');
  const add = page.getByRole('button', {name: '+ Ajouter un lieu'});
  const drop = (i: number) => page.evaluate(n => (window as any).__cms.placeAt(47.5861 + n * 0.004, 1.3359 + n * 0.003), i);
  await expect(page.locator('#btn-fit-places')).toBeDisabled();   // un seul lieu : rien à cadrer
  for (let i = 1; i <= 5; i++) { await expect(add).toBeEnabled(); await add.click(); await drop(i); await expect.poll(() => st(page, 'st.places.markers2.length')).toBe(i); }
  await expect(add).toBeDisabled(); await expect(page.locator('#places-max')).toBeVisible();   // six lieux : le principal et cinq de plus

  // Noms et dates courtes (texte libre)
  await page.getByLabel('Nom du lieu 1').fill('Rencontre'); await page.getByLabel('Date du lieu 1').fill('2009');
  await page.getByLabel('Nom du lieu 2').fill('Mariage'); await page.getByLabel('Date du lieu 2').fill('Juin 2014');
  await expect.poll(() => st(page, '[st.places.markerLabel, st.places.markerDate, st.places.markers2[0].label, st.places.markers2[0].date]')).toEqual(['Rencontre', '2009', 'Mariage', 'Juin 2014']);

  // Ordre : le lieu 2 monte en tête ; nom, date et position le suivent ; le premier lieu ne peut pas monter, le dernier ne peut pas descendre
  await expect(page.getByRole('button', {name: 'Monter le lieu 1'})).toBeDisabled(); await expect(page.getByRole('button', {name: 'Descendre le lieu 6'})).toBeDisabled();
  const lat1 = await st<number>(page, 'st.places.markers2[0].lat');
  await page.getByRole('button', {name: 'Monter le lieu 2'}).click();
  await expect.poll(() => st(page, '[st.places.markerLabel, st.places.markerDate, st.places.markers2[0].label, st.places.markers2[0].date, st.places.marker.lat]')).toEqual(['Mariage', 'Juin 2014', 'Rencontre', '2009', lat1]);

  // Numérotation et liaison : le style du trait n'apparaît qu'avec la liaison
  await expect(page.locator('#link-style')).toHaveCount(0);
  await page.locator('[data-k="places.numbered"]').check(); await page.locator('[data-k="places.linkMarkers"]').check();
  await expect(page.locator('#link-style')).toBeVisible();
  await expect.poll(() => st(page, 'st.places.linkStyle')).toEqual({shape: 'line', dash: true, color: 'marker', width: 1});
  await page.locator('#linkShape [data-v="arc"]').click(); await page.locator('#linkDash [data-v="0"]').click(); await page.locator('#linkColor [data-v="frame"]').click();
  await expect.poll(() => st(page, 'st.places.linkStyle')).toMatchObject({shape: 'arc', dash: false, color: 'frame'});

  // Cadrer tous les lieux : une étape d'historique, annulable
  const before = await st<[number, number, number]>(page, '[st.places.center.lat, st.places.center.lon, st.places.zoom]');
  await page.locator('#btn-fit-places').click();
  await expect.poll(() => st(page, '[st.places.center.lat, st.places.center.lon, st.places.zoom]')).not.toEqual(before);
  await page.getByRole('button', {name: /Annuler/}).first().click();
  await expect.poll(() => st(page, '[st.places.center.lat, st.places.center.lon, st.places.zoom]')).toEqual(before);
  expect(pageErrors).toEqual([]);
});

test('Histoire « Notre parcours » : lieux numérotés et reliés, en une étape annulable', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true});
  await useFileEngine(page);
  await tab(page, 'story');
  await expect(page.locator('#stories [data-v="parcours"]')).toContainText('Notre parcours');
  await page.locator('#stories [data-v="parcours"]').click();
  await expect.poll(() => st(page, '[st.places.numbered, st.places.linkMarkers]')).toEqual([true, true]);
  await expect(page.locator('.toast, #toast').first()).toContainText('ajoutez vos lieux');
  await page.getByRole('button', {name: /Annuler/}).first().click();
  await expect.poll(() => st(page, '[st.places.numbered, st.places.linkMarkers]')).toEqual([false, false]);
  expect(pageErrors).toEqual([]);
});
