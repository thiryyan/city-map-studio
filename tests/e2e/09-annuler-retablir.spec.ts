// Parcours 9 : annuler / rétablir, y compris après un rechargement (historique conservé, #16).
import {readFileSync} from 'node:fs';
import {expect, openApp, tab, test, useFileEngine} from './support.js';

test('annuler et rétablir survivent à un rechargement', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true});
  await useFileEngine(page);
  const st = <T,>(expr: string) => page.evaluate(`(()=>{const st=__cms.doc; return ${expr}})()`) as Promise<T>;

  // Au départ : rien à annuler ni à rétablir
  await expect(page.getByRole('toolbar', {name: 'Actions'}).getByRole('button', {name: 'Annuler'})).toBeDisabled(); await expect(page.getByRole('toolbar', {name: 'Actions'}).getByRole('button', {name: 'Rétablir'})).toBeDisabled();

  // Trois réglages successifs, chacun une étape d'historique
  await tab(page, 'look');
  await page.locator('#ambiances [data-v=nuit]').click();
  await expect.poll(() => st('st.style.theme')).toBe('neon');
  await page.waitForTimeout(1700);   // l'ambiance fige son étape, puis un temps de calme (1,5 s) absorbe les recentrages de la carte
  await tab(page, 'story'); await page.locator('input[data-k="texts.title"]').fill('Tours'); await page.waitForTimeout(500);
  await page.locator('input[data-k="texts.subtitle"]').fill('Indre-et-Loire'); await page.waitForTimeout(500);
  await expect(page.getByRole('toolbar', {name: 'Actions'}).getByRole('button', {name: 'Annuler'})).toBeEnabled();

  // Annuler deux fois : le sous-titre, puis le titre, reviennent
  await page.getByRole('toolbar', {name: 'Actions'}).getByRole('button', {name: 'Annuler'}).click();
  await expect.poll(() => st('st.texts.subtitle')).toBe('Val de Loire • France');
  await page.getByRole('toolbar', {name: 'Actions'}).getByRole('button', {name: 'Annuler'}).click();
  await expect.poll(() => st('st.texts.title')).toBe('Blois');
  expect(await st('st.style.theme')).toBe('neon');                // l'ambiance, elle, est conservée
  await expect(page.getByRole('toolbar', {name: 'Actions'}).getByRole('button', {name: 'Rétablir'})).toBeEnabled();

  // Rechargement : l'affiche, l'historique et le bouton Rétablir sont repris
  await page.waitForTimeout(600);   // enregistrement différé
  await page.reload(); await page.waitForFunction(() => (window as any).__cms?.doc);
  await expect(page.getByRole('toolbar', {name: 'Actions'}).getByRole('button', {name: 'Annuler'})).toBeEnabled(); await expect(page.getByRole('toolbar', {name: 'Actions'}).getByRole('button', {name: 'Rétablir'})).toBeEnabled();
  expect(await st('[st.texts.title, st.style.theme]')).toEqual(['Blois', 'neon']);

  // Rétablir puis annuler encore, après rechargement
  await page.getByRole('toolbar', {name: 'Actions'}).getByRole('button', {name: 'Rétablir'}).click();
  await expect.poll(() => st('st.texts.title')).toBe('Tours');
  await page.getByRole('toolbar', {name: 'Actions'}).getByRole('button', {name: 'Annuler'}).click();
  await expect.poll(() => st('st.texts.title')).toBe('Blois');
  // Annuler jusqu'au bout : retour à l'ambiance de départ
  for (let i = 0; i < 5 && await page.getByRole('toolbar', {name: 'Actions'}).getByRole('button', {name: 'Annuler'}).isEnabled(); i++) { await page.getByRole('toolbar', {name: 'Actions'}).getByRole('button', {name: 'Annuler'}).click(); await page.waitForTimeout(200); }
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

