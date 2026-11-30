/* City Map Studio — Séries enregistrées (#127) : magasin « series » de la base city-map-studio (DB_VERSION = 3), un enregistrement par
 * Série {id, name, updatedAt, series}. Lecture au démarrage, miroir synchrone pour l'interface, écriture différée (400 ms de calme) pour
 * la Série ouverte. Sans IndexedDB, les Séries restent en mémoire le temps de la visite. L'historique d'une Série est rangé dans le magasin
 * « history » sous la clé « series:<id> » (src/storage/documents.ts). */
import {parseSeries, SERIES_MAX, type Series} from '../core/doc/series.js';
import {dbDelete, dbGetAll, dbPut} from './db.js';

interface SeriesRecord { id: string; name: string; updatedAt: string; series: Series }
const records = new Map<string, SeriesRecord>();
let timer = 0, pendingId = '';

/** Séries relues au démarrage (chacune validée ; celles qui ne le sont pas sont ignorées) */
async function loadSeries(): Promise<void> {
  try {
    for (const r of await dbGetAll<SeriesRecord>('series')) {
      try { const s = parseSeries(r.series); records.set(s.id, {id: s.id, name: s.name, updatedAt: String(r.updatedAt || ''), series: s}); } catch { /* enregistrement inexploitable */ }
    }
  } catch { /* sans IndexedDB */ }
}
/** Séries, la plus récemment modifiée en tête */
const listSeries = (): SeriesRecord[] => [...records.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
const getSeries = (id: string): Series | undefined => records.get(id)?.series;
/** Enregistre tout de suite ; lève une erreur si le stockage refuse (la Série reste en mémoire) */
async function putSeries(s: Series): Promise<void> {
  if (!records.has(s.id) && records.size >= SERIES_MAX) throw new Error(`${SERIES_MAX} Séries au plus : supprimez-en une d'abord`);
  const rec: SeriesRecord = {id: s.id, name: s.name, updatedAt: new Date().toISOString(), series: s};
  records.set(s.id, rec);
  await dbPut('series', s.id, rec);
}
/** Enregistrement différé (la Série ouverte change à chaque geste) */
function putSeriesLater(s: Series): void {
  records.set(s.id, {id: s.id, name: s.name, updatedAt: new Date().toISOString(), series: s});
  pendingId = s.id; clearTimeout(timer);
  timer = setTimeout(() => { const r = records.get(pendingId); if (r) dbPut('series', r.id, r).catch(() => {}); }, 400) as unknown as number;
}
/** Écrit sans attendre la fin du délai (changement d'affiche, sortie de la Série) */
function flushSeries(): void { clearTimeout(timer); const r = records.get(pendingId); if (r) dbPut('series', r.id, r).catch(() => {}); }
async function deleteSeries(id: string): Promise<void> {
  const prev = records.get(id); records.delete(id);
  try { await dbDelete('series', id); await dbDelete('history', `series:${id}`).catch(() => {}); } catch (e) { if (prev) records.set(id, prev); throw e; }
}

export {deleteSeries, flushSeries, getSeries, listSeries, loadSeries, putSeries, putSeriesLater};
export type {SeriesRecord};
