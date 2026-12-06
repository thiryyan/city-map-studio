/* City Map Studio — Affiches enregistrées (#118, une affiche par enregistrement : #125) et historique (#16).
 * Chaque affiche est un enregistrement {id, name, savedAt, updatedAt, thumbnail?, doc} du magasin « documents », clé = son
 * identifiant (crypto.randomUUID()) ; son historique est dans « history », même clé. L'affiche en cours est désignée par la
 * préférence cms:currentId : elle se modifie comme les autres (une seule écriture à la fois, celle de l'affiche en cours).
 * Mes affiches = toutes les affiches nommées ; l'affiche en cours, tant qu'elle n'a pas de nom, n'y figure pas.
 * Lecture au démarrage (loadStorage, avant boot) ; enregistrement différé à chaque « state:saved » (après 300 ms de calme)
 * et immédiat à chaque étape figée (« state:commit », src/core/doc/history.ts) ; historique enregistré à chaque
 * « history:changed ». Les écritures sont asynchrones ; un miroir synchrone (affiches lues ou écrites) sert à Mes affiches et à
 * la façade de test. Sans IndexedDB : la visite fonctionne, rien n'est gardé. */
import {parseDoc} from '../core/doc/poster-doc.js';
import {defaultDoc, type PosterDoc} from '../core/doc/schema.js';
import {doc, ui} from '../core/doc/state.js';
import {hist, histSnap, trimHistory} from '../core/doc/history.js';
import {emit, on} from '../core/events.js';
import {prefKey} from '../core/prefs.js';
import {dbDelete, dbGet, dbGetAll, dbPut} from './db.js';
import {migrateLegacy} from './migrate.js';
import {newId} from './migrate-db.js';

/** Affiche enregistrée */
interface PosterRecord { id: string; name: string; savedAt: string; updatedAt: string; /** Date de mise à la corbeille : l'affiche n'est plus dans Mes affiches */ deletedAt?: string; thumbnail?: string; doc: PosterDoc; /** Affiche telle qu'à son dernier enregistrement explicite : l'affiche en cours suit les modifications, celle-ci non */ savedDoc?: PosterDoc }
/** Historique enregistré : instantanés (JSON) du document de l'affiche */
type HistRec = {id?: string; cur: string; past: string[]; future: string[]};
const SAVES_MAX = 100;
/** Corbeille : une affiche supprimée y reste ce nombre de jours (hors limite de Mes affiches), puis disparaît d'elle-même */
const TRASH_DAYS = 30;
const records = new Map<string, PosterRecord>();   // miroir de « documents »
let currentId = '', ready = false, histT = 0, saveT = 0;
/** Série ouverte (#127) : tant qu'elle l'est, le document en cours est une affiche de la Série ; l'affiche courante de l'utilisateur n'est
 *  ni écrasée ni enregistrée (la Série s'enregistre elle-même, src/storage/series.ts) et l'historique est rangé sous « series:<id> » */
let slot = '';

const readPref = (): string => { try { return localStorage.getItem(prefKey('currentId')) || ''; } catch { return ''; } };
const writePref = (id: string) => { try { localStorage.setItem(prefKey('currentId'), id); } catch { /* sans localStorage */ } };
const isRecord = (r: unknown): r is PosterRecord => !!r && typeof r === 'object' && typeof (r as PosterRecord).id === 'string' && typeof (r as PosterRecord).doc === 'object';