// Migration de la base IndexedDB version 1 (remplie par le site 2.0.0) vers la version 2 (#125) : une affiche par enregistrement,
// historique rattaché à l'affiche en cours, copie brute dans « legacy » ; l'historique reste utilisable (Annuler).
const BASE = JSON.parse(readFileSync(new URL('../fixtures/docs-v1/gabarit-classic.json', import.meta.url), 'utf8')).poster;
const v1Poster = (title: string) => ({...BASE, engine: 'maplibre', texts: {...BASE.texts, title}});
test('migration de la base v1 (2.0.0) : affiches, Mes affiches, historique ; copie brute gardée', async ({page, pageErrors}) => {
  const env = (title: string) => ({schemaVersion: 1, poster: v1Poster(title)});
  const seed = {
    current: env('Courante v1'),
    saves: {list: [{id: 'abc123def', name: 'Première', savedAt: '2026-11-02T10:00:00.000Z', state: env('Gardée 1'), thumb: ''},
      {id: 'xyz789uvw', name: 'Seconde', savedAt: '2026-11-03T10:00:00.000Z', state: env('Gardée 2'), thumb: ''}]},
    history: {cur: JSON.stringify(v1Poster('Courante v1')), past: [JSON.stringify(v1Poster('Avant v1'))], future: []},
  };
  await page.goto('/manifest.webmanifest');   // même origine, sans l'application : la base est créée en version 1 comme par 2.0.0
  await page.evaluate(seed => new Promise<void>(res => {
    const q = indexedDB.open('city-map-studio', 1);
    q.onupgradeneeded = () => { for (const s of ['documents', 'images', 'history', 'legacy']) q.result.createObjectStore(s); };
    q.onsuccess = () => { const d = q.result, t = d.transaction(['documents', 'history'], 'readwrite');
      t.objectStore('documents').put(seed.current, 'current'); t.objectStore('documents').put(seed.saves, 'saves'); t.objectStore('history').put(seed.history, 'current');
      t.oncomplete = () => { d.close(); res(); }; };
  }), seed);
  await openApp(page, {consent: true, welcomed: true});
  const ev = <T,>(expr: string) => page.evaluate(`(()=>{ return ${expr}; })()`) as Promise<T>;
  await page.waitForFunction(() => (window as any).__cms.doc.texts.title === 'Courante v1', null, {timeout: 20000});
  expect(await ev('__cms.doc.schemaVersion')).toBe(2);
  expect(await ev('__cms.loadSaves().map(s => s.name)')).toEqual(['Seconde', 'Première']);   // les plus récentes d'abord
  expect(await ev('__cms.hist.past.length')).toBe(1);   // historique rattaché à l'affiche en cours
  const db = await page.evaluate(() => new Promise<any>(r => { const q = indexedDB.open('city-map-studio'); q.onsuccess = () => { const d = q.result, t = d.transaction(['documents', 'history', 'legacy'], 'readonly');
    const docs = t.objectStore('documents').getAll(), keys = t.objectStore('documents').getAllKeys(), hist = t.objectStore('history').getAllKeys(), leg = t.objectStore('legacy').getAll();
    t.oncomplete = () => { const out = {version: d.version, docs: docs.result, keys: keys.result, hist: hist.result, legacy: leg.result, id: localStorage.getItem('cms:currentId')}; d.close(); r(out); }; }; }));
  expect(db.version).toBe(3);   // 1 → 2 (#125), puis 2 → 3 : magasin « series » (#127)
  expect(db.keys).not.toContain('current'); expect(db.keys).not.toContain('saves'); expect(db.keys).toHaveLength(3);
  expect(db.docs.map((r: any) => [r.name, r.doc.schemaVersion, r.doc.texts.title]).sort()).toEqual([['', 2, 'Courante v1'], ['Première', 2, 'Gardée 1'], ['Seconde', 2, 'Gardée 2']]);
  expect(db.hist).toContain(db.id);   // un historique par affiche, sous l'identifiant de l'affiche en cours
  const copy = db.legacy.find((x: any) => x.documents);
  expect(copy.documents.current.poster.texts.title).toBe('Courante v1'); expect(copy.documents.saves.list).toHaveLength(2);   // copie brute de la base v1
  await page.getByRole('toolbar', {name: 'Actions'}).getByRole('button', {name: 'Annuler'}).click();
  await expect.poll(() => ev('__cms.doc.texts.title')).toBe('Avant v1');   // Annuler reprend l'historique migré
  expect(pageErrors).toEqual([]);
});
