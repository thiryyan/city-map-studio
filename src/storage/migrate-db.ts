/* City Map Studio — Migration de la base IndexedDB version 1 → 2 (#125), exécutée dans la transaction de mise à niveau.
 * Version 1 : documents/current (affiche en cours), documents/saves ({list}: Mes affiches), history/current.
 * Version 2 : un enregistrement par affiche dans « documents » (clé = identifiant), un historique par affiche dans « history ».
 * 1. copie brute des trois clés dans « legacy » (clé « db-v1@<date> »), avant toute écriture ;
 * 2. chaque affiche (en cours et de Mes affiches) devient un enregistrement, son document converti en PosterDoc v2 (chaîne de
 *    migrations de src/core/doc/migrations) ; l'affiche en cours reçoit un identifiant neuf et un nom vide, désignée ensuite par
 *    la préférence cms:currentId (posée à la fin de la transaction) ;
 * 3. l'historique de l'affiche en cours (instantanés v1) est converti et rattaché à son identifiant ;
 * 4. les clés de la version 1 sont retirées.
 * Une affiche illisible n'est pas convertie, mais reste dans la copie « legacy ». Rejouable : si la transaction avorte, la base reste
 * en version 1 et la migration reprend à l'ouverture suivante. */
import {parseDoc} from '../core/doc/poster-doc.js';
import {HIST_MAX, trimHistory} from '../core/doc/history.js';
import {prefKey} from '../core/prefs.js';

type V1Save = {id?: unknown; name?: unknown; savedAt?: unknown; state?: unknown; thumb?: unknown};
const newId = () => (globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + Math.random().toString(36).slice(2, 10));
const isoOf = (v: unknown) => { const t = typeof v === 'string' ? Date.parse(v) : NaN; return Number.isFinite(t) ? new Date(t).toISOString() : new Date().toISOString(); };
const THUMB_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/;

/** Instantané v1 (JSON d'un état nu) converti en instantané v2 (JSON d'un document) ; null si illisible */
function snapV2(s: unknown): string | null { try { return JSON.stringify(parseDoc(JSON.parse(String(s)))); } catch { return null; } }

function migrateDbV1toV2(tx: IDBTransaction): void {
  const docs = tx.objectStore('documents'), hist = tx.objectStore('history'), legacy = tx.objectStore('legacy');
  const reads = [docs.get('current'), docs.get('saves'), hist.get('current')];
  let pending = reads.length, currentId = '';
  const done = () => {
    if (--pending) return;
    const [cur, saves, h] = reads.map(r => r.result) as [unknown, {list?: V1Save[]} | undefined, {cur?: string; past?: string[]; future?: string[]} | undefined];
    if (cur === undefined && !saves && !h) return;   // base vide
    const at = new Date().toISOString();
    legacy.put({at, documents: {current: cur, saves}, history: {current: h}}, 'db-v1@' + at);   // copie brute avant toute écriture
    if (cur) {
      try {
        const doc = parseDoc(cur);
        currentId = newId();
        docs.put({id: currentId, name: '', savedAt: at, updatedAt: at, doc}, currentId);
        if (h && typeof h.cur === 'string' && Array.isArray(h.past) && Array.isArray(h.future)) {
          const conv = (a: string[]) => a.map(snapV2).filter((x): x is string => x !== null);
          const rec = {id: currentId, cur: snapV2(h.cur) ?? JSON.stringify(doc), past: conv(h.past).slice(-HIST_MAX), future: conv(h.future).slice(-HIST_MAX)};
          trimHistory(rec); hist.put(rec, currentId);
        }
      } catch { /* affiche illisible : gardée dans « legacy » */ }
    }
    for (const sv of Array.isArray(saves?.list) ? saves!.list! : []) {
      try {
        const doc = parseDoc(sv.state), savedAt = isoOf(sv.savedAt);
        const id = typeof sv.id === 'string' && /^[a-z0-9]{6,24}$/.test(sv.id) ? sv.id : newId();
        const name = typeof sv.name === 'string' && sv.name.trim() ? sv.name.trim().slice(0, 80) : 'Sans titre';
        docs.put({id, name, savedAt, updatedAt: savedAt, ...(typeof sv.thumb === 'string' && THUMB_RE.test(sv.thumb) ? {thumbnail: sv.thumb} : {}), doc}, id);
      } catch { /* affiche illisible : gardée dans « legacy » */ }
    }
    docs.delete('current'); docs.delete('saves'); hist.delete('current');
  };
  for (const r of reads) r.onsuccess = done;
  tx.oncomplete = () => { if (currentId) try { localStorage.setItem(prefKey('currentId'), currentId); } catch { /* sans localStorage : la plus récente fait office d'affiche en cours */ } };
}

export {migrateDbV1toV2, newId};
