// Parcours 8 : Mes affiches (enregistrer, ouvrir, mettre à jour, corbeille, fichier d'affiche) et lien partagé.
import {readFileSync} from 'node:fs';
import {expect, fold, more, openApp, tab, test, useFileEngine} from './support.js';

test('Mes affiches : enregistrer, ouvrir, corbeille, tout exporter ; lien partagé', async ({page, context, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true});
  await useFileEngine(page);
  const st = <T,>(expr: string) => page.evaluate(`(()=>{const st=__cms.doc; return ${expr}})()`) as Promise<T>;
  await tab(page, 'object'); await more(page, 'object');

  // Liste vide : message, sauvegarde complète désactivée ; nom proposé : titre et noms
  await expect(page.locator('#saves-empty')).toBeVisible();
  await expect(page.getByRole('button', {name: /^Tout exporter/})).toBeDisabled();
  await expect(page.getByRole('textbox', {name: /^Nom de l.affiche à enregistrer/})).toHaveValue('Blois · Alice & Mathias');

  // Enregistrer une affiche (elle devient une affiche nommée, toujours ouverte), puis une copie sous un autre nom : la copie devient
  // l'affiche en cours. Chaque affiche a son enregistrement : modifier la copie ne touche pas la première. Un nom déjà pris (casse ignorée) : mise à jour.
  await page.getByRole('textbox', {name: /^Nom de l.affiche à enregistrer/}).fill('Carte ancienne'); await page.getByRole('button', {name: 'Enregistrer', exact: true}).click();
  await expect(page.getByRole('list', {name: 'Affiches enregistrées'}).getByRole('listitem')).toHaveCount(1);
  expect(await page.evaluate(() => (document.querySelector('#saves-list img') as HTMLImageElement).src.startsWith('data:image/jpeg'))).toBe(true);
  await page.getByRole('button', {name: 'Enregistrer sous…'}).click();
  await page.getByRole('textbox', {name: /^Nom de l.affiche à enregistrer/}).fill('Nuit à Lyon'); await page.getByRole('textbox', {name: /^Nom de l.affiche à enregistrer/}).press('Enter');
  await expect(page.getByRole('list', {name: 'Affiches enregistrées'}).getByRole('listitem')).toHaveCount(2);
  await page.waitForTimeout(2600);   // l'état chargé est le point de départ de l'historique : calme de 2,5 s après le démarrage
  await tab(page, 'story'); await page.locator('input[data-k="texts.title"]').fill('Lyon');
  expect(await st('st.texts.title')).toBe('Lyon');
  await page.waitForTimeout(700);   // enregistrement différé de l'affiche en cours (« Nuit à Lyon »)
  await tab(page, 'object'); await more(page, 'object');
  await expect(page.locator('#open-state')).toContainText('modifications non enregistrées');
  await page.getByRole('button', {name: 'Enregistrer', exact: true}).click();   // met à jour l'affiche ouverte, sans ressaisir son nom
  await expect(page.locator('#open-state')).toContainText('à jour');
  await expect(page.getByRole('list', {name: 'Affiches enregistrées'}).getByRole('listitem')).toHaveCount(2);

  // Ouvrir la première : elle devient l'affiche en cours, avec son titre d'origine (Blois)
  await page.getByRole('button', {name: 'Ouvrir « Carte ancienne »'}).click();
  await expect.poll(() => st('st.texts.title')).toBe('Blois');
  await expect(page.getByRole('list', {name: 'Affiches enregistrées'})).toBeVisible();
  // Historique propre à chaque affiche : rien à annuler sur « Carte ancienne » ; sur « Nuit à Lyon », Annuler ramène le titre à Blois
  await expect(page.getByRole('toolbar', {name: 'Actions'}).getByRole('button', {name: 'Annuler'})).toBeDisabled();
  await page.getByRole('button', {name: 'Ouvrir « Nuit à Lyon »'}).click();
  await expect.poll(() => st('st.texts.title')).toBe('Lyon');
  await expect(page.getByRole('toolbar', {name: 'Actions'}).getByRole('button', {name: 'Annuler'})).toBeEnabled();
  await page.getByRole('toolbar', {name: 'Actions'}).getByRole('button', {name: 'Annuler'}).click();
  await expect.poll(() => st('st.texts.title')).toBe('Blois');
  await page.getByRole('button', {name: 'Ouvrir « Carte ancienne »'}).click();
  await expect.poll(() => st('st.texts.title')).toBe('Blois');

  // Sauvegarde complète : un fichier JSON qui contient les deux affiches
  const [backup] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', {name: /^Tout exporter/}).click()]);
  const json = JSON.parse(readFileSync((await backup.path())!, 'utf8'));
  expect(JSON.stringify(json)).toContain('Carte ancienne'); expect(JSON.stringify(json)).toContain('Nuit à Lyon'); expect(json.version).toBe(4); expect(json.saves.every((x: {id: string; updatedAt: string}) => x.id && x.updatedAt)).toBe(true);

  // Persistance : les affiches survivent à un rechargement
  await page.waitForTimeout(500);
  await page.reload(); await page.waitForFunction(() => (window as any).__cms?.doc);
  await tab(page, 'object'); await more(page, 'object');
  await expect(page.getByRole('list', {name: 'Affiches enregistrées'}).getByRole('listitem')).toHaveCount(2);

  // Supprimer : l'affiche passe par la corbeille (30 jours), d'où on la remet ; la vider est définitif
  const item = page.locator('#saves-list li', {hasText: 'Carte ancienne'});
  await item.getByRole('button', {name: /^Autres actions/}).click(); await item.getByRole('button', {name: 'Mettre à la corbeille'}).click();
  await expect(page.getByRole('list', {name: 'Affiches enregistrées'}).getByRole('listitem')).toHaveCount(1);
  await expect(page.locator('#trash > summary')).toContainText('1 affiche');
  await page.locator('#trash > summary').click();
  await page.getByRole('button', {name: 'Remettre « Carte ancienne » dans Mes affiches'}).click();
  await expect(page.getByRole('list', {name: 'Affiches enregistrées'}).getByRole('listitem')).toHaveCount(2);
  await expect(page.locator('#trash')).toHaveCount(0);

  // Lien partagé : l'affiche est encodée dans l'adresse ; une autre session l'ouvre telle quelle, sans proposition d'ambiance
  await tab(page, 'story'); await page.locator('input[data-k="texts.title"]').fill('Chambord');
  const url = await page.evaluate(async () => (await (window as any).__cms.encodeShare()).url as string);
  expect(url).toContain('#');
  const other = await context.newPage();
  await other.addInitScript(() => { try { localStorage.setItem('cms:consent', '1'); } catch { /* indisponible */ } });
  await other.route('**/*', r => new URL(r.request().url()).hostname === '127.0.0.1' ? r.continue() : r.abort());
  await other.goto(url); await other.reload();
  await other.waitForFunction(() => (window as any).__cms?.doc?.texts?.title === 'Chambord', null, {timeout: 20000});
  await expect(other.locator('#wel-strip')).toBeHidden();
  expect(pageErrors).toEqual([]);
});

