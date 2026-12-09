/* City Map Studio — Sauvegarde des données de l'appareil (#206) : format de fichier et catégories. Module pur (aucun accès au navigateur autre que Blob).
 * Un fichier de sauvegarde = « CMSBACKUP1\n » + longueur de l'en-tête (4 octets, grand-boutiste) + en-tête JSON (UTF-8) + fichiers binaires mis bout à bout.
 * L'en-tête décrit les enregistrements des magasins IndexedDB (clé et valeur JSON ; un fichier binaire y est remplacé par {"$blob": rang}) et les préférences
 * (localStorage « cms:… »). Les fichiers volumineux (cartes, images) ne sont jamais copiés en mémoire : le fichier est assemblé à partir de leurs Blob. */

export type CatId = 'posters' | 'series' | 'recipes' | 'images' | 'maps' | 'prefs';
export const CATS: {id: CatId; label: string; one: string; many: string}[] = [
  {id: 'posters', label: 'Mes affiches', one: 'affiche', many: 'affiches'},
  {id: 'series', label: 'Séries', one: 'Série', many: 'Séries'},
  {id: 'recipes', label: 'Recettes de style', one: 'recette', many: 'recettes'},
  {id: 'images', label: 'Images et illustrations', one: 'image', many: 'images'},
  {id: 'maps', label: 'Cartes hors ligne', one: 'carte', many: 'cartes'},
  {id: 'prefs', label: 'Préférences de l\'appareil', one: 'réglage', many: 'réglages'}];
export type StoreName = 'documents' | 'images' | 'history' | 'series' | 'recipes' | 'maps' | 'mapblobs';
export const STORE_NAMES: StoreName[] = ['documents', 'images', 'history', 'series', 'recipes', 'maps', 'mapblobs'];
export const MAGIC = 'CMSBACKUP1\n', FORMAT = 'city-map-studio/backup';
const HEADER_MAX = 256 * 1024 * 1024, PREF_MAX = 200_000;

/** Catégorie d'un enregistrement : l'historique d'une Série est rangé avec les Séries (clé « series:<id> ») */
export function catOf(store: StoreName, key: string): CatId {
  switch (store) {
    case 'documents': return 'posters';
    case 'history': return key.startsWith('series:') ? 'series' : 'posters';
    case 'series': return 'series';
    case 'recipes': return 'recipes';
    case 'images': return 'images';
    default: return 'maps';
  }
}
/** Phrase pour un effectif : « 1 affiche », « 3 cartes », « aucune » */
export const countText = (id: CatId, n: number): string => { const c = CATS.find(x => x.id === id)!; return n === 0 ? 'aucun enregistrement' : `${n.toLocaleString('fr-FR')} ${n > 1 ? c.many : c.one}`; };

export interface Entry { store: StoreName; key: string; value: unknown }
export interface Header { format: string; version: number; app: string; created: string; entries: {s: StoreName; k: string; v: string}[]; blobs: {size: number; type: string}[]; prefs: Record<string, string> }

/** Valeur → texte JSON ; les fichiers binaires sont remplacés par {"$blob": rang} et ajoutés à `blobs` */
export function encodeValue(v: unknown, blobs: Blob[]): string {
  const add = (b: Blob) => { blobs.push(b); return {$blob: blobs.length - 1}; };
  return JSON.stringify(v, (_k, x) => x instanceof Blob ? add(x) : x instanceof ArrayBuffer ? {...add(new Blob([x])), ab: 1} : ArrayBuffer.isView(x) ? {...add(new Blob([x as unknown as BlobPart])), ab: 1} : x) ?? 'null';
}
/** Texte JSON → valeur ; {"$blob": rang} redevient un Blob (tranche du fichier) */
export function decodeValue(txt: string, blobAt: (i: number) => Blob | null): unknown {
  return JSON.parse(txt, (_k, x) => {
    if (x && typeof x === 'object' && !Array.isArray(x) && Number.isInteger((x as {$blob?: unknown}).$blob)) { const b = blobAt((x as {$blob: number}).$blob); if (!b) throw new Error('fichier binaire manquant'); return b; }
    return x;
  });
}

/** Assemble le fichier de sauvegarde */
export function packBackup(entries: Entry[], prefs: Record<string, string>, app: string, created = new Date().toISOString()): Blob {
  const blobs: Blob[] = [], list = entries.map(e => ({s: e.store, k: e.key, v: encodeValue(e.value, blobs)}));
  const head: Header = {format: FORMAT, version: 1, app, created, entries: list, blobs: blobs.map(b => ({size: b.size, type: b.type})), prefs};
  const bytes = new TextEncoder().encode(JSON.stringify(head)), len = new Uint8Array(4); new DataView(len.buffer).setUint32(0, bytes.length);
  return new Blob([MAGIC, len, bytes, ...blobs], {type: 'application/octet-stream'});
}

export interface Opened { header: Header; entries: Entry[]; prefs: Record<string, string> }
/** Relit un fichier de sauvegarde en le validant : format, tailles, noms de magasins, préférences « cms: ». Les valeurs binaires sont des tranches du fichier. */
export async function openBackup(file: Blob): Promise<Opened> {
  const bad = (m: string) => new Error('Ce n\'est pas une sauvegarde de City Map Studio (' + m + ').');
  const m = MAGIC.length;
  if (file.size < m + 4 || (await file.slice(0, m).text()) !== MAGIC) throw bad('signature absente');
  const n = new DataView(await file.slice(m, m + 4).arrayBuffer()).getUint32(0);
  if (n > HEADER_MAX || m + 4 + n > file.size) throw bad('en-tête incohérent');
  let h: Header; try { h = JSON.parse(await file.slice(m + 4, m + 4 + n).text()); } catch { throw bad('en-tête illisible'); }
  if (!h || h.format !== FORMAT || h.version !== 1 || !Array.isArray(h.entries) || !Array.isArray(h.blobs) || typeof h.prefs !== 'object' || h.prefs === null) throw bad('format inconnu');
  let off = m + 4 + n; const slices: Blob[] = [];
  for (const b of h.blobs) { if (!Number.isFinite(b?.size) || b.size < 0 || off + b.size > file.size) throw bad('fichier tronqué'); slices.push(file.slice(off, off + b.size, typeof b.type === 'string' ? b.type : '')); off += b.size; }
  const entries: Entry[] = [];
  for (const e of h.entries) {
    if (!e || !STORE_NAMES.includes(e.s) || typeof e.k !== 'string' || typeof e.v !== 'string') throw bad('enregistrement invalide');
    entries.push({store: e.s, key: e.k, value: decodeValue(e.v, i => slices[i] ?? null)});
  }
  const prefs: Record<string, string> = {};
  for (const [k, v] of Object.entries(h.prefs)) if (/^cms:[\w:.-]{1,60}$/.test(k) && typeof v === 'string' && v.length <= PREF_MAX) prefs[k] = v;
  return {header: h, entries, prefs};
}
/** Catégories présentes dans une sauvegarde ouverte, avec leur effectif */
export function summarize(o: Pick<Opened, 'entries' | 'prefs'>): Record<CatId, number> {
  const out: Record<CatId, number> = {posters: 0, series: 0, recipes: 0, images: 0, maps: 0, prefs: Object.keys(o.prefs).length};
  for (const e of o.entries) { if (e.store === 'history' || e.store === 'mapblobs') continue; out[catOf(e.store, e.key)]++; }
  return out;
}
/** Nom du fichier de sauvegarde : date du jour */
export const backupName = (d = new Date(), cat?: CatId): string => `city-map-studio-${cat ?? 'sauvegarde'}-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.cmsbak`;
