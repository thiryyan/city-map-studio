// Parcours 11 : contrôle d'accessibilité automatique au niveau actuel (noms accessibles, étiquettes, identifiants, ordre de tabulation, contraste du texte).
import {expect, openApp, test} from './support.js';

const STEPS = ['story', 'place', 'look', 'object'] as const;

/** Contrôles exécutés dans la page, sur les éléments visibles du panneau */
function audit() {
  const vis = (e: Element) => { const r = (e as HTMLElement).getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
  const label = (e: Element): string => {
    const h = e as HTMLElement, ids = h.getAttribute('aria-labelledby');
    const by = ids ? ids.split(/\s+/).map(i => document.getElementById(i)?.textContent || '').join(' ') : '';
    const lab = (h as HTMLInputElement).labels ? Array.from((h as HTMLInputElement).labels!).map(l => l.textContent || '').join(' ') : '';
    return (h.getAttribute('aria-label') || by || lab || h.textContent || h.getAttribute('title') || h.getAttribute('placeholder') || (h as HTMLImageElement).alt || '').trim();
  };
  const out: string[] = [];
  const scope = document.getElementById('panel') || document.body;
  scope.querySelectorAll('button, a[href], input, select, textarea, [role=button], [role=tab], [role=switch]').forEach(e => {
    if (!vis(e) || (e as HTMLInputElement).type === 'hidden') return;
    if (!label(e)) out.push('sans nom : ' + e.outerHTML.slice(0, 90));
  });
  scope.querySelectorAll('img').forEach(e => { if (vis(e) && e.getAttribute('alt') === null && e.getAttribute('role') !== 'presentation') out.push('img sans alt : ' + e.outerHTML.slice(0, 90)); });
  // contraste (WCAG) du texte direct, sur le premier fond opaque rencontré
  const lum = (c: number[]) => { const f = c.map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * f[0] + .7152 * f[1] + .0722 * f[2]; };
  const rgba = (s: string) => (s.match(/[\d.]+/g) || []).map(Number);
  const bg = (e: Element | null): number[] => { for (; e; e = e.parentElement) { const c = rgba(getComputedStyle(e).backgroundColor); if (c.length >= 3 && (c[3] ?? 1) > .9) return c; } return [255, 255, 255]; };
  const seen = new Set<string>();
  scope.querySelectorAll('*').forEach(e => {
    if (!vis(e)) return;
    const own = Array.from(e.childNodes).some(n => n.nodeType === 3 && (n.textContent || '').trim().length > 1);
    if (!own || (e as HTMLButtonElement).disabled || e.closest('[disabled],[aria-disabled=true],[hidden]')) return;
    const s = getComputedStyle(e), fg = rgba(s.color); if (fg.length < 3 || (fg[3] ?? 1) < 1) return;
    const a = lum(fg), b = lum(bg(e)), ratio = (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
    const big = parseFloat(s.fontSize) >= 24 || (parseFloat(s.fontSize) >= 18.66 && parseInt(s.fontWeight) >= 700);
    const key = (e.className || e.tagName) + ratio.toFixed(1);
    if (ratio < (big ? 3 : 4.5) && !seen.has(key)) { seen.add(key); out.push(`contraste ${ratio.toFixed(2)} : ${e.tagName.toLowerCase()}.${String(e.className).slice(0, 30)} « ${(e.textContent || '').trim().slice(0, 30)} »`); }
  });
  return out;
}

test('accessibilité : noms accessibles, identifiants uniques, contraste, sur les quatre étapes', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true});
  const problems: string[] = [];
  for (const s of STEPS) {
    await page.locator(`#tb-${s}`).click();
    await page.evaluate(n => document.querySelectorAll<HTMLDetailsElement>(`#tab-${n} details`).forEach(d => { d.open = true; }), s);   // contrôler aussi le contenu des sections repliables
    const found = await page.evaluate(audit);
    problems.push(...found.map(f => `[${s}] ${f}`));
  }
  // garde-fou : le contrôle détecte bien un défaut injecté
  const inj = await page.evaluate(() => { const b = document.createElement('button'); b.id = 'zz'; document.getElementById('panel')!.prepend(b); b.style.cssText = 'width:20px;height:20px;display:block'; return true; });
  expect(inj && (await page.evaluate(audit)).some(f => f.startsWith('sans nom'))).toBe(true);
  await page.evaluate(() => document.getElementById('zz')!.remove());
  const dup = await page.evaluate(() => { const c: Record<string, number> = {}; document.querySelectorAll('[id]').forEach(e => { c[e.id] = (c[e.id] || 0) + 1; }); return Object.entries(c).filter(([, n]) => n > 1).map(([i]) => i); });
  expect(dup, 'identifiants uniques').toEqual([]);
  expect(problems, 'anomalies d\'accessibilité').toEqual([]);
  expect(pageErrors).toEqual([]);
});

test('accessibilité : barre d\'étapes au clavier (tablist) et ordre de tabulation', async ({page}) => {
  await openApp(page, {consent: true, welcomed: true});
  const tabs = page.locator('#tabs').getByRole('tab');   // la barre des étapes (la section « Inspirez-moi » a ses propres onglets)
  await expect(tabs).toHaveCount(4);
  await expect(page.locator('#tabs [role=tab][tabindex="0"]')).toHaveCount(1);
  await page.locator('#tabs [role=tab][aria-selected=true]').focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#tabs [role=tab][aria-selected=true]')).toHaveAttribute('id', 'tb-place');
  // Tab sort de la barre vers le contenu de l'étape (un seul arrêt dans la barre)
  await page.keyboard.press('Tab');
  const inTabs = await page.evaluate(() => !!document.activeElement?.closest('[role=tablist]'));
  expect(inTabs, 'un seul arrêt de tabulation dans la barre').toBe(false);
  // Chaque panneau d'étape est relié à son onglet
  for (const s of STEPS) await expect(page.locator(`#tb-${s}`)).toHaveAttribute('aria-controls', `tab-${s}`);
});
