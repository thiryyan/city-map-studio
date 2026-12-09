/* City Map Studio — « Mes cartes hors ligne » (#203) : enregistrer la carte de l'affiche dans un fichier de l'appareil et la recharger sans réseau.
 *   Objets    : GeoJSON des objets de la zone (src/core/offline/omt-geojson.ts), relu par le moteur Fichier.
 *   Tuiles    : archive PMTiles des tuiles vectorielles (zooms 10 à 14), relue par le moteur Vectoriel GPU sans réseau (src/map/offline-source.ts).
 * Toute carte importée dans le moteur Fichier est aussi gardée dans la bibliothèque (IndexedDB) et rechargée à la demande ; chaque carte
 * se télécharge, se partage, se renomme et se supprime. Aucune donnée n'est envoyée : l'enregistrement lit les tuiles déjà autorisées par l'accord aux services. */
import {signal} from '@preact/signals';
import {bboxKm, clampBbox, estimatePack, type Bbox} from '../core/offline/tiles.js';
import {parseMapMeta} from '../core/offline/omt-geojson.js';
import {placesFromElements, placesFromText, type PlaceRef} from '../core/offline/places.js';
import {PmReader} from '../core/offline/pmtiles.js';
import {viewBounds} from '../core/geo/geo.js';
import {toast} from '../core/dom.js';
import {prefKey} from '../core/prefs.js';
import {mapsRev, versionInfo} from '../core/ui-signals.js';
import {doc, ui} from '../core/doc/state.js';
import {renderMap} from '../core/port.js';
import {needConsent} from '../services/consent.js';
import {getBlob, getMap, isPersistent, listMaps, newMapId, putMap, quotaMessage, removeMap, renameMap, sweep, usage, type MapKind, type MapRecord} from '../storage/offline-maps.js';
import {loadMaplibre, mlRestyle} from '../map/engines.js';
import {osmData} from '../map/map-state.js';
import {downloadPack, forgetPartial, hasPartial, PackError} from '../core/offline/pack-download.js';
import {windowCount} from '../core/offline/windows.js';
import {ExtractError, extractObjects} from '../map/offline-extract.js';
import {activePack, packActive, setActivePack} from '../map/offline-source.js';
import {forgetReader, readerOf} from '../map/offline-protocol.js';
import {importText} from './export.js';

const LAST_KEY = prefKey('lastMap'), IMPORT_MAX = 150 * 1024 * 1024;
// ---------- État lu par l'interface (src/ui/offline-maps.tsx) ----------
export const maps = signal<MapRecord[]>([]);
export const activeMapId = signal('');
export const storageUse = signal<{used: number; quota: number} | null>(null);
export const persistent = signal(true);
/** Formulaire « Enregistrer cette zone » : null tant qu'il est fermé */
export interface Draft { name: string; objects: boolean; tiles: boolean; bbox: Bbox; km: {w: number; h: number}; tileCount: number; tileBytes: number; level: 'ok' | 'warn' | 'refuse'; why: string; windows: number; resume: boolean }
export const draft = signal<Draft | null>(null);
/** Travail en cours : texte, avancement (done / total), reprise possible après un échec */
export const job = signal<{phase: 'idle' | 'running' | 'failed'; text: string; done: number; total: number}>({phase: 'idle', text: '', done: 0, total: 0});
let abort: AbortController | null = null;

const slug = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'carte';
const readPref = () => { try { return localStorage.getItem(LAST_KEY) || ''; } catch { return ''; } };
const writePref = (id: string) => { try { if (id) localStorage.setItem(LAST_KEY, id); else localStorage.removeItem(LAST_KEY); } catch { /* sans localStorage */ } };

/** Liste, espace utilisé et carte GPU activée relus */
export async function refreshMaps(): Promise<void> {
  maps.value = await listMaps(); mapsRev.value++; persistent.value = isPersistent(); storageUse.value = await usage(); activeMapId.value = activePack()?.id ?? '';
}
/** Au démarrage : fichiers orphelins retirés, carte GPU activée vérifiée (son archive doit exister), liste lue */
export async function initOfflineMaps(): Promise<void> {
  await sweep().catch(() => 0);
  const a = activePack(); if (a && !(await getMap(a.id))?.tiles) setActivePack(null);
  await refreshMaps();
}

