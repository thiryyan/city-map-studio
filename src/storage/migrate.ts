/* City Map Studio — Reprise des données d'avant le #118 (clés localStorage « cms3.* », base « cms3 »).
 * Seulement si ces données ont changé depuis la dernière reprise (src/core/prefs.ts : legacyChanged) :
 * 1. affiche en cours (cms3.affiche) et Mes affiches (cms3.saves) converties en PosterDoc v2, un enregistrement par affiche
 *    dans « documents » (#125) ; l'affiche en cours reçoit un nom vide et l'identifiant cms:currentId ;
 *    les préférences ont déjà été reprises sous « cms:* » au chargement ;
 * 2. images de l'ancienne base « cms3 » recopiées dans « images » (celles qui manquent).
 * 3. une fois l'affiche et Mes affiches écrites et les images recopiées, les clés cms3.* et la base cms3 sont effacées.
 *    Depuis 2.1.0, il n'y a plus de copie brute (le magasin « legacy » est supprimé). Sans IndexedDB, rien n'est effacé.
 * Les données de la version classique (cityMapStudio.*) ne sont jamais lues ni modifiées. */
import {LEGACY, LEGACY_MARK, legacyChanged} from '../core/prefs.js';
import {parseDoc} from '../core/doc/poster-doc.js';
import {prefKey} from '../core/prefs.js';
import {dbGet, dbPut, idb} from './db.js';
import {newId} from './migrate-db.js';

const LEGACY_DOC = LEGACY + 'affiche', LEGACY_SAVES = LEGACY + 'saves', OLD_DB = 'cms3';

async function migrateLegacy(): Promise<void> {
  let keys: string[] = [];
  try { keys = Object.keys(localStorage).filter(k => k.startsWith(LEGACY)); } catch (e) {}
  const items: Record<string, string | null> = {};
  for (const k of keys) items[k] = localStorage.getItem(k);
  if (legacyChanged && keys.length) {
    const at = new Date().toISOString();
    await dbGet('documents', '-');   // lève si IndexedDB est indisponible : rien n'est alors effacé
    if (items[LEGACY_DOC]) {
      try {
        const id = newId();
        await dbPut('documents', id, {id, name: '', savedAt: at, updatedAt: at, doc: parseDoc(JSON.parse(items[LEGACY_DOC]!))});
        try { localStorage.setItem(prefKey('currentId'), id); } catch (e) {}
      } catch (e) {}
    }
    if (items[LEGACY_SAVES]) {
      try {
        const list = JSON.parse(items[LEGACY_SAVES]!);
        for (const sv of Array.isArray(list) ? list : []) {
          try {
            const savedAt = Number.isFinite(Date.parse(sv.savedAt)) ? new Date(sv.savedAt).toISOString() : at;
            const id = typeof sv.id === 'string' && /^[a-z0-9]{6,24}$/.test(sv.id) ? sv.id : newId();
            await dbPut('documents', id, {id, name: String(sv.name || 'Sans titre').slice(0, 80), savedAt, updatedAt: savedAt,
              ...(typeof sv.thumb === 'string' ? {thumbnail: sv.thumb} : {}), doc: parseDoc(sv.state)});
          } catch (e) {}
        }
      } catch (e) {}
    }
  }
  const oldDb = await copyOldImages();
  await eraseLegacy(keys, oldDb);
}

/** Effacement des données d'avant le #118 : clés cms3.* (après l'écriture des affiches), base cms3 seulement après la recopie de
 *  ses images. Toute erreur laisse les données en place. */
async function eraseLegacy(keys: string[], oldDb: boolean){
  for (const k of keys) localStorage.removeItem(k);
  if (keys.length) localStorage.removeItem(LEGACY_MARK);
  if (oldDb) await new Promise<void>(res => { try { const rq = indexedDB.deleteDatabase(OLD_DB); rq.onsuccess = rq.onerror = rq.onblocked = () => res(); } catch (e) { res(); } });
}

/** Images de la base « cms3 » (avant le #118) qui manquent recopiées ; renvoie vrai si la base existe et a été lue en entier */
async function copyOldImages(): Promise<boolean> {
  const exists = typeof indexedDB.databases === 'function'
    ? (await indexedDB.databases().catch(() => [])).some(d => d.name === OLD_DB) : false;
  if (exists) {
    const recs = await new Promise<[IDBValidKey, unknown][]>(res => {
      try {
        const rq = indexedDB.open(OLD_DB);
        rq.onsuccess = () => {
          const d = rq.result; if (!d.objectStoreNames.contains('images')) { d.close(); res([]); return; }
          const out: [IDBValidKey, unknown][] = [], cur = d.transaction('images').objectStore('images').openCursor();
          cur.onsuccess = () => { const c = cur.result; if (c) { out.push([c.key, c.value]); c.continue(); } else { d.close(); res(out); } };
          cur.onerror = () => { d.close(); res(out); };
        };
        rq.onerror = () => res([]);
      } catch (e) { res([]); }
    });
    for (const [k, v] of recs) if (!(await dbGet('images', String(k)))) await idb('images', 'readwrite', s => { s.put(v, k); });
  }
  return exists;
}

export {migrateLegacy};
