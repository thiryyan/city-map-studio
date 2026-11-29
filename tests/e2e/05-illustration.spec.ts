// Parcours 5 : illustration : prompt, import d'une image, contrôle de qualité, cadrage par gestes (glisser, pincer), conservation.
import {expect, openApp, tab, test, useFileEngine} from './support.js';

/** PNG de 900 × 1270 px (dégradé et disque), produit dans la page */
const makePng = (page: import('@playwright/test').Page) => page.evaluate(async () => {
  const c = document.createElement('canvas'); c.width = 900; c.height = 1270; const x = c.getContext('2d')!;
  const g = x.createLinearGradient(0, 0, 0, 1270); g.addColorStop(0, '#7FB2D6'); g.addColorStop(0.6, '#F3E2B3'); g.addColorStop(1, '#3F6B2A');
  x.fillStyle = g; x.fillRect(0, 0, 900, 1270); x.fillStyle = '#8E3B2E'; x.beginPath(); x.arc(450, 640, 180, 0, 7); x.fill();
  const b: Blob = await new Promise(r => c.toBlob(b => r(b!), 'image/png')); return [...new Uint8Array(await b.arrayBuffer())];
});

test('type d\'affiche : les quatre étapes restent, les sections suivent le type, l\'étape active et les textes sont conservés', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true});
  await useFileEngine(page);
  const steps = () => page.getByRole('tab').allTextContents();
  const shown = (id: string) => page.locator('#' + id).isVisible();
  await tab(page, 'place');
  expect(await steps()).toEqual(['L’histoire', 'Le lieu', 'L’allure', 'L’objet']);
  expect(await shown('marker-section')).toBe(true);   // Carte : repère
  await page.getByRole('tab', {name: 'L’histoire'}).click(); await page.getByRole('group', {name: "Type d'affiche"}).getByRole('button', {name: 'Illustration', exact: true}).click();
  expect(await steps()).toEqual(['L’histoire', 'Le lieu', 'L’allure', 'L’objet']);
  await tab(page, 'place'); expect(await shown('marker-section')).toBe(false);   // sans carte : pas de repère
  await tab(page, 'look'); expect(await shown('illustration-section')).toBe(true);
  await page.getByRole('tab', {name: 'L’histoire'}).click(); await page.getByRole('group', {name: "Type d'affiche"}).getByRole('button', {name: 'Carte + illus.', exact: true}).click();
  await tab(page, 'place'); expect(await shown('marker-section')).toBe(true);
  await tab(page, 'look'); expect(await shown('illustration-section')).toBe(true);
  await page.getByRole('tab', {name: 'L’histoire'}).click(); await page.getByRole('group', {name: "Type d'affiche"}).getByRole('button', {name: 'Illustration', exact: true}).click();
  await expect(page.getByRole('tab', {name: 'L’histoire'})).toHaveAttribute('aria-selected', 'true');   // l'étape active est conservée (le type se choisit à l'étape 1)
  // Rappel du type à l'étape 3, avec « Changer » qui ramène au choix (#130, option C)
  await tab(page, 'look');
  await expect(page.locator('#kind-note-root')).toContainText('Illustration');
  await page.locator('#btn-kind-change').click();
  await expect(page.getByRole('tab', {name: 'L’histoire'})).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('group', {name: "Type d'affiche"}).getByRole('button', {name: 'Illustration', exact: true})).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('tab', {name: 'L’histoire'}).click(); await page.getByRole('group', {name: "Type d'affiche"}).getByRole('button', {name: 'Carte', exact: true}).click();
  await tab(page, 'look'); expect(await shown('illustration-section')).toBe(false);
  expect(await page.evaluate(() => (window as any).__cms.doc.texts.title)).toBe('Blois');   // le changement de type ne perd rien
  expect(pageErrors).toEqual([]);
});

