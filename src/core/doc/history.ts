/* City Map Studio — Historique : annuler / rétablir (#118, issu de l'interface ; par affiche : #125).
 * Un instantané complet (JSON) du document par modification (regroupées comme l'enregistrement, après 300 ms de calme),
 * au plus HIST_MAX étapes et HIST_MAX_BYTES par affiche : les plus anciennes sont retirées. Le moteur cartographique n'est
 * pas dans le document (réglage de l'appareil) : l'annuler ne relance aucune requête réseau. L'historique est celui de
 * l'affiche en cours ; changer d'affiche le range et reprend celui de l'autre (src/storage/documents.ts).
 * Événements (synchrones) pour l'interface : « history:applied » (un instantané vient de remplacer le document :
 * resynchroniser les champs, l'aperçu et la vue ; détail {viewChanged}) et « history:changed » (piles modifiées :
 * boutons Annuler / Rétablir). « state:commit » : étape figée, l'affiche est enregistrée tout de suite
 * (src/storage/documents.ts) ; les piles sont enregistrées aussi, pour être reprises après un rechargement (#16). */
import {replaceState} from './store.js';
import {emit} from '../events.js';
import {doc} from './state.js';
import {parseDoc} from './poster-doc.js';

const HIST_MAX = 50, HIST_MAX_BYTES = 2 * 1024 * 1024;
type History = {past: string[]; future: string[]; cur: string | null; quietUntil: number};
const hist: History = {past: [], future: [], cur: null, quietUntil: 0};
const enc = new TextEncoder();
const bytesOf = (s: string) => enc.encode(s).length;
/** Instantané JSON du document (copie complète) */
function histSnap(){ return JSON.stringify(doc); }
/** Retire les plus anciennes étapes jusqu'à tenir dans HIST_MAX étapes et HIST_MAX_BYTES (instantané courant compris) */
function trimHistory(h: Pick<History, 'past' | 'future' | 'cur'> = hist){
  while (h.past.length > HIST_MAX) h.past.shift();
  while (h.future.length > HIST_MAX) h.future.pop();
  let total = bytesOf(h.cur || '') + h.past.reduce((n, s) => n + bytesOf(s), 0) + h.future.reduce((n, s) => n + bytesOf(s), 0);
  while (total > HIST_MAX_BYTES && (h.past.length || h.future.length)) {
    const old = h.past.length ? h.past.shift()! : h.future.pop()!;
    total -= bytesOf(old);
  }
}
function recordHistory(){
  const s = histSnap(); if (s === hist.cur) return;
  if (Date.now() < hist.quietUntil || hist.cur == null) { hist.cur = s; return; }   // effets de bord d'un retour arrière (recentrage de la carte)
  hist.past.push(hist.cur); hist.cur = s; hist.future = []; trimHistory();
  emit('history:changed');
}
/** Remplace le document par un instantané ; l'interface se resynchronise sur « history:applied » */
function applySnap(s: string){
  hist.quietUntil = Date.now() + 900;
  const view = JSON.stringify([doc.places.center, doc.places.zoom]);
  replaceState(parseDoc(JSON.parse(s)));
  emit('history:applied', {viewChanged: JSON.stringify([doc.places.center, doc.places.zoom]) !== view});
  hist.cur = s; emit('state:save'); emit('history:changed');
}
/** Fige tout de suite l'étape en cours (action ponctuelle : réinitialisation, changement de moteur), puis ignore
 *  pendant un instant les petits recentrages de la carte qui suivent, pour ne pas créer de fausses étapes. */
function commitHistory(quietMs = 1500){ emit('state:commit'); hist.quietUntil = 0; recordHistory(); hist.quietUntil = Date.now() + quietMs; }

export {applySnap, commitHistory, hist, HIST_MAX, HIST_MAX_BYTES, histSnap, recordHistory, trimHistory};
export type {History};
