/* City Map Studio — Cartes hors ligne (#203) : téléchargement des tuiles d'une zone dans une archive PMTiles.
 * Respecte les serveurs gratuits d'OpenFreeMap : accord préalable, quatre requêtes à la fois, reprise après 429 / 503 (Retry-After), annulation,
 * plafond de tuiles et d'octets. Les tuiles déjà reçues sont gardées pour la visite : « Reprendre » après une annulation ou une panne ne les retélécharge pas. */
import {OFM_URL} from '../../content/config.js';
import {gzip, writePmtiles, type PmTileIn} from './pmtiles.js';
import {MAX_BYTES, MAX_TILES, PACK_ZMAX, PACK_ZMIN, tilesOf, type Bbox} from './tiles.js';

const OFM_ORIGIN = new URL(OFM_URL).origin, CONCURRENCY = 4, RETRIES = 3;
export interface PackProgress { done: number; total: number; bytes: number }
export interface PackResult { blob: Blob; bytes: number; count: number; zmin: number; zmax: number }
export class PackError extends Error { constructor(message: string, readonly code: 'cancelled' | 'size' | 'network' | 'tilejson') { super(message); } }

/** Tuiles déjà reçues de la dernière tentative (clé « z/x/y » ; null : tuile absente côté serveur, donc vide) */
let kept: {zone: string; tiles: Map<string, Blob | null>} | null = null;
export const hasPartial = (b: Bbox): boolean => !!kept && kept.zone === JSON.stringify(b) && kept.tiles.size > 0;
export const forgetPartial = (): void => { kept = null; };

const sleep = (ms: number, s: AbortSignal) => new Promise<void>((ok, ko) => { const t = setTimeout(ok, ms); s.addEventListener('abort', () => { clearTimeout(t); ko(new PackError('Téléchargement annulé', 'cancelled')); }, {once: true}); });

/** Modèle d'adresse des tuiles (TileJSON d'OpenFreeMap, versionné) : refusé s'il ne reste pas chez OpenFreeMap */
export async function tileTemplate(signal: AbortSignal, f: typeof fetch = fetch): Promise<{url: string; maxzoom: number}> {
  let j: {tiles?: unknown; maxzoom?: unknown};
  try { const r = await f(OFM_URL, {signal}); if (!r.ok) throw new Error('HTTP ' + r.status); j = await r.json(); }
  catch (e) { if (signal.aborted) throw new PackError('Téléchargement annulé', 'cancelled'); throw new PackError('Les tuiles OpenFreeMap sont injoignables (' + ((e as Error).message || 'réseau') + ')', 'tilejson'); }
  const t = Array.isArray(j.tiles) && typeof j.tiles[0] === 'string' ? j.tiles[0] : '';
  let ok = false; try { ok = new URL(t.replace(/\{[zxy]\}/g, '0')).origin === OFM_ORIGIN; } catch { /* adresse invalide */ }
  if (!ok || !/\{z\}/.test(t) || !/\{x\}/.test(t) || !/\{y\}/.test(t)) throw new PackError('Réponse d’OpenFreeMap inattendue : téléchargement refusé', 'tilejson');
  return {url: t, maxzoom: Number.isFinite(j.maxzoom) ? Math.min(PACK_ZMAX, j.maxzoom as number) : PACK_ZMAX};
}

async function fetchTile(url: string, signal: AbortSignal, f: typeof fetch, backoff: number): Promise<Blob | null> {
  for (let k = 0; ; k++) {
    let r: Response;
    try { r = await f(url, {signal}); }
    catch (e) { if (signal.aborted) throw new PackError('Téléchargement annulé', 'cancelled'); if (k >= RETRIES) throw new PackError('Réseau interrompu : ' + ((e as Error).message || 'échec'), 'network'); await sleep(backoff * 0.75 * 2 ** k, signal); continue; }
    if (r.status === 404 || r.status === 204) return null;   // pas de tuile : mer ou vide
    if (r.ok) return new Blob([await gzip(new Uint8Array(await r.arrayBuffer()))]);
    if (k >= RETRIES || (r.status < 500 && r.status !== 429)) throw new PackError(`OpenFreeMap a répondu HTTP ${r.status}`, 'network');
    const ra = Number(r.headers.get('retry-after')); await sleep(Number.isFinite(ra) && ra > 0 ? Math.min(ra, 30) * 1000 : backoff * 2 ** k, signal);
  }
}

/** Télécharge les tuiles de la zone (zooms 10 à 14) et assemble l'archive PMTiles. `f` : fetch, remplaçable dans les tests */
export async function downloadPack(bbox: Bbox, o: {signal: AbortSignal; onProgress: (p: PackProgress) => void; name: string; f?: typeof fetch; backoff?: number}): Promise<PackResult> {
  const f = o.f ?? fetch, {signal} = o, zone = JSON.stringify(bbox);
  const list = [...tilesOf(bbox, PACK_ZMIN, PACK_ZMAX)];
  if (list.length > MAX_TILES) throw new PackError('Zone trop grande pour un paquet de tuiles', 'size');
  if (!kept || kept.zone !== zone) kept = {zone, tiles: new Map()};
  const have = kept.tiles, tpl = await tileTemplate(signal, f);
  let done = 0, bytes = 0; for (const b of have.values()) { done++; bytes += b?.size ?? 0; }
  const report = () => o.onProgress({done, total: list.length, bytes});
  report();
  const todo = list.filter(t => !have.has(`${t.z}/${t.x}/${t.y}`)); let next = 0, failure: unknown = null;
  const worker = async () => {
    while (next < todo.length && !failure) {
      if (signal.aborted) throw new PackError('Téléchargement annulé', 'cancelled');
      const t = todo[next++]!;
      try {
        const b = await fetchTile(tpl.url.replace('{z}', String(t.z)).replace('{x}', String(t.x)).replace('{y}', String(t.y)), signal, f, o.backoff ?? 800);
        have.set(`${t.z}/${t.x}/${t.y}`, b); done++; bytes += b?.size ?? 0; report();
        if (bytes > MAX_BYTES) throw new PackError('Paquet trop lourd : plus de 200 Mo. Rapprochez la carte.', 'size');
      } catch (e) { failure ??= e; throw e; }   // les autres lecteurs s'arrêtent à leur prochaine tuile
    }
  };
  // On attend la fin de tous les lecteurs : les tuiles en vol sont gardées pour une reprise, rien ne continue après le retour
  const settled = await Promise.allSettled(Array.from({length: Math.min(CONCURRENCY, todo.length)}, worker));
  const bad = settled.find((r): r is PromiseRejectedResult => r.status === 'rejected');
  if (bad) { if ((bad.reason as PackError).code === 'size') kept = null; throw bad.reason; }
  const tiles: PmTileIn[] = []; for (const t of list) { const d = have.get(`${t.z}/${t.x}/${t.y}`); if (d) tiles.push({...t, data: d}); }
  if (!tiles.length) { kept = null; throw new PackError('OpenFreeMap n’a aucune tuile pour cette zone', 'network'); }
  const {blob, bytes: size, count} = await writePmtiles(tiles, {minZoom: PACK_ZMIN, maxZoom: Math.min(PACK_ZMAX, tpl.maxzoom), bbox,
    metadata: {name: o.name, format: 'pbf', type: 'baselayer', generator: 'City Map Studio', attribution: '© contributeurs OpenStreetMap · OpenFreeMap · © OpenMapTiles', license: 'ODbL 1.0'}});
  kept = null;
  return {blob, bytes: size, count, zmin: PACK_ZMIN, zmax: Math.min(PACK_ZMAX, tpl.maxzoom)};
}
