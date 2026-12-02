// Registre des réglages ↔ panneau (#166, D8) : le registre (src/content/settings.ts) et l'interface ne peuvent plus diverger sans faire
// échouer la CI. Pour chaque type d'affiche et chaque étape, toutes les sections dépliées :
//   1. chaque entrée du registre applicable désigne un élément présent dans le panneau ;
//   2. chaque champ `data-k` d'un contrôle du panneau (case, curseur, champ, liste) a une entrée.
import {expect, openApp, test} from './support';

const KINDS = ['map', 'illustration', 'map-illustration'] as const;
const STEPS = ['story', 'place', 'look', 'object'] as const;

test('registre ↔ panneau : chaque entrée a son élément, chaque data-k a son entrée', async ({page, pageErrors}) => {
  test.setTimeout(120_000);
  await openApp(page, {consent: true, welcomed: true});
  const found = new Set<string>(), missingEntry = new Set<string>(), registry = await page.evaluate(async () => (await (window as any).__cms.registry()).settings().map((s: any) => s.id)) as string[];
  for (const kind of KINDS) {
    await page.evaluate(k => (window as any).__cms.setKind(k), kind);
    for (const step of STEPS) {
      await page.evaluate(s => (window as any).__cms.showTab(s), step);
      if (step === 'look' && kind !== 'map') await page.waitForSelector('#illustration-section', {timeout: 15_000});
      const r = await page.evaluate(async ({step, kind}) => {
        const c = (window as any).__cms, R = await c.registry(), pane = document.getElementById('tab-' + step)!;
        pane.querySelectorAll('details').forEach(d => { (d as HTMLDetailsElement).open = true; });
        const ok: string[] = [];
        for (const s of R.settings()) {
          if (s.step !== step || R.inapplicable(s, {kind, layout: c.doc.style.layout})) continue;
          const sel = R.selectorOf(s); if (sel && pane.querySelector(sel)) ok.push(s.id);
        }
        const fields = new Set(R.settings().map((s: any) => s.field).filter(Boolean));
        const keys = [...pane.querySelectorAll<HTMLElement>('input[data-k], select[data-k], textarea[data-k]')].map(e => e.dataset.k!).filter(k => !fields.has(k));
        return {ok, keys};
      }, {step, kind});
      r.ok.forEach(id => found.add(id)); r.keys.forEach(k => missingEntry.add(k));
    }
  }
  // Entrées hors du panneau (barre d'actions, commandes de la palette) ; légendes : gabarit Deux lieux seulement
  const outside = (id: string) => id.startsWith('bar.') || id.startsWith('object.export.') || id.startsWith('story.label');
  expect([...missingEntry].sort(), 'champs data-k du panneau sans entrée dans le registre').toEqual([]);
  expect(registry.filter(id => !found.has(id) && !outside(id)).sort(), 'entrées du registre sans élément dans le panneau').toEqual([]);
  await page.evaluate(() => (window as any).__cms.setLayout('diptych'));
  await page.evaluate(() => (window as any).__cms.showTab('story'));
  await expect(page.locator('[data-k="texts.label1"]')).toHaveCount(1);
  expect(pageErrors).toEqual([]);
});