/** Ouvre le stockage, migre les données d'avant, relit les affiches et l'historique de l'affiche en cours */
async function loadStorage(): Promise<{doc: PosterDoc | null; history: HistRec | null}> {
  let current: PosterDoc | null = null, history: HistRec | null = null;
  try { await migrateLegacy(); } catch (e) { /* les données restent en place */ }
  try {
    for (const r of await dbGetAll<PosterRecord>('documents')) if (isRecord(r)) records.set(r.id, r);
    await purgeExpired();
    // Affiche en cours : celle de la préférence ; à défaut (préférence perdue), l'enregistrement le plus récent
    const pref = readPref(), latest = [...records.values()].filter(r => !r.deletedAt).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
    const prefRec = pref ? records.get(pref) : undefined, rec = (prefRec && !prefRec.deletedAt && prefRec) || latest;
    if (rec) { try { current = parseDoc(rec.doc); currentId = rec.id; writePref(rec.id); } catch { current = null; } }
  } catch (e) { current = null; }
  if (!currentId) { currentId = newId(); writePref(currentId); }   // première visite : affiche neuve, enregistrée à la première modification
  if (currentId) { try { const h = await dbGet<HistRec>('history', currentId); if (h && typeof h.cur === 'string' && Array.isArray(h.past) && Array.isArray(h.future)) history = h; } catch (e) { /* sans historique */ } }
  ready = true;
  return {doc: current, history};
}
/** Affiche en cours : identifiant, enregistrement (créé au premier enregistrement) */
const currentIdOf = () => currentId;
const currentRecord = (): PosterRecord | undefined => records.get(currentId);

/** Enregistre l'affiche en cours (une seule écriture : son enregistrement) */
function saveCurrent(){
  if (!ready || slot) return;
  const now = new Date().toISOString(), prev = records.get(currentId);
  const rec: PosterRecord = {id: currentId, name: prev?.name ?? '', savedAt: prev?.savedAt ?? now, updatedAt: now, ...(prev?.thumbnail ? {thumbnail: prev.thumbnail} : {}), ...(prev?.savedDoc ? {savedDoc: prev.savedDoc} : {}), doc: JSON.parse(JSON.stringify(doc))};
  records.set(currentId, rec);
  dbPut('documents', currentId, rec).catch(() => {});
}
/** Enregistrement différé de l'affiche en cours (300 ms de calme) ; inactif pendant une comparaison */
function saveState(){ if (ui.comparing) return; clearTimeout(saveT); saveT = setTimeout(() => { emit('state:saved'); }, 300) as unknown as number; }
/** Annule l'enregistrement différé en attente (l'appelant fige l'étape tout de suite) */
function cancelSave(){ clearTimeout(saveT); }

// ---------- Mes affiches ----------
/** Affiches nommées, la plus récemment modifiée en tête */
const savedPosters = (): PosterRecord[] => [...records.values()].filter(r => r.name && !r.deletedAt).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
/** Affiches de la corbeille, la plus récemment supprimée en tête */
const trashedPosters = (): PosterRecord[] => [...records.values()].filter(r => r.deletedAt).sort((a, b) => (b.deletedAt || '').localeCompare(a.deletedAt || ''));
/** Jours restants avant la disparition d'une affiche de la corbeille */
const trashDaysLeft = (r: PosterRecord, now = Date.now()) => Math.max(0, Math.ceil(TRASH_DAYS - (now - Date.parse(r.deletedAt || '')) / 86400000));
const posterById = (id: string): PosterRecord | undefined => records.get(id);
/** Ajoute ou remplace une affiche (une seule écriture) ; lève une erreur si le stockage refuse */
async function putPoster(rec: PosterRecord){
  const prev = records.get(rec.id); records.set(rec.id, rec);
  try { await dbPut('documents', rec.id, rec); } catch (e) { if (prev) records.set(rec.id, prev); else records.delete(rec.id); throw e; }
}
/** Supprime une affiche et son historique */
async function deletePoster(id: string){
  const prev = records.get(id); records.delete(id);
  try { await dbDelete('documents', id); await dbDelete('history', id).catch(() => {}); } catch (e) { if (prev) records.set(id, prev); throw e; }
}
/** Met une affiche à la corbeille. L'affiche en cours reste ouverte, sans nom ; la corbeille en garde une copie telle qu'enregistrée. */
async function trashPoster(id: string): Promise<string> {
  const r = records.get(id); if (!r || r.deletedAt) return '';
  const now = new Date().toISOString();
  if (id === currentId) {
    saveCurrent();
    const cur = records.get(id)!;
    const tid = newId();
    await putPoster({id: tid, name: cur.name, savedAt: cur.savedAt, updatedAt: cur.updatedAt, deletedAt: now, ...(cur.thumbnail ? {thumbnail: cur.thumbnail} : {}), doc: JSON.parse(JSON.stringify(cur.savedDoc ?? cur.doc))});
    const {savedDoc, ...unsaved} = cur; void savedDoc;
    await putPoster({...unsaved, name: ''});
    return tid;
  }
  await putPoster({...r, deletedAt: now});
  return id;
}
/** Sort une affiche de la corbeille : elle revient dans Mes affiches (sous un nom libre) */
async function untrashPoster(id: string, name: string){
  const r = records.get(id); if (!r || !r.deletedAt) return;
  const {deletedAt, ...rest} = r; void deletedAt;
  await putPoster({...rest, name});
}
/** Supprime pour de bon une affiche de la corbeille, ou toute la corbeille */
async function emptyTrash(id?: string){
  for (const r of trashedPosters()) if (!id || r.id === id) await deletePoster(r.id);
}
/** Supprime de la corbeille les affiches de plus de TRASH_DAYS jours */
async function purgeExpired(){
  for (const r of trashedPosters()) if (trashDaysLeft(r) <= 0) await deletePoster(r.id).catch(() => {});
}
/** Remplace le contenu d'une affiche de Mes affiches par un document venu d'un fichier (version enregistrée comprise) ; son historique, qui
 *  ne correspond plus, est abandonné. Pour l'affiche en cours, l'appelant applique aussi le document à l'écran. */
