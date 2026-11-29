/* City Map Studio — État d'interface en signals (Horizon 2, lot 2, #126).
 * Ce que l'interface affiche se déduit de ces signals et du document (src/core/doc/store.ts) : plus de commandes de
 * resynchronisation. `step` est l'étape affichée ; l'objet `ui` (src/core/doc/state.ts) en garde la valeur pour le rendu. */
import {signal} from '@preact/signals';

/** Les quatre étapes du parcours, dans l'ordre */
export const STEPS = [
  {id: 'story', label: 'L’histoire', short: 'Histoire', next: 'l’histoire', question: 'Que célébrez-vous ?'},
  {id: 'place', label: 'Le lieu', short: 'Lieu', next: 'le lieu', question: 'Où cela s’est-il passé ?'},
  {id: 'look', label: 'L’allure', short: 'Allure', next: 'l’allure', question: 'À quoi doit-elle ressembler ?'},
  {id: 'object', label: 'L’objet', short: 'Objet', next: 'l’objet', question: 'Que voulez-vous en faire ?'},
] as const;
export type StepId = typeof STEPS[number]['id'];
export const isStep = (v: unknown): v is StepId => STEPS.some(s => s.id === v);

/** Étape affichée */
export const step = signal<StepId>('story');
/** Nombre de réglages modifiés par section « Plus de réglages » (clé « more-<étape> ») : pastille du résumé (src/ui/changes.ts) */
export const moreCounts = signal<Record<string, number>>({});
/** Réglages modifiés par étape : description lue par les lecteurs d'écran, pastille sur l'étape (src/ui/changes.ts) */
export const stepNotes = signal<Record<string, string>>({});
/** Pose du repère en cours (toucher la carte place le repère) : lu par le bouton « Placer le repère sur la carte » */
export const placing = signal(false);