test('illustration : prompt, import, qualité, cadrage aux gestes, conservée après rechargement', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true});
  await useFileEngine(page);
  const st = <T,>(expr: string) => page.evaluate(`(()=>{const st=__cms.doc; return ${expr}})()`) as Promise<T>;
  const illus = () => st<number[]>('[st.illustration.zoom, Math.round(st.illustration.ox*1000)/1000, Math.round(st.illustration.oy*1000)/1000]');

  // Type d'affiche : Illustration ; le prompt à donner à une IA suit la ville et le format
  await page.getByRole('tab', {name: 'L’histoire'}).click(); await page.getByRole('group', {name: "Type d'affiche"}).getByRole('button', {name: 'Illustration', exact: true}).click();
  await expect.poll(() => st('st.kind')).toBe('illustration');
  await tab(page, 'look');
  await expect(page.locator('#prompt-out')).toHaveValue(/illustration de BLOIS/);
  await page.getByRole('group', {name: 'Langue du prompt'}).getByRole('button', {name: 'English'}).click();
  await expect(page.locator('#prompt-out')).toHaveValue(/^ABSOLUTE RULE/);
  await page.getByRole('group', {name: 'Langue du prompt'}).getByRole('button', {name: 'Français'}).click();

  // Import de l'image : étape « Image », fichier PNG
  await page.locator('#btn-to-image').click();
  const png = Buffer.from(await makePng(page));
  await page.locator('#illustration-in').setInputFiles({name: 'blois.png', mimeType: 'image/png', buffer: png});
  await page.waitForFunction(() => (window as any).__cms.illusReady(), null, {timeout: 15000});
  await expect(page.locator('#illustration-name')).toContainText('blois.png');
  expect(await st('st.illustration.img.w')).toBe(900); expect(await st('/^[0-9a-f]{64}$/.test(st.illustration.img.ref)')).toBe(true);
  await expect(page.locator('#illustration-quality')).toBeVisible();

  // Cadrage : Modification, glisser déplace l'image, pincer la rapetisse (30 % au plus petit)
  await page.getByRole('toolbar', {name: 'Actions'}).getByRole('button', {name: /^(Modifier|Terminer)/}).tap();
  await expect(page.locator('#illustration-frame')).toBeVisible();
  const p = (await page.locator('#poster').boundingBox())!, cx = p.x + p.width / 2, cy = p.y + p.height / 2;
  await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx + 60, cy, {steps: 8}); await page.mouse.up();
  const moved = await illus(); expect(moved[1]).toBeGreaterThan(0.05); expect(moved[0]).toBe(100);
  const pinch = (d0: number, f: number) => page.evaluate(([x, y, a, b]) => {
    const P = document.getElementById('poster')!, ev = (t: string, id: number, px: number, py: number) => P.dispatchEvent(new PointerEvent(t, {pointerId: id, clientX: px, clientY: py, bubbles: true, isPrimary: id === 11, pointerType: 'touch', button: 0}));
    ev('pointerdown', 11, x - a, y); ev('pointerdown', 12, x + a, y);
    for (let i = 1; i <= 6; i++) { const d = a * (1 + (b - 1) * i / 6); ev('pointermove', 11, x - d, y); ev('pointermove', 12, x + d, y); }
    ev('pointerup', 11, x - a * b, y); ev('pointerup', 12, x + a * b, y);
  }, [cx, cy, d0, f]);
  await pinch(60, 0.5);
  await expect.poll(async () => (await illus())[0]).toBeLessThan(70);
  await pinch(30, 0.2); await expect.poll(async () => (await illus())[0]).toBe(30);
  await pinch(20, 12); await expect.poll(async () => (await illus())[0]).toBe(300);
  await page.getByRole('toolbar', {name: 'Actions'}).getByRole('button', {name: /^(Modifier|Terminer)/}).tap();

  // Carte + illustration : même image, composition « Haut / bas »
  await page.getByRole('tab', {name: 'L’histoire'}).click(); await page.getByRole('group', {name: "Type d'affiche"}).getByRole('button', {name: 'Carte + illus.', exact: true}).click();
  await tab(page, 'look');
  await page.locator('#illustration-step-seg [data-v=compo]').click();   // la composition se choisit à l'étape « Composition »
  await page.evaluate(() => (window as any).__cms.setSheet('full'));   // panneau déployé pour atteindre les choix
  await page.locator('#compo-seg [data-v=stacked]').click();
  await expect.poll(() => st('[st.kind, st.illustration.mix.compo]')).toEqual(['map-illustration', 'stacked']);

  // Rechargement : l'image revient de la mémoire de l'appareil (IndexedDB), sans la réimporter
  await page.waitForTimeout(600);   // enregistrement différé de l'affiche
  await page.reload();
  await page.waitForFunction(() => (window as any).__cms?.doc && (window as any).__cms.illusReady(), null, {timeout: 20000});
  expect(await st('[st.kind, st.illustration.img.name]')).toEqual(['map-illustration', 'blois.png']);
  expect(pageErrors).toEqual([]);
});
