// Parcours 9 : annuler / rétablir, y compris après un rechargement (historique conservé, #16).
import {expect, openApp, tab, test, useFileEngine} from './support.js';

test('annuler et rétablir survivent à un rechargement', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true});
  await useFileEngine(page);
  const st = <T,>(expr: string) => page.evaluate(`(()=>{const st=__cms.doc; return ${expr}})()`) as Promise<T>;

  // Au départ : rien à annuler ni à rétablir
  await expect(page.locator('#bUndo')).toBeDisabled(); await expect(page.locator('#bRedo')).toBeDisabled();

  // Trois réglages successifs, chacun une étape d'historique
  await tab(page, 'style');
  await page.locator('#ambiances [data-v=nuit]').click();
  await expect.poll(() => st('st.style.theme')).toBe('neon');
  await page.waitForTimeout(1700);   // l'ambiance fige son étape, puis un temps de calme (1,5 s) absorbe les recentrages de la carte
  await tab(page, 'textes'); await page.locator('input[data-k="texts.title"]').fill('Tours'); await page.waitForTimeout(500);
  await page.locator('input[data-k="texts.subtitle"]').fill('Indre-et-Loire'); await page.waitForTimeout(500);
  await expect(page.locator('#bUndo')).toBeEnabled();

  // Annuler deux fois : le sous-titre, puis le titre, reviennent
  await page.locator('#bUndo').click();
  await expect.poll(() => st('st.texts.subtitle')).toBe('Val de Loire • France');
  await page.locator('#bUndo').click();
  await expect.poll(() => st('st.texts.title')).toBe('Blois');
  expect(await st('st.style.theme')).toBe('neon');                // l'ambiance, elle, est conservée
  await expect(page.locator('#bRedo')).toBeEnabled();

  // Rechargement : l'affiche, l'historique et le bouton Rétablir sont repris
  await page.waitForTimeout(600);   // enregistrement différé
  await page.reload(); await page.waitForFunction(() => (window as any).__cms?.doc);
  await expect(page.locator('#bUndo')).toBeEnabled(); await expect(page.locator('#bRedo')).toBeEnabled();
  expect(await st('[st.texts.title, st.style.theme]')).toEqual(['Blois', 'neon']);

  // Rétablir puis annuler encore, après rechargement
  await page.locator('#bRedo').click();
  await expect.poll(() => st('st.texts.title')).toBe('Tours');
  await page.locator('#bUndo').click();
  await expect.poll(() => st('st.texts.title')).toBe('Blois');
  // Annuler jusqu'au bout : retour à l'ambiance de départ
  for (let i = 0; i < 5 && await page.locator('#bUndo').isEnabled(); i++) { await page.locator('#bUndo').click(); await page.waitForTimeout(200); }
  expect(await st('st.style.theme')).toBe('souvenir');
  expect(pageErrors).toEqual([]);
});

// Migration unique des données d'avant le #118 (clés « cms3.* » du navigateur) : reprise de l'affiche, de Mes affiches et des
// préférences ; puis effacement (2.0.0) des clés cms3.* et de la base cms3, la copie brute restant dans le magasin « legacy ».
const LEGACY: Record<string, string> = {
  'cms3.affiche': JSON.stringify({texts: {title: 'Migrée'}, layout: 'classic', theme: 'nuit'}),
  'cms3.saves': JSON.stringify([{id: 'abc123def', name: 'Ancienne', savedAt: '2026-11-01T10:00:00Z', state: {texts: {title: 'Gardée'}}, thumb: ''}]),
  'cms3.consent': '1', 'cms3.welcomed': '1', 'cms3.uiScale': '1.25',
};
test('migration unique des données cms3.* : affiche, Mes affiches, préférences ; anciennes données effacées, copie brute gardée', async ({page, pageErrors}) => {
  await page.goto('/index.html?test');
  await page.evaluate(items => { for (const [k, v] of Object.entries(items)) localStorage.setItem(k, v); }, LEGACY);
  await page.evaluate(() => new Promise<void>(r => { const q = indexedDB.open('cms3', 1); q.onupgradeneeded = () => q.result.createObjectStore('images');
    q.onsuccess = () => { const d = q.result, t = d.transaction('images', 'readwrite'); t.objectStore('images').put({w: 1}, 'ancienne-image'); t.oncomplete = () => { d.close(); r(); }; }; }));
  await page.reload(); await page.waitForFunction(() => (window as any).__cms?.doc?.texts?.title === 'Migrée', null, {timeout: 20000});
  const ev = <T,>(expr: string) => page.evaluate(`(()=>{ return ${expr}; })()`) as Promise<T>;
  expect(await ev('__cms.doc.style.theme')).toBe('night');
  expect(await ev('__cms.loadSaves().map(s => s.name)')).toEqual(['Ancienne']);
  expect(await ev("[localStorage.getItem('cms:uiScale'), localStorage.getItem('cms:consent')]")).toEqual(['1.25', '1']);
  await page.waitForFunction(() => !Object.keys(localStorage).some(k => k.startsWith('cms3.')), null, {timeout: 10000});   // effacées
  expect(await ev("localStorage.getItem('cms:legacy')")).toBeNull();
  await page.waitForFunction(async () => !(await indexedDB.databases()).some(d => d.name === 'cms3'), null, {timeout: 10000});   // base cms3 effacée
  const image = await page.evaluate(() => new Promise<unknown>(r => { const q = indexedDB.open('city-map-studio'); q.onsuccess = () => { const d = q.result;
    const g = d.transaction('images').objectStore('images').get('ancienne-image'); g.onsuccess = () => { d.close(); r(g.result); }; }; }));
  expect(image).toEqual({w: 1});   // image recopiée avant l'effacement
  const legacy = await page.evaluate(() => new Promise<any[]>(r => { const q = indexedDB.open('city-map-studio'); q.onsuccess = () => { const d = q.result;
    const g = d.transaction('legacy').objectStore('legacy').getAll(); g.onsuccess = () => { d.close(); r(g.result); }; }; }));
  expect(JSON.parse(legacy.find(x => x.items)!.items['cms3.affiche']).texts.title).toBe('Migrée');   // copie brute
  await page.waitForTimeout(800);
  await page.reload(); await page.waitForFunction(() => (window as any).__cms?.doc?.texts?.title === 'Migrée');   // relue depuis IndexedDB
  expect(pageErrors).toEqual([]);
});
