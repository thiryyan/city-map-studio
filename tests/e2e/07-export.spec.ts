// Parcours 7 : export A4 et 10 × 15 cm, en PNG et en PDF : dimensions, résolution inscrite, fichier valide, aperçu du résultat.
import {readFileSync} from 'node:fs';
import {expect, openApp, tab, test, useFileEngine} from './support.js';

const FORMATS = [
  {key: 'a4', w: 2480, h: 3508, dpi: 300, mm: [210, 297]},
  {key: '10x15', w: 1181, h: 1772, dpi: 300, mm: [100, 150]},
];

for (const f of FORMATS) for (const type of ['png', 'pdf'] as const) {
  test(`export ${f.key} en ${type.toUpperCase()}`, async ({page, pageErrors}) => {
    await openApp(page, {consent: true, welcomed: true});
    await useFileEngine(page);
    await tab(page, 'object');
    await page.locator(`#format-seg [data-v="${f.key}"]`).click();
    await page.locator(`#file-seg [data-v=${type}]`).click();
    await expect(page.locator('#export-dims')).toContainText(`${f.w} × ${f.h} px`);
    await expect(page.locator('#export-dpi')).toContainText('300 DPI');

    const [download] = await Promise.all([page.waitForEvent('download', {timeout: 60000}), page.getByRole('button', {name: /^Exporter l.affiche HD\s+·/}).click()]);
    expect(download.suggestedFilename()).toMatch(new RegExp(`^.*blois.*\\.${type}$`, 'i'));
    const bytes = readFileSync((await download.path())!);

    if (type === 'png') {
      expect([...bytes.subarray(0, 8)]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
      const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      expect([dv.getUint32(16), dv.getUint32(20)]).toEqual([f.w, f.h]);                 // IHDR : largeur, hauteur
      expect(bytes.subarray(37, 41).toString('latin1')).toBe('pHYs');                    // résolution inscrite dans le fichier
      expect(dv.getUint32(41)).toBe(Math.round(f.dpi / 0.0254));
    } else {
      const text = bytes.toString('latin1');
      expect(text.startsWith('%PDF-1.4')).toBe(true); expect(text.trimEnd().endsWith('%%EOF')).toBe(true);
      expect(text).toContain(`/Width ${f.w} /Height ${f.h}`);
      const mb = /\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/.exec(text)!;
      expect(+mb[1]).toBeCloseTo(f.mm[0] / 25.4 * 72, 1); expect(+mb[2]).toBeCloseTo(f.mm[1] / 25.4 * 72, 1);   // taille d'impression exacte
    }
    // Résultat : aperçu, taille, boutons ; fermeture
    await expect(page.locator('#result')).toBeVisible();
    await page.getByRole('button', {name: /Masquer l.aperçu/}).click();
    await expect(page.locator('#result')).toBeHidden();
    expect(pageErrors).toEqual([]);
  });
}

// Essai des Variantes (#120, relevé de la porte 2) : bouton de la page de mesures, deux cas (thèmes, polices), vignettes composées
// dans le Worker. Ici en moteur Fichier (le réseau est coupé : la carte GPU attendrait ses tuiles) ; le cas GPU se mesure sur téléphone.
test('essai des Variantes depuis la page de mesures : deux mesures, aucune tâche longue en moteur Fichier', async ({page, pageErrors}) => {
  await openApp(page, {consent: true, welcomed: true});
  await useFileEngine(page);
  // L'import des données déclenche l'enregistrement différé (300 ms), l'historique (400 ms) et la relecture des réglages : ces tâches de fond,
  // sur un exécuteur lent, croisent la fenêtre mesurée et comptent comme tâches longues de l'essai. On laisse la page se calmer d'abord.
  await page.waitForTimeout(1500);
  await page.locator('#btn-perf-variants').evaluate((b: HTMLButtonElement) => b.click());
  await page.waitForFunction(() => document.querySelectorAll('#variants-trial canvas').length === 9 && !(document.getElementById('btn-perf-variants') as HTMLButtonElement).disabled, null, {timeout: 30000});
  const text = await page.evaluate(() => (window as any).__cms.perfText() as string);
  expect(text).toMatch(/Variantes, une carte par thème : .*9 vignettes 300 × 424, moteur Fichier.*0 tâche\(s\) longue\(s\)/);
  expect(text).toMatch(/Variantes, carte partagée \(polices\) : .*9 vignettes/);
  expect(pageErrors).toEqual([]);
});
