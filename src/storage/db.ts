/* City Map Studio — Base IndexedDB unique (#118) : « city-map-studio », version 6 (2.5.0), sept magasins.
 *   documents : une affiche par enregistrement {id, name, savedAt, updatedAt, deletedAt?, thumbnail?, doc, savedDoc?}, clé = identifiant d'affiche
 *               (src/storage/documents.ts) ; l'affiche en cours est désignée par la préférence cms:currentId
 *   images    : illustrations importées, par empreinte SHA-256 (src/storage/illustration-images.ts)
 *   history   : historique annuler / rétablir de chaque affiche, clé = identifiant d'affiche (#16, #125)
 *   series    : une Série par enregistrement {id, name, updatedAt, series}, clé = identifiant de Série (src/storage/series.ts) ; son historique est
 *               dans « history », sous la clé « series:<id> » (#127)
 *   recipes   : « Mes recettes » de style (#167), un enregistrement par recette {id, name, updatedAt, thumb, recipe} (src/storage/recipes.ts)
 *   maps      : « Mes cartes hors ligne » (#203) : un enregistrement de description par carte {id, name, savedAt, bbox, objects?, tiles?} (src/storage/offline-maps.ts)
 *   mapblobs  : fichiers de ces cartes, clé « <id>:objects » (GeoJSON ou OSM relu par le moteur Fichier) ou « <id>:tiles » (archive PMTiles)
 * Version 5 → 6 (2.5.0) : ajout des magasins « maps » et « mapblobs » (créés par la boucle ci-dessous, aucune donnée à convertir).
 * Version 4 → 5 (2.4.0) : ajout du magasin « recipes » (créé par la boucle ci-dessous, aucune donnée à convertir : un ajout, pas une migration du document).
 * Version 2 → 3 : ajout du magasin « series » (créé par la boucle ci-dessous, aucune donnée à convertir). Version 3 → 4 (2.1.0) : effacement du
 * magasin « legacy » (copies brutes des données d'avant le #118 et de la base version 1). Version 1 → 2 à l'ouverture (onupgradeneeded,
 * src/storage/migrate-db.ts) : un enregistrement par affiche, sans copie brute ; la migration est rejouable (une transaction de mise à niveau
 * avortée laisse la version 1 intacte).
 * Sans IndexedDB (navigation privée stricte, stockage bloqué), chaque appel échoue : les appelants gardent alors les
 * données en mémoire le temps de la visite. */
import {migrateDbV1toV2} from './migrate-db.js';

const DB_NAME = 'city-map-studio', DB_VERSION = 6;
type StoreName = 'documents' | 'images' | 'history' | 'series' | 'recipes' | 'maps' | 'mapblobs';
const STORES: StoreName[] = ['documents', 'images', 'history', 'series', 'recipes', 'maps', 'mapblobs'];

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
        if (rq.result.objectStoreNames.contains('legacy')) rq.result.deleteObjectStore('legacy');   // 2.1.0 : copies brutes effacées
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
const dbClear = (store: StoreName) => idb(store, 'readwrite', s => s.clear());
const dbKeys = async (store: StoreName) => (await idb<IDBValidKey[]>(store, 'readonly', s => s.getAllKeys()) || []).map(String);

export {DB_NAME, DB_VERSION, dbClear, dbDelete, dbGet, dbGetAll, dbKeys, dbPut, idb, openDb};
export type {StoreName};