// ---------- Zone et formulaire d'enregistrement ----------
/** Zone enregistrée : le cadre de la carte (tournée ou en perspective comprise) et une marge de 15 % ; null s'il n'y a pas de carte à enregistrer */
export function currentZone(): Bbox | null {
  const s = ui.slotCss; if (doc.kind === 'illustration' || !(s.w > 0) || !(s.h > 0)) return null;
  return clampBbox(viewBounds(doc.places, s.h / s.w, 0.15));
}
/** Ouvre le formulaire : zone, nom proposé, estimations */
export function openSave(): void {
  const bbox = currentZone();
  if (!bbox) { toast('Ouvrez une affiche avec une carte pour enregistrer sa zone.', true); return; }
  const est = estimatePack(bbox), win = windowCount(bbox), name = (doc.texts.title || doc.places.markerLabel || '').trim().slice(0, 80) || 'Ma carte';
  draft.value = {name, objects: true, tiles: true, bbox, km: bboxKm(bbox), tileCount: est.tiles, tileBytes: est.bytes, level: est.level, why: est.why, windows: win, resume: hasPartial(bbox)};
}
export const closeSave = (): void => { if (job.value.phase !== 'running') { draft.value = null; job.value = {phase: 'idle', text: '', done: 0, total: 0}; } };
export const patchDraft = (p: Partial<Pick<Draft, 'name' | 'objects' | 'tiles'>>): void => { if (draft.value) draft.value = {...draft.value, ...p}; };
/** Ce que le formulaire permet d'enregistrer : au moins un des deux fichiers, et chacun dans ses limites */
export const canSave = (d: Draft): boolean => (d.objects && d.windows > 0) || (d.tiles && d.level !== 'refuse');

/** Lance l'enregistrement des fichiers cochés ; l'accord aux services tiers est demandé d'abord (sauf avec une carte hors ligne activée) */
export async function runSave(): Promise<void> {
  const d = draft.value; if (!d || job.value.phase === 'running') return;
  const wantObjects = d.objects && d.windows > 0, wantTiles = d.tiles && d.level !== 'refuse';
  if (!wantObjects && !wantTiles) return;
  if ((wantTiles || !packActive()) && !needConsent(() => { void runSave(); })) return;
  abort = new AbortController(); const sig = abort.signal;
  const rec: MapRecord = {id: newMapId(), name: d.name.trim() || 'Ma carte', savedAt: new Date().toISOString(), bbox: [d.bbox.w, d.bbox.s, d.bbox.e, d.bbox.n], source: 'OpenFreeMap (OpenMapTiles)'};
  const blobs: Partial<Record<MapKind, Blob>> = {};
  const set = (text: string, done = 0, total = 0) => { job.value = {phase: 'running', text, done, total}; };
  try {
    set('Préparation de la carte…');
    if (d.windows > 0) {   // objets de la zone : fichier gardé si demandé ; sinon seuls les noms de lieux servent (recherche hors ligne)
      try {
        if (!(await loadMaplibre())) throw new ExtractError('La librairie cartographique est introuvable', 'gpu');
        const r = await extractObjects(d.bbox, {name: rec.name, signal: sig, version: versionInfo.value.version, onProgress: (n, t) => set(`${wantObjects ? 'Objets de la carte' : 'Noms des lieux'} : zone ${n} / ${t}`, n, t)});
        rec.places = placesFromText(await r.blob.text());
        if (wantObjects) { blobs.objects = r.blob; rec.objects = {bytes: r.blob.size, count: r.count, format: 'geojson', origin: 'app', file: slug(rec.name) + '.geojson'}; }
      } catch (e) { if (wantObjects || (e instanceof ExtractError && e.code === 'cancelled')) throw e; }
    }
    if (wantTiles) {
      const r = await downloadPack(d.bbox, {name: rec.name, signal: sig, onProgress: p => set(`Tuiles : ${p.done.toLocaleString('fr-FR')} / ${p.total.toLocaleString('fr-FR')} · ${(p.bytes / 1048576).toFixed(1).replace('.', ',')} Mo`, p.done, p.total)});
      blobs.tiles = r.blob; rec.tiles = {bytes: r.bytes, count: r.count, zmin: r.zmin, zmax: r.zmax};
    }
    set('Enregistrement sur l’appareil…');
    const ok = await putMap(rec, blobs);
    if (!ok) toast(quotaMessage(), true);
    await refreshMaps(); draft.value = null; job.value = {phase: 'idle', text: '', done: 0, total: 0};
    toast(`« ${rec.name} » enregistrée${rec.objects ? ' · ' + rec.objects.count.toLocaleString('fr-FR') + ' objets' : ''}${rec.tiles ? ' · ' + rec.tiles.count.toLocaleString('fr-FR') + ' tuiles' : ''}`);
  } catch (e) {
    const cancelled = (e instanceof PackError || e instanceof ExtractError) && e.code === 'cancelled';
    job.value = {phase: cancelled ? 'idle' : 'failed', text: cancelled ? '' : (e as Error).message || 'Échec de l’enregistrement', done: 0, total: 0};
    if (cancelled && draft.value) draft.value = {...draft.value, resume: hasPartial(d.bbox)};
    if (!cancelled) toast(job.value.text, true);
  } finally { abort = null; }
}
export const cancelSave = (): void => { abort?.abort(); };
/** Abandon : les tuiles gardées pour une reprise sont libérées */
export const discardPartial = (): void => { forgetPartial(); if (draft.value) draft.value = {...draft.value, resume: false}; };