async function overwritePoster(id: string, patch: {name: string; doc: PosterDoc; thumbnail?: string}){
  const r = records.get(id); if (!r) return;
  await putPoster({...r, name: patch.name, updatedAt: new Date().toISOString(), ...(patch.thumbnail ? {thumbnail: patch.thumbnail} : {}), doc: JSON.parse(JSON.stringify(patch.doc)), savedDoc: JSON.parse(JSON.stringify(patch.doc))});
  if (id !== currentId) await dbDelete('history', id).catch(() => {});
}
/** Renomme une affiche (le nom est choisi libre par l'appelant) */
async function renamePoster(id: string, name: string){
  const r = records.get(id); if (!r) return;
  await putPoster({...r, name});
}
/** Copie d'une affiche de Mes affiches, sous un nouveau nom ; l'affiche en cours ne change pas (la copie de l'affiche ouverte part de son état actuel) */
async function duplicatePoster(id: string, name: string, thumbnail: string){
  if (id === currentId) saveCurrent();
  const r = records.get(id); if (!r) return;
  const now = new Date().toISOString(), copy = JSON.parse(JSON.stringify(r.doc));
  await putPoster({id: newId(), name, savedAt: now, updatedAt: now, ...(thumbnail || r.thumbnail ? {thumbnail: thumbnail || r.thumbnail} : {}), doc: copy, savedDoc: JSON.parse(JSON.stringify(copy))});
}
/** L'affiche ouverte a-t-elle des modifications non enregistrées ? (comparée à sa dernière version enregistrée ; sans version de référence : non) */
function isDirty(){
  const r = records.get(currentId);
  return !!(r?.name && r.savedDoc && JSON.stringify(doc) !== JSON.stringify(r.savedDoc));
}
/** Dernière version enregistrée de l'affiche ouverte, ou null */
const savedVersion = (): PosterDoc | null => { const r = records.get(currentId); try { return r?.name && r.savedDoc ? parseDoc(r.savedDoc) : null; } catch { return null; } };
/** Nomme l'affiche en cours (elle entre dans Mes affiches) ; `thumbnail` : vignette */
async function nameCurrent(name: string, thumbnail: string){
  saveCurrent();
  const rec = records.get(currentId)!; await putPoster({...rec, name, ...(thumbnail ? {thumbnail} : {}), savedDoc: JSON.parse(JSON.stringify(doc))});
}
/** Copie de l'affiche en cours sous un autre nom, désormais l'affiche en cours ; l'historique suit la copie */
async function copyCurrentAs(name: string, thumbnail: string){
  saveCurrent(); flushHistory();
  // L'affiche quittée retrouve son état d'enregistrement : sans cela, la copie et l'original auraient le même contenu
  const prev = records.get(currentId);
  if (prev?.name && prev.savedDoc) { await putPoster({...prev, doc: prev.savedDoc}); await dbDelete('history', prev.id).catch(() => {}); }
  const now = new Date().toISOString(), id = newId();
  const h = histRecord(id); await putPoster({id, name, savedAt: now, updatedAt: now, ...(thumbnail ? {thumbnail} : {}), doc: JSON.parse(JSON.stringify(doc)), savedDoc: JSON.parse(JSON.stringify(doc))});
  await dbPut('history', id, h).catch(() => {});
  currentId = id; writePref(id);
}
/** État d'avant un remplacement : de quoi le défaire (affiche remplacée, affiche en cours quittée, leurs historiques) */
interface ReplaceUndo { target: PosterRecord; targetHist: HistRec | null; old?: PosterRecord; oldHist: HistRec | null; currentBefore: string }
const readHist = async (id: string): Promise<HistRec | null> => { try { const h = await dbGet<HistRec>('history', id); return h && typeof h.cur === 'string' && Array.isArray(h.past) && Array.isArray(h.future) ? h : null; } catch { return null; } };
/** Remplace l'affiche nommée `id` par l'affiche en cours (document et historique) ; elle devient l'affiche en cours. L'ancienne
 *  affiche en cours, si elle n'avait pas de nom, est supprimée ; si elle en avait un, elle retrouve son dernier enregistrement (ses
 *  modifications sont dans l'affiche remplacée). Renvoie de quoi défaire le remplacement. */