test('L\'objet : tout l\'essentiel est visible sans « Plus de réglages »', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true});
  await useFileEngine(page);
  await tab(page, 'object');
  for (const name of ['A4', 'A3', '50 × 70 cm', '10 × 15 cm', 'Portrait', 'Paysage', 'Image PNG', 'Document PDF', 'Voir l\'affiche au mur', 'Enregistrer'])
    await expect(page.getByRole('button', {name, exact: true}), name).toBeVisible();
  // fichier d'affiche : dans Mes affiches ; zone de sécurité : sous « Plus de réglages »
  await expect(page.getByRole('button', {name: 'Exporter l\'affiche ouverte'})).toBeVisible();
  await expect(page.locator('#cfg-in')).toBeAttached();
  await expect(page.getByLabel(/Afficher la zone de sécurité/)).toBeHidden();
  await more(page, 'object');
  await expect(page.getByLabel(/Afficher la zone de sécurité/)).toBeVisible();
  await expect(page.getByRole('button', {name: /^Exporter l.affiche HD\s+·/})).toBeVisible();
  await expect(page.locator('#changes-list')).toBeAttached();   // relecture
  expect(pageErrors).toEqual([]);
});

test('relecture : réglage modifié listé, réinitialisé par partie ; « Tout réinitialiser » demande confirmation', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true});
  await useFileEngine(page);
  await tab(page, 'look'); await more(page, 'look');
  await page.getByLabel('Eau hachurée').check();
  await tab(page, 'object');
  const item = page.locator('#changes-list li', {hasText: 'Effets de tracé'});
  await expect(item).toContainText('Eau hachurée');
  await item.getByRole('button', {name: 'Réinitialiser : Effets de tracé'}).click();
  await expect(item).toHaveCount(0);
  expect(await page.evaluate(() => (window as any).__cms.doc.style.effects.hatch)).toBe(false);
  await expect(page.locator('#changes-empty')).toBeVisible();
  await page.getByRole('button', {name: /^(Tout réinitialiser|Confirmer)/}).click();
  await expect(page.getByRole('button', {name: /^(Tout réinitialiser|Confirmer)/})).toHaveText('Confirmer ?');
  await page.getByRole('button', {name: /^(Tout réinitialiser|Confirmer)/}).click();
  await expect(page.locator('#fold-review')).toHaveJSProperty('open', false);   // la réinitialisation replie les groupes, dont celui-ci
  await page.locator('#fold-review > summary').click();
  await expect(page.getByRole('button', {name: /^(Tout réinitialiser|Confirmer)/})).toHaveText('Tout réinitialiser');
  expect(pageErrors).toEqual([]);
});

