// Parcours 10 : hors ligne et mise à jour : service worker, application en cache, export hors ligne, bandeau « Mettre à jour ».
// Le site est servi par un serveur propre au parcours, qui peut simuler un déploiement (nouvelle VERSION dans sw.js et les scripts).
import {createServer, type Server} from 'node:http';
import {readFileSync, statSync} from 'node:fs';
import {extname, join, resolve} from 'node:path';
import {expect, OSM, tab, test as base} from './support.js';

const ROOT = resolve('dist');
const TYPES: Record<string, string> = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json',
  '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.xml': 'text/xml'};
const VERSION = /const VERSION = '([^']+)'/.exec(readFileSync(join(ROOT, 'sw.js'), 'utf8'))![1];

const test = base.extend<{site: {url: string; deploy: () => void}}>({
  site: async ({}, use) => {
    let deployed = false;
    const server: Server = createServer((req, res) => {
      const path = join(ROOT, decodeURIComponent(new URL(req.url || '/', 'http://x').pathname));
      try {
        const file = statSync(path).isDirectory() ? join(path, 'index.html') : path;
        let body: Buffer | string = readFileSync(file);
        if (deployed && file.endsWith('.js') && body.includes(VERSION)) body = body.toString('utf8').split(VERSION).join(VERSION + '-deploy');
        res.writeHead(200, {'Content-Type': TYPES[extname(file)] || 'application/octet-stream', 'Cache-Control': 'max-age=600'}).end(body);
      } catch { res.writeHead(404).end('Introuvable'); }
    });
    await new Promise<void>(r => server.listen(0, '127.0.0.1', r));
    const {port} = server.address() as {port: number};
    await use({url: `http://127.0.0.1:${port}`, deploy: () => { deployed = true; }});
    await new Promise(r => server.close(r));
  },
});

test('hors ligne : l\'application démarre depuis le cache et exporte ; mise à jour par bandeau', async ({page, context, site, pageErrors}) => {
  await page.addInitScript(() => { try { localStorage.setItem('cms:consent', '1'); localStorage.setItem('cms:welcomed', '1'); } catch { /* indisponible */ } });
  await page.route(u => !u.hostname.startsWith('127.'), r => r.abort());
  await page.goto(`${site.url}/index.html?test&sw`);
  await page.waitForFunction(() => (window as any).__cms?.pwa, null, {timeout: 20000});

  // Le service worker prend la main, l'application est mise en cache (aucune ressource tierce)
  await page.waitForFunction(() => !!navigator.serviceWorker.controller || navigator.serviceWorker.ready.then(() => false), null, {timeout: 20000}).catch(() => {});
  await page.reload(); await page.waitForFunction(() => !!navigator.serviceWorker.controller && (window as any).__cms?.pwa, null, {timeout: 20000});
  const cached = await page.evaluate(async () => { const out: string[] = []; for (const k of await caches.keys()) for (const r of await (await caches.open(k)).keys()) out.push(r.url); return out; });
  expect(cached.length).toBeGreaterThan(10);
  expect(cached.every(u => u.startsWith(site.url))).toBe(true);
  expect(cached.some(u => /\/js\/app\.[0-9A-Za-z]+\.js$/.test(u))).toBe(true);
  expect(cached.some(u => /\/js\/chunk\.[0-9A-Za-z]+\.js$/.test(u)), 'morceau Illustration précaché (#139)').toBe(true);
  await expect(page.locator('#app-version')).toContainText('Version');

  // Mise à jour : un déploiement simulé fait apparaître le bandeau ; « Mettre à jour » recharge une fois, l'état est conservé
  await page.evaluate(() => { const i = document.querySelector('input[data-k="texts.title"]') as HTMLInputElement; i.value = 'Mise à jour'; i.dispatchEvent(new Event('input', {bubbles: true})); });
  await page.waitForFunction(() => ((window as any).__cms.saved() || '').includes('Mise à jour'), null, {timeout: 5000});
  site.deploy();
  await page.evaluate(() => (window as any).__cms.pwa.check(Date.now() + 7200e3));
  await expect(page.locator('#banner')).toHaveClass(/show/, {timeout: 20000}); await expect(page.locator('#banner-text')).toHaveText('Nouvelle version disponible');   // bandeau unique (#182)
  await expect(page.getByRole('button', {name: 'Mettre à jour'})).toBeVisible();
  let loads = 0; page.on('load', () => loads++);
  await page.evaluate(() => { (window as any).__avant = 1; });
  await page.getByRole('button', {name: 'Mettre à jour'}).click();
  await expect.poll(() => loads, {timeout: 20000}).toBe(1);   // un rechargement, et un seul
  await page.waitForFunction(() => ((document.getElementById('app-version')?.dataset.sw) || '').includes('deploy'), null, {timeout: 20000});
  await page.waitForTimeout(1500); expect(loads).toBe(1);
  expect(await page.evaluate(() => typeof (window as any).__avant)).toBe('undefined');
  expect(await page.evaluate(() => (window as any).__cms.doc.texts.title)).toBe('Mise à jour');
  await expect(page.locator('#banner-text')).not.toHaveText('Nouvelle version disponible');   // l'invite de mise à jour disparaît (un autre message du bandeau peut rester)

  // Hors ligne : rechargement servi par le cache, moteur Fichier, export d'une affiche
  await context.setOffline(true);
  await page.reload();
  await page.waitForFunction(() => typeof (window as any).__cms === 'object' && document.title.startsWith('City Map Studio'), null, {timeout: 20000});
  await page.evaluate(osm => { const c = (window as any).__cms; c.setEngine('file', true); c.importText(osm, 'osm.json'); }, OSM);
  await page.waitForFunction(() => !!(window as any).__cms.osmData);
  await tab(page, 'object');
  const [download] = await Promise.all([page.waitForEvent('download', {timeout: 60000}), page.getByRole('button', {name: /^Exporter l.affiche HD\s+·/}).click()]);
  expect(download.suggestedFilename()).toMatch(/300dpi\.png$/);
  await context.setOffline(false);
  expect(pageErrors).toEqual([]);
});
