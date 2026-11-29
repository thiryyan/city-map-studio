/* City Map Studio — Base IndexedDB unique (#118) : « city-map-studio », version 2 (#125), quatre magasins.
 *   documents : une affiche par enregistrement {id, name, savedAt, updatedAt, thumbnail?, doc}, clé = identifiant d'affiche
 *               (src/storage/documents.ts) ; l'affiche en cours est désignée par la préférence cms:currentId
 *   images    : illustrations importées, par empreinte SHA-256 (src/storage/illustration-images.ts)
 *   history   : historique annuler / rétablir de chaque affiche, clé = identifiant d'affiche (#16, #125)
 *   legacy    : copie brute des données d'avant : clés cms3.* (avant le #118) et base version 1 (avant le #125)
 * Version 1 → 2 à l'ouverture (onupgradeneeded, src/storage/migrate-db.ts) : copie brute dans « legacy », puis un
 * enregistrement par affiche ; la migration est rejouable (une transaction de mise à niveau avortée laisse la version 1 intacte).
 * Sans IndexedDB (navigation privée stricte, stockage bloqué), chaque appel échoue : les appelants gardent alors les
 * données en mémoire le temps de la visite. */
import {migrateDbV1toV2} from './migrate-db.js';

const DB_NAME = 'city-map-studio', DB_VERSION = 2;
type StoreName = 'documents' | 'images' | 'history' | 'legacy';
const STORES: StoreName[] = ['documents', 'images', 'history', 'legacy'];

let dbP: Promise<IDBDatabase | null> | null = null;
/** Base ouverte (créée à la première visite) ; null si IndexedDB est indisponible */
function openDb(): Promise<IDBDatabase | null> {
  if (dbP) return dbP;
  dbP = new Promise<IDBDatabase | null>(res => {
    try {
      const rq = indexedDB.open(DB_NAME, DB_VERSION);
      rq.onupgradeneeded = e => {
        for (const s of STORES) if (!rq.result.objectStoreNames.contains(s)) rq.result.createObjectStore(s);
        if (e.oldVersion === 1 && rq.transaction) migrateDbV1toV2(rq.transaction);
      };
      rq.onsuccess = () => res(rq.result); rq.onerror = () => res(null); rq.onblocked = () => res(null);
    } catch (e) { res(null); }
  });
  return dbP;
}
/** Requête dans une transaction ; résultat une fois la transaction terminée */
async function idb<T>(store: StoreName, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest | void): Promise<T | undefined> {
  const d = await openDb(); if (!d) throw new Error('IndexedDB indisponible');
  return new Promise((res, rej) => {
    try {
      const tx = d.transaction(store, mode), rq = fn(tx.objectStore(store));
      tx.oncomplete = () => res(rq?.result); tx.onerror = tx.onabort = () => rej(tx.error || new Error('IndexedDB'));
    } catch (e) { rej(e); }
  });
}
const dbGet = <T>(store: StoreName, key: string) => idb<T>(store, 'readonly', s => s.get(key));
const dbGetAll = async <T>(store: StoreName) => (await idb<T[]>(store, 'readonly', s => s.getAll())) || [];
const dbPut = (store: StoreName, key: string, value: unknown) => idb(store, 'readwrite', s => s.put(value, key));
const dbDelete = (store: StoreName, key: string) => idb(store, 'readwrite', s => s.delete(key));
const dbKeys = async (store: StoreName) => (await idb<IDBValidKey[]>(store, 'readonly', s => s.getAllKeys()) || []).map(String);

export {DB_NAME, DB_VERSION, dbDelete, dbGet, dbGetAll, dbKeys, dbPut, idb, openDb};
export type {StoreName};
