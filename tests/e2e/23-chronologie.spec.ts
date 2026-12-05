// Parcours 23 (#152) : Chronologie. Jusqu'à six lieux datés, numérotés et reliés (droit ou en arc, plein ou pointillé) ; ordre modifiable ;
// « Cadrer tous les lieux » en une étape annulable ; l'histoire « Notre parcours » active numérotation et liaison.
import {state, expect, fold, intentOf, openApp, settled, setIntent, stable, tab, test, useFileEngine} from './support.js';

const st = <T,>(page: import('@playwright/test').Page, expr: string) => page.evaluate(`(()=>{const st=__cms.doc; return ${expr}})()`) as Promise<T>;

test('Chronologie : six lieux au plus, dates, ordre, trait, cadrage annulable', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true});
  await useFileEngine(page);
  await tab(page, 'place'); await fold(page, 'fold-places');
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
  await settled(page);   // l'étape précédente est figée : le cadrage en crée une de plus, annulable
  const before = await st<[number, number, number]>(page, '[st.places.center.lat, st.places.center.lon, st.places.zoom]');
  await page.locator('#btn-fit-places').click();
  await expect.poll(() => st(page, '[st.places.center.lat, st.places.center.lon, st.places.zoom]')).not.toEqual(before);
  await expect(page.locator('#btn-undo')).toBeEnabled();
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

test('Modification : choisir le lieu à placer quand il y en a plusieurs', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true});
  await useFileEngine(page);
  const ui = () => page.evaluate(() => { const u = (window as any).__cms.ui; return [u.framing, u.placing, u.placeIdx]; });
  // Un seul lieu : « Repère » place le repère, sans sélecteur de lieu
  await page.getByRole('toolbar', {name: 'Actions'}).getByRole('button', {name: /^Modifier/}).click();
  await setIntent(page, 'mark');
  await expect(page.locator('#mark-bar')).toBeHidden();
  await page.getByRole('toolbar', {name: 'Actions'}).getByRole('button', {name: /^Terminer/}).click();

  // Trois lieux : le sélecteur apparaît avec « Repère » et pilote le lieu placé
  await page.evaluate(() => { const c = (window as any).__cms; for (let i = 1; i <= 2; i++) { c.addPlace(); c.placeAt(47.59 + i * 0.004, 1.34); } });
  await expect.poll(() => st(page, 'st.places.markers2.length')).toBe(2);
  await page.getByRole('toolbar', {name: 'Actions'}).getByRole('button', {name: /^Modifier/}).click();
  await expect(page.locator('#mark-bar')).toBeHidden();   // pas avant d'avoir choisi « Repère »
  await setIntent(page, 'mark');
  await expect(page.locator('#mark-seg button')).toHaveCount(3);
  await expect(page.locator('#mark-seg [data-i="0"]')).toHaveAttribute('aria-checked', 'true');
  await page.locator('#mark-seg [data-i="2"]').click();
  expect(await ui()).toEqual([true, true, 2]);
  await expect(page.locator('#mark-seg [data-i="2"]')).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('#place-hint')).toContainText('lieu 3');
  const before = await st<number[]>(page, '[st.places.marker.lat, st.places.markers2[0].lat, st.places.markers2[1].lat]');
  await page.evaluate(() => (window as any).__cms.placeAt(47.61, 1.36));
  const after = await st<number[]>(page, '[st.places.marker.lat, st.places.markers2[0].lat, st.places.markers2[1].lat]');
  expect(after[0]).toBe(before[0]); expect(after[1]).toBe(before[1]); expect(after[2]).toBeCloseTo(47.61, 5);   // seul le lieu 3 a bougé
  await page.getByRole('toolbar', {name: 'Actions'}).getByRole('button', {name: /^Terminer/}).click();
  expect(pageErrors).toEqual([]);
});

test('Gabarit « Frise » : numéros sur la carte, frise des lieux, jamais proposé seul', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true});
  await useFileEngine(page);
  await page.evaluate(() => { const c = (window as any).__cms; for (let i = 1; i <= 2; i++) { c.addPlace(); c.placeAt(47.59 + i * 0.004, 1.34); } c.setLayout('frieze'); });
  await tab(page, 'place'); await fold(page, 'fold-places');
  await expect(page.locator('#frieze-hint')).toContainText('numérote les lieux');
  await expect(page.locator('[data-k="places.numbered"]')).toHaveCount(0);   // la frise numérote toujours
  await expect(page.locator('[data-k="places.linkMarkers"]')).toBeVisible();
  // Le texte dessiné contient les trois étapes (date et nom) et pas la légende numérotée du cartouche
  await page.getByLabel('Nom du lieu 1').fill('Rencontre'); await page.getByLabel('Date du lieu 1').fill('2009');
  await page.getByLabel('Nom du lieu 2').fill('Mariage'); await page.getByLabel('Date du lieu 2').fill('2014');
  const drawn = await page.evaluate(async () => {
    const seen: string[] = [], f = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (t: string, ...a: [number, number]) { seen.push(String(t)); return f.call(this, t, ...a); };
    try { await (window as any).__cms.composePoster(310, 439); } finally { CanvasRenderingContext2D.prototype.fillText = f; }
    return seen;
  });
  const flat = drawn.join('');   // les textes espacés sont dessinés lettre à lettre
  for (const t of ['2009', 'Rencontre', '2014', 'Mariage', 'Lieu 3']) expect(flat, t).toContain(t);
  expect(drawn.some(t => t.includes('   ·   '))).toBe(false);   // pas de légende numérotée
  // Un seul lieu : aucune frise, un conseil
  await page.getByRole('button', {name: 'Retirer le lieu 3'}).click(); await page.getByRole('button', {name: 'Retirer le lieu 2'}).click();
  await expect(page.locator('#frieze-hint')).toContainText('ajoutez au moins un deuxième lieu');
  expect(pageErrors).toEqual([]);
});

