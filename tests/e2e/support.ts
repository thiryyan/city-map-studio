// Aides communes des parcours : réseau coupé hors du site, préférences de départ, accès à l'état par la façade de test.
import {expect, test as base, type Page, type Route} from '@playwright/test';
import {readFileSync} from 'node:fs';

export const OSM = readFileSync(new URL('../fixtures/osm.json', import.meta.url), 'utf8');

/** Réponse type de Nominatim (recherche de lieu) : Blois */
export const BLOIS = [{lat: '47.5861', lon: '1.3359', name: 'Blois', display_name: 'Blois, Loir-et-Cher, Centre-Val de Loire, France', type: 'city', importance: 0.7}];

type Fixtures = {
  /** Hôtes tiers contactés (requêtes refusées) : doit rester vide tant que l'accord n'est pas donné */
  external: string[];
  /** Erreurs de page : doit rester vide à la fin de chaque parcours */
  pageErrors: string[];
};

export const test = base.extend<Fixtures>({
  external: async ({page}, use) => {
    const hosts: string[] = [];
    await page.route('**/*', (route: Route) => {
      const u = new URL(route.request().url());
      if (u.hostname === '127.0.0.1' || u.protocol === 'data:' || u.protocol === 'blob:') return route.continue();
      hosts.push(u.hostname); return route.abort();
    });
    await use(hosts);
  },
  pageErrors: async ({page}, use) => {
    const errs: string[] = []; page.on('pageerror', e => errs.push(String(e)));
    await use(errs);
    expect(errs, 'aucune erreur de page').toEqual([]);
  },
});
export {expect};

/** Préférences posées avant le chargement : accord donné et/ou proposition d'ambiance déjà vue */
export async function prefs(page: Page, p: {consent?: boolean; welcomed?: boolean} = {}) {
  await page.addInitScript(({consent, welcomed}) => {
    try { if (consent) localStorage.setItem('cms:consent', '1'); if (welcomed) localStorage.setItem('cms:welcomed', '1'); } catch { /* stockage indisponible */ }
  }, p);
}
/** Ouvre l'application (mode test : façade `__cms`) et attend l'aperçu */
export async function openApp(page: Page, p: {consent?: boolean; welcomed?: boolean; hash?: string} = {}) {
  await prefs(page, p);
  await page.goto('/index.html?test' + (p.hash || ''));
  await page.waitForFunction(() => !!(window as any).__cms?.doc && document.getElementById('poster'), null, {timeout: 20000});
}
/** Moteur Fichier : la ville de test (tests/fixtures/osm.json), sans réseau */
export async function useFileEngine(page: Page) {
  await page.evaluate(osm => { const c = (window as any).__cms; c.setEngine('file', true); c.importText(osm, 'osm.json'); }, OSM);
  await page.waitForFunction(() => !!(window as any).__cms.osmData, null, {timeout: 10000});
}
/** Lit une valeur de l'état de l'affiche */
export const state = <T = unknown>(page: Page, expr: string) => page.evaluate(`(()=>{ const st=__cms.doc; return ${expr}; })()`) as Promise<T>;
/** Étapes du parcours (lot 2 H2) : identifiant → nom accessible de l'onglet */
const STEP_NAMES: Record<string, string> = {story: 'L’histoire', place: 'Le lieu', look: 'L’allure', object: 'L’objet'};
/** Affiche une étape, par son nom accessible */
/** Affiche l'étape ; les sections repliables (« Fold » : Gabarit, Typographie, Style du repère, Rendu, Relecture, Mes affiches) sont ouvertes,
 *  sauf `{folded: true}` (tests du repli lui-même) */