async function replacePosterWithCurrent(id: string, thumbnail: string, name = ''): Promise<ReplaceUndo | null> {
  const target = records.get(id); if (!target) return null;
  saveCurrent(); flushHistory();
  const old = records.get(currentId), h = histRecord(id), now = new Date().toISOString();
  const undo: ReplaceUndo = {target: JSON.parse(JSON.stringify(target)), targetHist: await readHist(id), ...(old ? {old: JSON.parse(JSON.stringify(old))} : {}), oldHist: old && old.id !== id ? histRecord(old.id) : null, currentBefore: currentId};
  await putPoster({...target, ...(name ? {name} : {}), updatedAt: now, ...(thumbnail ? {thumbnail} : {}), doc: JSON.parse(JSON.stringify(doc)), savedDoc: JSON.parse(JSON.stringify(doc))});
  await dbPut('history', id, h).catch(() => {});
  if (old && old.id !== id) {
    if (!old.name) await deletePoster(old.id).catch(() => {});
    else if (old.savedDoc) { await putPoster({...old, doc: old.savedDoc}); await dbPut('history', old.id, {id: old.id, cur: JSON.stringify(old.savedDoc), past: [], future: []}).catch(() => {}); }
  }
  currentId = id; writePref(id);
  return undo;
}
/** Défait un remplacement : l'affiche remplacée et l'affiche quittée retrouvent leur état, cette dernière redevient l'affiche en cours.
 *  Renvoie son document et son historique. */
async function undoReplace(u: ReplaceUndo): Promise<{doc: PosterDoc; history: HistRec | null} | null> {
  await putPoster(u.target);
  if (u.targetHist) await dbPut('history', u.target.id, u.targetHist).catch(() => {}); else await dbDelete('history', u.target.id).catch(() => {});
  if (u.old) { await putPoster(u.old); if (u.oldHist) await dbPut('history', u.old.id, u.oldHist).catch(() => {}); }
  const back = records.get(u.currentBefore); if (!back) return null;
  currentId = back.id; writePref(back.id);
  try { return {doc: parseDoc(back.doc), history: await readHist(back.id)}; } catch { return null; }
}
/** Reprend l'affiche `id` à la place de l'affiche en cours : celle-ci est enregistrée (avec son historique) ; si elle n'a pas
 *  de nom, elle reçoit `leaveName` et entre dans Mes affiches, sauf si elle est restée telle qu'à la création (supprimée).
 *  Renvoie le document et l'historique de l'affiche reprise. */
