// Parcours 6 : itinéraire : prompt pour une IA, GPX collé tel que répondu (texte autour, bloc de code), contrôle de vraisemblance, fichier .gpx.
import {expect, fold, openApp, tab, test, useFileEngine} from './support.js';

const trk = (pts: [number, number][]) => `<gpx version="1.1" xmlns="http://www.topografix.com/GPX/1/1"><wpt lat="${pts[0][0]}" lon="${pts[0][1]}"><name>Départ</name></wpt><trk><trkseg>${pts.map(([a, o]) => `<trkpt lat="${a}" lon="${o}"/>`).join('')}</trkseg></trk></gpx>`;
const near: [number, number][] = Array.from({length: 40}, (_, i) => [47.5861 + i * 0.0002, 1.3359 + i * 0.0002]);
const REPLY = `Voici le tracé demandé :\n\n\`\`\`xml\n<?xml version="1.0" encoding="UTF-8"?>\n${trk(near)}\n\`\`\`\n\nBonne balade !`;

test('itinéraire : prompt, GPX collé, contrôles, fichier', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true});
  await useFileEngine(page);
  const st = <T,>(expr: string) => page.evaluate(`(()=>{const st=__cms.doc; return ${expr}})()`) as Promise<T>;
  await tab(page, 'place'); await fold(page, 'fold-route');
  await page.locator('#route-ai').evaluate(d => { (d as HTMLDetailsElement).open = true; });

  // Prompt : suit la ville, le type de parcours et la langue
  await expect(page.locator('#route-prompt-out')).toHaveValue(/affiche souvenir de BLOIS/);
  await page.locator('#rp-kind button[data-v=bike]').click();
  await expect(page.locator('#route-prompt-out')).toHaveValue(/trajet à vélo/);
  await page.locator('#rp-lang button[data-v=en]').click();
  await expect(page.locator('#route-prompt-out')).toHaveValue(/keepsake poster of BLOIS/);

  // Un texte sans GPX : message clair, l'affiche ne change pas
  await page.getByRole('textbox', {name: /^GPX à coller/}).fill('Désolé, je ne peux pas générer de fichier GPX.');
  await page.getByRole('button', {name: 'Importer le GPX collé'}).click();
  await expect(page.locator('#toast')).toContainText('aucun bloc GPX');
  expect(await st('st.places.route')).toBeNull();

  // La réponse complète d'une IA, collée telle quelle : importée, tracé affiché
  await page.getByRole('textbox', {name: /^GPX à coller/}).fill(REPLY);
  await page.getByRole('button', {name: 'Importer le GPX collé'}).click();
  await expect.poll(() => st('st.places.route && st.places.route.pts.length')).toBe(40);
  expect(await st('st.places.route.show')).toBe(true);
  expect(await st('st.places.route.wpts.map(w => w.name)')).toEqual(['Départ']);
  await expect(page.locator('#route-box')).toBeVisible();
  await expect(page.locator('#route-warn')).toBeHidden();

  // Réglages du tracé : épaisseur et pointillés
  await page.locator('#route-dash').check();
  await expect.poll(() => st('st.style.routeStyle.dash')).toBe(true);

  // Contrôle de vraisemblance : tracé à 50 km du lieu → avertissement
  await page.getByRole('textbox', {name: /^GPX à coller/}).fill(trk([[47.5861, 1.3359], [47.9, 1.9]]));
  await page.getByRole('button', {name: 'Importer le GPX collé'}).click();
  await expect(page.locator('#route-warn')).toBeVisible();
  await expect(page.locator('#route-warn')).toContainText(/loin|ligne droite/);

  // Fichier .gpx importé par le sélecteur de fichier
  await page.locator('#gpx-in').setInputFiles({name: 'balade.gpx', mimeType: 'application/gpx+xml', buffer: Buffer.from(trk(near))});
  await expect.poll(() => st('st.places.route && st.places.route.pts.length')).toBe(40);

  // Supprimer le tracé
  await page.locator('#btn-del-route').click();
  await expect.poll(() => st('st.places.route')).toBeNull();

  // Lieux multiples : ajouter, nommer, retirer ; le bouton reste actif sous six lieux (parcours 23)
  await tab(page, 'place'); await fold(page, 'fold-places');
  const dropPin = () => page.evaluate(() => (window as any).__cms.placeAt(47.59, 1.34));   // l'ajout passe en pose du repère (panneau réduit) : on pose le lieu
  await page.getByRole('button', {name: '+ Ajouter un lieu'}).click(); await dropPin();
  await expect.poll(() => st('st.places.markers2.length')).toBe(1);
  await page.getByLabel('Nom du lieu 2').fill('Mariage');
  await expect.poll(() => st('st.places.markers2[0].label')).toBe('Mariage');
  await page.getByRole('button', {name: '+ Ajouter un lieu'}).click(); await dropPin();
  await expect(page.getByRole('button', {name: '+ Ajouter un lieu'})).toBeEnabled();
  await page.getByRole('button', {name: 'Retirer le lieu 3'}).click();
  await expect.poll(() => st('st.places.markers2.length')).toBe(1);
  expect(pageErrors).toEqual([]);
});