export const tab = async (page: Page, name: string, o: {folded?: boolean} = {}) => {
  await page.getByRole('tab', {name: STEP_NAMES[name] ?? name}).click();
  if (!o.folded) await page.evaluate(n => document.querySelectorAll<HTMLDetailsElement>(`#tab-${n} details.fold`).forEach(d => { d.open = true; }), name);
};
/** Ouvre « À propos et dépannage » (moteur, diagnostic, mesures, version) */
/** Ouvre un groupe repliable de 1er niveau (« fold-places », « fold-route »…) s'il est fermé */
export const fold = async (page: Page, id: string) => { const d = page.locator(`#${id}`); if (!(await d.evaluate(e => (e as HTMLDetailsElement).open))) await d.locator('> summary').click(); };
export const about = async (page: Page) => { await page.getByRole('button', {name: 'À propos et dépannage'}).click(); await expect(page.getByRole('dialog', {name: 'À propos et dépannage'})).toBeVisible(); };
/** Déplie « Plus de réglages » de l'étape affichée */
export const more = async (page: Page, step: string) => { const d = page.locator(`#tab-${step} details[data-more]`); if (!(await d.evaluate(e => (e as HTMLDetailsElement).open))) await d.locator('> summary').click(); };

/** Ouvre « Préférences » (#182, chantier H : moteur cartographique et taille du texte y ont quitté « À propos et dépannage ») */
export const aboutEngine = async (page: Page) => {
  await page.locator('#btn-prefs').click(); await expect(page.locator('#prefs')).toBeVisible();
  const f = page.locator('#fold-prefs-engine'); if (!(await f.evaluate(e => (e as HTMLDetailsElement).open))) await f.locator('> summary').click();   // le groupe « Mode de la carte » est replié par défaut (#207)
};

/** Ce qui se déplace en Modification (#182 : la sélection est contextuelle, un toucher sur l'élément le choisit ; le sélecteur « Que déplacer ? » n'existe plus).
 *  Les parcours qui testent le geste lui-même choisissent par ce raccourci ; la sélection par le toucher a son propre parcours (36). */
export const setIntent = (page: Page, v: string) => page.evaluate(x => (window as any).__cms.editIntent.set(x), v);
/** Choix actif de la Modification (`data-intent` de l'application), ou null en Lecture */
export const intentOf = (page: Page) => page.evaluate(() => document.getElementById('app')!.getAttribute('data-intent'));

/** Attend que l'historique soit calme et à jour : la fenêtre de calme qui suit une étape figée est écoulée (les recentrages de la carte ne créent plus de fausse étape)
 *  et l'état courant est celui de la dernière étape enregistrée. Remplace les attentes fixes de 1,5 à 1,7 s. */
export const settled = (page: Page) => expect.poll(() => page.evaluate(() => {
  const c = (window as any).__cms; return Date.now() >= c.hist.quietUntil && c.hist.cur === JSON.stringify(c.doc);
}), {message: 'historique calme et à jour', timeout: 15_000}).toBe(true);

/** Laisse passer `n` images d'animation (deux par tour) : la page a eu le temps de réagir au dernier geste, sans durée fixe */
export const frames = (page: Page, n = 4) => page.evaluate(k => new Promise<void>(done => { let i = 0; const f = () => (++i >= 2 * k ? done() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);

/** Attend que l'affiche ait cessé de bouger ou de changer de taille (panneau qui se réduit, mode Modifier, rotation) : même cadre sur plusieurs images consécutives.
 *  Remplace les attentes fixes de 400 à 700 ms. */
export const stable = (page: Page, selector = '#poster') => expect.poll(async () => {
  const box = () => page.locator(selector).boundingBox().then(b => JSON.stringify(b));
  const a = await box();
  await frames(page);
  return a === await box();
}, {message: `cadre de ${selector} stable`, timeout: 15_000}).toBe(true);

/** Attend que l'enregistrement différé de l'affiche en cours (300 ms de calme) ait eu lieu : le dernier document enregistré est l'état courant. Remplace les attentes fixes avant un rechargement. */
export const saved = (page: Page) => expect.poll(() => page.evaluate(() => { const c = (window as any).__cms; return c.saved() === JSON.stringify(c.doc); }),
  {message: 'affiche enregistrée', timeout: 15_000}).toBe(true);