test('Gabarit « Frise » : la frise se déplace en Modifier (choix « Frise »), reste dans l’affiche, Origine la remet', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true}); await useFileEngine(page);
  await page.evaluate(() => { const c = (window as any).__cms; for (let i = 1; i <= 2; i++) { c.addPlace(); c.placeAt(47.59 + i * 0.004, 1.34); } c.setLayout('frieze'); });
  const shift = () => page.evaluate(() => (window as any).__cms.doc.style.friezeShift) as Promise<{x: number; y: number}>;
  expect(await shift()).toEqual({x: 0, y: 0});
  await page.getByRole('toolbar', {name: 'Actions'}).getByRole('button', {name: /^Modifier/}).click();
  await setIntent(page, 'frieze'); expect(await intentOf(page)).toBe('frieze');
  const hit = page.locator('#hit-frieze'); await expect(hit).toBeVisible();
  const b = (await hit.boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2 - 60, {steps: 6}); await page.mouse.up();
  await expect.poll(async () => (await shift()).y).toBeLessThan(0);
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2 - 60); await page.mouse.down(); await page.mouse.move(b.x + b.width / 2 + 40, b.y + b.height / 2 - 60, {steps: 5}); await page.mouse.up();
  await expect.poll(async () => (await shift()).x, 'déplacement horizontal').toBeGreaterThan(0);
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.mouse.move(b.x + b.width / 2, b.y - 3000, {steps: 3}); await page.mouse.up();
  expect((await shift()).y, 'rangée dans l’affiche').toBeGreaterThan(-0.5);
  await hit.focus(); await page.keyboard.press('Home'); await expect.poll(shift).toEqual({x: 0, y: 0});
  // Largeur réglable : la frise se resserre, puis se déplace à gauche comme à droite
  await page.getByRole('toolbar', {name: 'Actions'}).getByRole('button', {name: /^Terminer/}).click();
  await tab(page, 'place');
  await page.locator('#frieze-w').fill('50'); await expect.poll(() => state(page, 'st.style.friezeScale')).toBe(0.5);
  expect(pageErrors).toEqual([]);
});

test('Modifier : un toucher sur la frise ouvre un menu (Régler, Déplacer, largeur, style) au lieu d’aller au panneau (#167)', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true}); await useFileEngine(page);
  await page.evaluate(() => { const c = (window as any).__cms; for (let i = 1; i <= 2; i++) { c.addPlace(); c.placeAt(47.59 + i * 0.004, 1.34); } c.setLayout('frieze'); });
  await page.getByRole('toolbar', {name: 'Actions'}).getByRole('button', {name: /^Modifier/}).click(); await stable(page);   // le panneau se réduit : l'affiche change de taille
  const at = await page.evaluate(() => { const e = (window as any).__cms.journal.find((x: any) => x.kind === 'legend'), cv = document.getElementById('cv-over') as HTMLCanvasElement, r = document.getElementById('poster')!.getBoundingClientRect();
    return {x: r.left + (e.bbox.x1 + e.bbox.x2) / 2 * r.width / cv.width, y: r.top + (e.bbox.y1 + e.bbox.y2) / 2 * r.height / cv.height}; });
  await page.mouse.click(at.x, at.y);
  const menu = page.locator('#ctx-menu'); await expect(menu).toBeVisible();
  expect(await intentOf(page)).not.toBeNull();   // toujours en Modifier : le panneau ne s'est pas ouvert
  const st = (e: string) => state(page, e);
  await page.locator('#ctx-narrower').click(); await expect.poll(() => st('st.style.friezeScale')).toBe(0.9);
  await page.locator('#ctx-style').click(); await expect.poll(() => st('st.style.friezeStyle')).toBe('dashed');
  await page.locator('#ctx-move').click(); await expect(menu).toBeHidden();
  expect(await intentOf(page)).toBe('frieze');
  expect(pageErrors).toEqual([]);
});