// ---------- Rechargement ----------
/** Charge les objets d'une carte de la bibliothèque dans le moteur Fichier */
export async function useObjects(id: string): Promise<boolean> {
  const rec = await getMap(id), blob = rec?.objects ? await getBlob(id, 'objects') : undefined;
  if (!rec || !blob) { toast('Fichier d’objets introuvable : la carte a peut-être été supprimée.', true); await refreshMaps(); return false; }
  try { importText(await blob.text(), rec.name); writePref(id); return true; }
  catch (e) { toast('Carte illisible : ' + (e as Error).message, true); return false; }
}
/** Recharge la dernière carte utilisée quand le moteur Fichier n'a aucune donnée ; false s'il n'y en a pas */
export async function restoreLast(): Promise<boolean> {
  const id = readPref(); if (!id || osmData) return false;
  const rec = await getMap(id); if (!rec?.objects) return false;
  return useObjects(id);
}
/** Empreinte d'un fichier : taille, début et fin (256 Ko chacun) ; assez pour reconnaître un fichier déjà gardé sans le lire en entier */
const fingerprint = async (f: File) => {
  const head = new Uint8Array(await f.slice(0, 262144).arrayBuffer()), tail = new Uint8Array(await f.slice(Math.max(0, f.size - 262144)).arrayBuffer()), size = new TextEncoder().encode(String(f.size));
  const all = new Uint8Array(size.length + head.length + tail.length); all.set(size); all.set(head, size.length); all.set(tail, size.length + head.length);
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', all)), x => x.toString(16).padStart(2, '0')).join('');
};

/** Importe un fichier choisi par l'utilisateur : archive PMTiles (ajoutée à la bibliothèque) ou données de carte (moteur Fichier, puis gardées dans la bibliothèque) */
export async function importAndKeep(f: File): Promise<void> {
  if (f.size > IMPORT_MAX) { toast('Fichier trop lourd (150 Mo au plus).', true); return; }
  if (/\.pmtiles$/i.test(f.name) || await f.slice(0, 7).text() === 'PMTiles') { await importPack(f); return; }
  let text: string, n: number;
  try { text = await f.text(); n = importText(text, f.name); toast(`${n.toLocaleString('fr-FR')} objets importés`); }
  catch (e) { toast('Import impossible : ' + (e as Error).message, true); return; }
  try {
    const hash = await fingerprint(f), known = (await listMaps()).find(m => m.hash === hash && m.objects);
    if (known) { writePref(known.id); return; }
    const t = text.trimStart(); let meta = null;
    if (t.startsWith('{')) { try { meta = parseMapMeta(JSON.parse(t)); } catch { /* fichier déjà accepté par importText */ } }
    const e = osmData?.extent, bbox = meta?.bbox ?? (e ? [e.w, e.s, e.e, e.n] as [number, number, number, number] : null); if (!bbox) return;
    const rec: MapRecord = {id: newMapId(), name: meta?.name || f.name.replace(/\.[^.]+$/, '').slice(0, 120) || 'Carte importée', savedAt: new Date().toISOString(), bbox, hash,
      source: meta?.source || 'Fichier importé', places: placesOfFile(text), objects: {bytes: f.size, count: n, format: t.startsWith('<') ? 'osm' : meta || t.includes('"features"') ? 'geojson' : 'json', origin: meta ? 'app' : 'import', file: f.name}};
    if (!(await putMap(rec, {objects: f}))) toast(quotaMessage(), true);
    writePref(rec.id); await refreshMaps();
  } catch (e) { console.warn('Carte non gardée', e); }
}
/** Noms de lieux d'un fichier importé : JSON OSM, GeoJSON ou .osm (XML) */
function placesOfFile(text: string): PlaceRef[] {
  const t = text.trimStart(); if (!t.startsWith('<')) return placesFromText(t);
  try {
    const out: unknown[] = [];
    new DOMParser().parseFromString(t, 'text/xml').querySelectorAll('osm > node').forEach(n => { const tags: Record<string, string> = {}; n.querySelectorAll(':scope > tag').forEach(x => { tags[x.getAttribute('k') ?? ''] = x.getAttribute('v') ?? ''; }); if (tags.place && tags.name) out.push({type: 'node', lat: +n.getAttribute('lat')!, lon: +n.getAttribute('lon')!, tags}); });
    return placesFromElements(out);
  } catch { return []; }
}
async function importPack(f: File): Promise<void> {
  try {
    const r = await PmReader.open(f), h = r.header, meta = await r.metadata();
    const rec: MapRecord = {id: newMapId(), name: (typeof meta.name === 'string' && meta.name.trim() || f.name.replace(/\.pmtiles$/i, '')).slice(0, 120), savedAt: new Date().toISOString(),
      bbox: [h.minLon, h.minLat, h.maxLon, h.maxLat], source: 'Archive PMTiles importée', tiles: {bytes: f.size, count: h.tiles, zmin: h.minZoom, zmax: h.maxZoom}};
    if (!(await putMap(rec, {tiles: f}))) toast(quotaMessage(), true);
    await refreshMaps(); toast(`Archive « ${rec.name} » ajoutée : activez-la pour la carte GPU hors ligne`);
  } catch (e) { toast('Import impossible : ' + (e as Error).message, true); }
}