test('« Tout réinitialiser » replie l\'ensemble des groupes du panneau, repli mémorisé', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true});
  await useFileEngine(page);
  // Groupes dépliés dans plusieurs étapes : Inspirez-moi et Ambiances (dépliés par défaut), Plus de réglages, Villes et cadrage, Rendu
  await tab(page, 'look'); await more(page, 'look');
  await tab(page, 'place'); await fold(page, 'fold-places');
  await tab(page, 'object');
  const open = () => page.evaluate(() => [...document.querySelectorAll<HTMLDetailsElement>('#panel details')].filter(d => d.open).map(d => d.id || d.dataset.more));
  expect((await open()).length).toBeGreaterThan(3);
  const btn = page.getByRole('button', {name: /^(Tout réinitialiser|Confirmer)/});
  await btn.click(); await btn.click();
  await expect.poll(open).toEqual([]);   // plus aucun groupe déplié, dans toutes les étapes
  // Mémorisé : après rechargement, ils restent repliés, y compris ceux qui sont dépliés par défaut
  await expect.poll(() => page.evaluate(() => [localStorage.getItem('cms:fold:fold-inspire'), localStorage.getItem('cms:fold:fold-ambiances'), localStorage.getItem('cms:fold:fold-cities')])).toEqual(['0', '0', '0']);
  await page.reload(); await page.waitForFunction(() => !!(window as any).__cms?.doc && document.getElementById('poster'), null, {timeout: 20000});
  await page.getByRole('tab', {name: 'L’allure'}).click();
  await expect(page.locator('#fold-inspire')).toHaveJSProperty('open', false);
  await expect(page.locator('#fold-ambiances')).toHaveJSProperty('open', false);
  expect(pageErrors).toEqual([]);
});

test('Mes affiches : remplacer une autre affiche demande confirmation', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true});
  await tab(page, 'object');
  const save = async (n: string, copy = false) => { await page.getByRole('textbox', {name: /^Nom de l.affiche à enregistrer/}).fill(n); await page.getByRole('button', {name: copy ? 'Créer la copie' : 'Enregistrer', exact: true}).click(); };
  await save('Un');
  await page.getByRole('button', {name: 'Enregistrer sous…'}).click(); await save('Deux', true);   // « Deux » est une copie, désormais en cours
  await expect(page.getByRole('list', {name: 'Affiches enregistrées'}).getByRole('listitem')).toHaveCount(2);
  await page.getByRole('button', {name: 'Enregistrer sous…'}).click();
  await save('un', true);   // le nom d'une AUTRE affiche : rien n'est remplacé sans accord
  await expect(page.locator('#replace-ask')).toBeVisible();
  await expect(page.getByRole('list', {name: 'Affiches enregistrées'}).getByRole('listitem')).toHaveCount(2);
  await page.getByRole('alertdialog').getByRole('button', {name: 'Annuler'}).click(); await expect(page.locator('#replace-ask')).toHaveCount(0);
  await expect(page.getByRole('list', {name: 'Affiches enregistrées'}).getByRole('listitem')).toHaveCount(2);
  await save('un', true); await page.getByRole('button', {name: 'Remplacer', exact: true}).click();
  await expect(page.locator('#replace-ask')).toHaveCount(0);
  await expect(page.getByRole('list', {name: 'Affiches enregistrées'}).getByRole('listitem')).toHaveCount(2);   // « Deux » a pris la place de « Un » : toujours deux affiches, et le nom saisi est repris
  expect(pageErrors).toEqual([]);
});

test('Mes affiches : enregistrer sous un autre nom fige la première affiche, la restaurer la retrouve telle qu\'enregistrée', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true});
  await useFileEngine(page);
  const title = () => page.evaluate(() => (window as any).__cms.doc.texts.title);
  const name = page.getByRole('textbox', {name: /^Nom de l.affiche à enregistrer/});
  await tab(page, 'object'); await more(page, 'object');
  await name.fill('Première'); await page.getByRole('button', {name: 'Enregistrer', exact: true}).click();
  await expect(page.getByRole('list', {name: 'Affiches enregistrées'}).getByRole('listitem')).toHaveCount(1);
  await page.waitForTimeout(2600);
  await tab(page, 'story'); await page.locator('input[data-k="texts.title"]').fill('Seconde'); await page.waitForTimeout(700);
  await tab(page, 'object'); await more(page, 'object');
  await page.getByRole('button', {name: 'Enregistrer sous…'}).click();
  await name.fill('Deuxième'); await page.getByRole('button', {name: 'Créer la copie'}).click();
  await expect(page.getByRole('list', {name: 'Affiches enregistrées'}).getByRole('listitem')).toHaveCount(2);
  await page.getByRole('button', {name: 'Ouvrir « Première »'}).click();
  await expect.poll(title).toBe('Blois');
  await page.getByRole('button', {name: 'Ouvrir « Deuxième »'}).click();
  await expect.poll(title).toBe('Seconde');
  expect(pageErrors).toEqual([]);
});
