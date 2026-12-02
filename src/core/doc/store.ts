/* City Map Studio — Magasin de l'état de l'affiche (#118) : seul point d'écriture.
 * L'état (doc, src/core/doc/state.ts) se lit partout, mais ne s'écrit que par update() : la recette reçoit l'état et le
 * modifie ; sa valeur est rendue, ce qui permet d'écrire update(d => (d.places.zoom = z)) au milieu d'une expression.
 * Chaque écriture incrémente `revision` (signal @preact/signals-core), sur lequel l'historique et, à l'Horizon 2,
 * l'interface en Preact s'appuient. Garde-fou : tests/layers.py refuse toute écriture directe de doc hors de core/doc/. */
import {signal, type Signal} from '@preact/signals-core';
import {getPath, setPath} from '../path.js';
import {doc, ui, writeState} from './state.js';
import type {PosterDoc} from './schema.js';

/** Nombre d'écritures depuis le démarrage (signal : un effet qui le lit est relancé à chaque écriture) */
const revision = signal(0);
/** Parties du document exposées en signals : un composant qui lit `parts.texts.value` n'est relancé que si les textes changent (#126) */
const PARTS = ['places', 'texts', 'style', 'illustration', 'qr', 'wave', 'output'] as const;
type Part = typeof PARTS[number];
const serial: Record<Part, string> = {places: '', texts: '', style: '', illustration: '', qr: '', wave: '', output: ''};
const parts = Object.fromEntries(PARTS.map(k => [k, signal<PosterDoc[Part]>(undefined as never)])) as unknown as {[K in Part]: Signal<PosterDoc[K]>};
/** Rafraîchit les signals des parties dont le contenu a changé (copie JSON : la valeur d'un signal ne change que si la partie change) */
function syncParts() {
  for (const k of PARTS) {
    const s = JSON.stringify(doc[k]);
    if (s !== serial[k]) { serial[k] = s; (parts[k] as {value: unknown}).value = JSON.parse(s); }
  }
}
/** Modifie l'état ; renvoie la valeur de la recette */
function update<R>(recipe: (d: PosterDoc) => R): R {
  const r = writeState(() => recipe(doc));
  syncParts();
  revision.value++;
  return r;
}
/** Copie indépendante de l'état (données JSON : identique à structuredClone, et compatible avec la garde du mode test) */
const snapshotDoc = (): PosterDoc => JSON.parse(JSON.stringify(doc));
/** Remplace tout l'état (même objet : les références à doc restent valables) ; `extra` l'emporte sur `next` */
function replaceState(next: PosterDoc, extra?: Partial<PosterDoc>){
  update(d => { for(const k of Object.keys(d)) delete (d as Record<string, unknown>)[k]; Object.assign(d, next, extra || {}); });
}
syncParts();

/** Rendu avec un état modifié le temps de `fn` (vignettes) : aucune révision, état rétabli à l'identique ensuite. Le correctif
 *  associe des chemins pointés du document (« style.theme », « style.typography.font ») à leur valeur provisoire.
 *  `fn` doit être synchrone. */
function withState<T>(patch: Record<string, unknown>, fn: () => T): T {
  const restore = lendState(patch);
  ui.thumb = true;
  try{ const r = fn(); if(r && typeof (r as {then?: unknown}).then === 'function') throw new Error('withState : fonction asynchrone interdite'); return r; }
  finally{ restore(); ui.thumb = false; }
}

/** Essai des Variantes (?test et page de mesures) : document modifié sans révision le temps d'un rendu asynchrone de la carte
 *  (le style MapLibre est construit depuis doc) ; renvoie la fonction qui le rétablit à l'identique. Réservé aux mesures. */
function lendState(patch: Record<string, unknown>): () => void {
  const saved: [string, unknown][] = Object.keys(patch).map(k => [k, getPath(doc, k)]);
  writeState(() => { for(const k in patch) setPath(doc, k, patch[k]); });
  return () => writeState(() => { for(const [k, v] of saved) setPath(doc, k, v); });
}

/** Essais de performance (#135) : remplace tout le document sans révision (ni historique, ni enregistrement, ni signal) ; renvoie la
 *  fonction qui rétablit le document d'origine à l'identique. L'appelant bloque l'enregistrement (ui.comparing) le temps du prêt. */
function lendDoc(next: PosterDoc): () => void {
  const saved = snapshotDoc();
  const put = (src: PosterDoc) => writeState(() => { for(const k of Object.keys(doc)) delete (doc as Record<string, unknown>)[k]; Object.assign(doc, JSON.parse(JSON.stringify(src))); });
  put(next);
  return () => put(saved);
}

export {lendDoc, lendState, parts, replaceState, revision, snapshotDoc, update, withState};