// ---------- Carte GPU hors ligne ----------
/** Active l'archive de tuiles d'une carte : le moteur Vectoriel GPU la lit sans réseau */
export async function activatePack(id: string): Promise<boolean> {
  const rec = await getMap(id);
  if (!rec?.tiles) { toast('Archive de tuiles introuvable.', true); return false; }
  forgetReader(id); const r = await readerOf(id);
  if (!r) { toast('Archive de tuiles illisible.', true); return false; }
  setActivePack({id, name: rec.name, bounds: [r.bounds.w, r.bounds.s, r.bounds.e, r.bounds.n], zmin: rec.tiles.zmin, zmax: rec.tiles.zmax});
  activeMapId.value = id; mlRestyle(); renderMap(true);
  toast(`Carte GPU hors ligne : « ${rec.name} » (aucune requête réseau ; la carte reste vide hors de la zone)`);
  return true;
}
export function deactivatePack(): void {
  if (!activePack()) return; setActivePack(null); activeMapId.value = ''; mlRestyle(); renderMap(true);
  toast('Carte GPU : tuiles d’OpenFreeMap (réseau)');
}

// ---------- Fichiers et gestion ----------
const fileNameOf = (r: MapRecord, k: MapKind) => k === 'tiles' ? slug(r.name) + '.pmtiles' : r.objects?.origin === 'import' ? r.objects.file : (r.objects?.file || slug(r.name) + '.geojson');
const mimeOf = (r: MapRecord, k: MapKind) => k === 'tiles' ? 'application/octet-stream' : r.objects?.format === 'osm' ? 'text/xml' : r.objects?.format === 'geojson' ? 'application/geo+json' : 'application/json';
async function fileOf(id: string, k: MapKind): Promise<File | null> {
  const r = await getMap(id), b = r && await getBlob(id, k); if (!r || !b) { toast('Fichier introuvable.', true); return null; }
  return new File([b], fileNameOf(r, k), {type: mimeOf(r, k)});
}
/** Enregistre le fichier dans le dossier de téléchargements de l'appareil (lien local vers un Blob : rien n'est envoyé) */
export async function downloadMap(id: string, k: MapKind): Promise<void> {
  const f = await fileOf(id, k); if (!f) return;
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000); toast(`Fichier « ${f.name} » téléchargé`);
}
/** Le partage système de fichiers existe (Android, iOS) */
export const canShareFiles = (): boolean => { try { return typeof navigator.canShare === 'function' && navigator.canShare({files: [new File(['x'], 'a.json', {type: 'application/json'})]}); } catch { return false; } };
export async function shareMap(id: string, k: MapKind): Promise<void> {
  const f = await fileOf(id, k); if (!f) return;
  try { if (navigator.canShare?.({files: [f]})) await navigator.share({files: [f], title: f.name}); else await downloadMap(id, k); } catch (e) { if ((e as Error).name !== 'AbortError') toast('Partage impossible : ' + (e as Error).message, true); }
}
export async function rename(id: string, name: string): Promise<void> { await renameMap(id, name); await refreshMaps(); }
export async function remove(id: string, kind?: MapKind): Promise<void> {
  if (activePack()?.id === id && (!kind || kind === 'tiles')) deactivatePack();
  forgetReader(id); await removeMap(id, kind); if (!(await getMap(id)) && readPref() === id) writePref('');
  await refreshMaps(); toast(kind ? 'Fichier supprimé' : 'Carte supprimée');
}
