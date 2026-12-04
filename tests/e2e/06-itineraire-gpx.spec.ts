// Parcours 6 : itinéraire : prompt pour une IA, GPX collé tel que répondu (texte autour, bloc de code), contrôle de vraisemblance, fichier .gpx.
import {expect, fold, intentOf, openApp, tab, test, useFileEngine} from './support.js';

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

// #167 : tracé manuel — choix « Tracé » de « Que déplacer ? » : poser, déplacer, retirer, lisser, terminer, annuler ; un GPX n'est remplacé qu'après confirmation.
test('tracé manuel : poser, déplacer, retirer, lisser, terminer, annuler', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true});
  await useFileEngine(page);
  const route = () => page.evaluate(() => (window as any).__cms.doc.places.route) as Promise<{pts: number[][]; mode: string; smooth: boolean} | null>;
  const bar = page.getByRole('toolbar', {name: 'Actions'});
  // « Dessiner le tracé à la main » (Le lieu › Itinéraire) ouvre la Modification sur le tracé : le sélecteur « Que déplacer ? » n'existe plus (#182)
  await tab(page, 'place'); await fold(page, 'fold-route'); await page.locator('#btn-route-draw').click();
  await expect.poll(() => intentOf(page)).toBe('draw');
  const hit = page.locator('#hit-draw'); await expect(hit).toBeVisible();
  await expect(page.locator('#draw-bar')).toBeVisible();
  await page.waitForTimeout(1700);   // l'historique fige son étape avant les gestes
  const b = (await hit.boundingBox())!, at = (fx: number, fy: number) => [b.x + b.width * fx, b.y + b.height * fy] as const;
  const tap = async (fx: number, fy: number) => { const [x, y] = at(fx, fy); await page.mouse.click(x, y); };

  // Un point : brouillon (pas encore d'itinéraire) ; deux points : itinéraire dessiné
  await tap(0.25, 0.6); await expect(page.locator('.dhandle')).toHaveCount(1); expect(await route()).toBeNull();
  await tap(0.5, 0.35); await expect.poll(async () => (await route())?.pts.length).toBe(2);
  await tap(0.75, 0.6); await expect.poll(async () => (await route())?.pts.length).toBe(3);
  expect(await route()).toMatchObject({mode: 'drawn', smooth: false});
  await expect(page.locator('.dhandle')).toHaveCount(3);
  const pts0 = (await route())!.pts;
  expect(pts0.every(p => Math.abs(p[0]) <= 90 && Math.abs(p[1]) <= 180), 'latitude et longitude, jamais des pixels').toBe(true);

  // Glisser le deuxième point
  const h1 = (await page.locator('.dhandle').nth(1).boundingBox())!;
  await page.mouse.move(h1.x + h1.width / 2, h1.y + h1.height / 2); await page.mouse.down();
  await page.mouse.move(h1.x + h1.width / 2 + 40, h1.y + h1.height / 2 + 60, {steps: 6}); await page.mouse.up();
  await expect.poll(async () => (await route())!.pts[1][0]).not.toBe(pts0[1][0]);
  expect((await route())!.pts, 'les autres points ne bougent pas').toHaveLength(3);
  expect((await route())!.pts[0]).toEqual(pts0[0]);

  // Un doigt hors d'un point ne cadre pas la carte (les repères ne bougent pas avec le tracé)
  const c0 = await page.evaluate(() => JSON.stringify((window as any).__cms.doc.places.center));
  const [mx, my] = at(0.1, 0.9); await page.mouse.move(mx, my); await page.mouse.down(); await page.mouse.move(mx + 60, my - 40, {steps: 5}); await page.mouse.up();
  expect(await page.evaluate(() => JSON.stringify((window as any).__cms.doc.places.center))).toBe(c0);
  expect((await route())!.pts, 'le glisser hors d’un point n’ajoute rien').toHaveLength(3);

  // Apparence : couleur, épaisseur, pointillés (comme dans le panneau Lieu)
  const rs = () => page.evaluate(() => (window as any).__cms.doc.style.routeStyle) as Promise<{color: string; width: number; dash: boolean}>;
  await page.locator('#draw-color').click(); await expect.poll(async () => (await rs()).color).toBe('road-major');
  await page.locator('#draw-thicker').click(); await expect.poll(async () => (await rs()).width).toBe(1.25);
  await page.locator('#draw-dash').click(); await expect.poll(async () => (await rs()).dash).toBe(true);

  // Lissé, puis Droit
  await page.locator('#draw-smooth').click(); await expect.poll(async () => (await route())!.smooth).toBe(true);
  await expect(page.locator('#draw-smooth')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#draw-straight').click(); await expect.poll(async () => (await route())!.smooth).toBe(false);

  // Appui long : retire le point
  const h2 = (await page.locator('.dhandle').nth(2).boundingBox())!;
  await page.mouse.move(h2.x + h2.width / 2, h2.y + h2.height / 2); await page.mouse.down(); await page.waitForTimeout(800); await page.mouse.up();
  await expect.poll(async () => (await route())?.pts.length).toBe(2);
  expect(await page.evaluate(() => (window as any).__cms.doc.places.route.pts[0])).toEqual(pts0[0]);

  // Terminer : retour au choix Carte, le tracé reste
  await page.locator('#draw-done').click();
  expect(await intentOf(page)).toBe('map');
  await expect(hit).toBeHidden(); await expect(page.locator('#draw-bar')).toBeHidden();
  expect((await route())!.pts).toHaveLength(2);

  // Annuler : le point retiré revient (les poignées suivent)
  await page.waitForTimeout(1700);
  await bar.getByRole('button', {name: 'Annuler'}).click();
  await expect.poll(async () => (await route())?.pts.length).toBe(3);
  expect(pageErrors).toEqual([]);
});

test('tracé manuel : un itinéraire importé n\'est remplacé qu\'après confirmation', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true});
  await useFileEngine(page);
  const route = () => page.evaluate(() => (window as any).__cms.doc.places.route) as Promise<{pts: number[][]; mode: string} | null>;
  await page.evaluate(({near}) => { (window as any).__cms.applyConfig({...(window as any).__cms.doc, places: {...(window as any).__cms.doc.places, route: {name: 'GR', pts: near, show: true}}}); }, {near});
  expect((await route())!.mode).toBe('gpx');
  await tab(page, 'place'); await fold(page, 'fold-route'); await page.locator('#btn-route-draw').click();
  await expect(page.locator('#draw-confirm')).toBeVisible();
  // « Garder » : on sort, l'itinéraire importé est intact
  await page.locator('#draw-keep').click();
  expect((await route())!.pts).toHaveLength(near.length); expect((await route())!.mode).toBe('gpx');
  // « Remplacer » : l'itinéraire disparaît, le dessin commence
  await page.getByRole('toolbar', {name: 'Actions'}).getByRole('button', {name: /^Terminer/}).click();
  await tab(page, 'place'); await page.locator('#btn-route-draw').click();
  await page.locator('#draw-replace').click();
  await expect.poll(route).toBeNull();
  await expect(page.locator('#draw-confirm')).toBeHidden();
  const b = (await page.locator('#hit-draw').boundingBox())!;
  await page.mouse.click(b.x + b.width * 0.3, b.y + b.height * 0.5); await page.mouse.click(b.x + b.width * 0.7, b.y + b.height * 0.5);
  await expect.poll(async () => (await route())?.mode).toBe('drawn');
  expect(pageErrors).toEqual([]);
});