async function openPoster(id: string, leaveName: string): Promise<{doc: PosterDoc; history: HistRec | null} | null> {
  const target = records.get(id); if (!target || id === currentId) return null;
  const opened = parseDoc(target.doc);
  saveCurrent(); flushHistory();
  const old = records.get(currentId);
  if (old && !old.name) {
    if (JSON.stringify(old.doc) === JSON.stringify(defaultDoc())) { await deletePoster(old.id).catch(() => {}); }
    else await putPoster({...old, name: leaveName.slice(0, 80) || 'Sans titre'}).catch(() => {});
  }
  currentId = id; writePref(id);
  let history: HistRec | null = null;
  try { const h = await dbGet<HistRec>('history', id); if (h && typeof h.cur === 'string' && Array.isArray(h.past) && Array.isArray(h.future)) history = h; } catch { /* sans historique */ }
  return {doc: opened, history};
}
// ---------- Historique de l'affiche en cours ----------
const histRecord = (id = currentId): HistRec => ({id, cur: hist.cur || histSnap(), past: hist.past, future: hist.future});
/** Historique de l'affiche en cours, enregistré peu après chaque changement des piles */
function saveHistory(){
  clearTimeout(histT);
  histT = setTimeout(flushHistory, 400) as unknown as number;
}
function flushHistory(){
  clearTimeout(histT);
  if (slot) { if (hist.cur) { trimHistory(); dbPut('history', `series:${slot}`, histRecord(`series:${slot}`)).catch(() => {}); } return; }
  if (ready && currentId && hist.cur) { trimHistory(); dbPut('history', currentId, histRecord()).catch(() => {}); }
}
/** Historique relu, s'il correspond à l'affiche relue (sinon il est abandonné) */
function adoptHistory(h: HistRec | null){
  if (!h || h.cur !== histSnap()) return false;
  hist.past = h.past.slice(-50); hist.future = h.future.slice(-50); hist.cur = h.cur;
  return true;
}
/** Reprend l'historique de l'affiche qui vient de remplacer le document : le sien s'il correspond, sinon une page blanche */
function swapHistory(h: HistRec | null){
  hist.past = []; hist.future = []; hist.cur = histSnap(); hist.quietUntil = Date.now() + 2500;
  return adoptHistory(h) && (hist.past.length > 0 || hist.future.length > 0);
}
on('state:saved', saveCurrent);
on('state:save', saveState);
on('state:commit', () => { cancelSave(); saveCurrent(); });
on('history:changed', saveHistory);

// ---------- Série ouverte (#127) ----------
/** Entre dans une Série (`id`) ou en sort (''), après avoir enregistré l'affiche courante et son historique */
function setSeriesSlot(id: string){ if (id && !slot) { saveCurrent(); flushHistory(); } else if (slot) flushHistory(); slot = id; }
/** Historique rangé pour une Série, s'il existe */
async function seriesHistory(id: string): Promise<HistRec | null> {
  try { const h = await dbGet<HistRec>('history', `series:${id}`); return h && typeof h.cur === 'string' && Array.isArray(h.past) && Array.isArray(h.future) ? h : null; } catch { return null; }
}
/** Affiche courante de l'utilisateur et son historique, à reprendre en quittant une Série */
async function currentPoster(): Promise<{doc: PosterDoc; history: HistRec | null} | null> {
  const r = records.get(currentId); if (!r) return null;
  let history: HistRec | null = null;
  try { const h = await dbGet<HistRec>('history', currentId); if (h && typeof h.cur === 'string' && Array.isArray(h.past) && Array.isArray(h.future)) history = h; } catch { /* sans historique */ }
  try { return {doc: parseDoc(r.doc), history}; } catch { return null; }
}
const inSeries = () => slot;

/** Façade de test : dernier document enregistré de l'affiche en cours (JSON) */
const savedCurrent = (): string | null => { const r = records.get(currentId); return r ? JSON.stringify(r.doc) : null; };
/** Façade de test : affiches nommées */
const savedList = (): PosterRecord[] => savedPosters();

export {overwritePoster, trashedPosters, trashDaysLeft, trashPoster, untrashPoster, emptyTrash, renamePoster, duplicatePoster, isDirty, savedVersion, undoReplace, TRASH_DAYS, currentPoster, inSeries, seriesHistory, setSeriesSlot, adoptHistory, cancelSave, copyCurrentAs, currentIdOf, currentRecord, deletePoster, flushHistory, loadStorage, nameCurrent, openPoster, posterById, putPoster, replacePosterWithCurrent, saveCurrent, savedCurrent, savedList, savedPosters, SAVES_MAX, saveState, swapHistory};
export type {HistRec, PosterRecord, ReplaceUndo};
