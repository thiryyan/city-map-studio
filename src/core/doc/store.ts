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
/** Prêts d'état en cours (lendState) : chaque prêt remplace des valeurs du document vivant le temps d'un rendu. Un prêt peut durer (rendu
 *  asynchrone d'une carte de vignette) : l'utilisateur peut écrire dans cet intervalle (glisser un texte, placer le titre). Une écriture ne doit
 *  jamais voir l'état prêté, sinon les signals, l'historique et l'enregistrement le figeraient (l'ambiance changerait sans qu'on l'ait demandé). */
interface Lend { patch: Record<string, unknown>; saved: [string, unknown][] }
const lends: Lend[] = [];
let depth = 0;   // écritures imbriquées (un effet de `revision` qui écrit à son tour) : seule la plus extérieure rétablit et reprête
/** Rétablit les valeurs réelles (du dernier prêt au premier) */
const revertLends = () => writeState(() => { for (let i = lends.length - 1; i >= 0; i--) for (const [k, v] of lends[i].saved) setPath(doc, k, v); });
/** Prête de nouveau, du premier au dernier : les valeurs réelles sont relues (l'écriture a pu les changer) */
const applyLends = () => writeState(() => { for (const l of lends) { l.saved = Object.keys(l.patch).map(k => [k, getPath(doc, k)] as [string, unknown]); for (const k in l.patch) setPath(doc, k, l.patch[k]); } });
/** Modifie l'état ; renvoie la valeur de la recette */
function update<R>(recipe: (d: PosterDoc) => R): R {
  const outer = depth++ === 0 && lends.length > 0;
  if (outer) revertLends();
  try {
    const r = writeState(() => {
      const L0 = doc.style?.layout, T0 = doc.style?.typography, S0 = T0?.textScale ? {scale: {...T0.textScale}, all: T0.textScaleAll} : null, k0 = S0 && JSON.stringify(S0);
      const out = recipe(doc);
      keepTextScales(L0, S0, k0);
      return out;
    });
    syncParts();
    revision.value++;
    return r;
  } finally {
    depth--;
    if (outer) applyLends();
  }
}
/** Tailles des textes par gabarit (#182) : chaque gabarit garde ses tailles. Quand le gabarit change sans que les tailles aient bougé dans la même
 *  écriture, les tailles quittées sont retenues (si elles ne sont pas celles par défaut) et celles mémorisées pour le nouveau gabarit sont restituées,
 *  s'il y en a ; sinon il reprend les tailles courantes. Hors changement de gabarit, le document n'est pas touché. */
function keepTextScales(L0: string | undefined, S0: {scale: Record<string, number>; all: number} | null, k0: string | null) {
  const st = doc.style, T = st?.typography;
  if (!L0 || !S0 || !T?.textScale || !st.layout || st.layout === L0) return;
  const now = {scale: {...T.textScale}, all: T.textScaleAll};
  if (k0 !== JSON.stringify(now)) return;   // les tailles ont changé dans la même écriture (chargement, ambiance, remise à zéro) : rien à restituer
  const mem = (T.textScaleBy ??= {});
  const dflt = S0.all === 100 && Object.values(S0.scale).every(v => v === 100);
  if (dflt) delete mem[L0]; else mem[L0] = S0 as never;
  const m = mem[st.layout];
  if (m) { T.textScale = {...m.scale} as typeof T.textScale; T.textScaleAll = m.all; }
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
  revertLends();
  const lend: Lend = {patch, saved: []};
  lends.push(lend); applyLends();
  return () => {
    const i = lends.indexOf(lend); if (i < 0) return;   // déjà rétabli
    revertLends(); lends.splice(i, 1); applyLends();   // les prêts restants (autre rendu en cours) sont repris sur les valeurs réelles
  };
}

/** Essais de performance (#135) : remplace tout le document sans révision (ni historique, ni enregistrement, ni signal) ; renvoie la
 *  fonction qui rétablit le document d'origine à l'identique. L'appelant bloque l'enregistrement (ui.comparing) le temps du prêt. */
function lendDoc(next: PosterDoc): () => void {
  revertLends(); lends.length = 0;   // prêts en cours (rendu de vignettes) : suspendus, l'instantané est l'affiche réelle ; leur rétablissement tardif est sans effet
  const saved = snapshotDoc();
  const put = (src: PosterDoc) => writeState(() => { for(const k of Object.keys(doc)) delete (doc as Record<string, unknown>)[k]; Object.assign(doc, JSON.parse(JSON.stringify(src))); });
  put(next);
  return () => { lends.length = 0; put(saved); };   // les prêts pris pendant l'essai (lendState sans rétablissement) disparaissent avec le document prêté
}

export {lendDoc, lendState, parts, replaceState, revision, snapshotDoc, update, withState};
