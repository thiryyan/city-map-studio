/* City Map Studio — Dernier journal d'emprises de l'aperçu (#126), en signal : l'inspecteur et la couche d'accessibilité
 * le lisent ; il est remplacé à chaque dessin de l'aperçu (src/view/preview.ts) quand son contenu a changé. */
import {signal} from '@preact/signals-core';
import type {JournalEntry} from './ui-state.js';

export const journalEntries = signal<JournalEntry[]>([]);
let sig = '';
/** Remplace le journal (sans effet si rien n'a changé : pas de nouveau rendu de l'interface) */
export function setJournal(entries: JournalEntry[]): void {
  const s = JSON.stringify(entries.map(e => [e.key, e.kind, Math.round(e.bbox.x1), Math.round(e.bbox.y1), Math.round(e.bbox.x2), Math.round(e.bbox.y2)]));
  if (s === sig) return; sig = s; journalEntries.value = entries;
}
