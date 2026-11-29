/* City Map Studio — Lignes réduites pour tenir dans l'affiche (#126), en signal : relevé à chaque aperçu par src/view/preview.ts,
 * lu par l'étape L'histoire (note d'ajustement, tailles marquées ↘). `twoLines` : la dédicace réduite peut passer sur deux lignes. */
import {signal} from '@preact/signals-core';
export interface FitState { fit: Record<string, number>; twoLines: boolean }
export const fitState = signal<FitState>({fit: {}, twoLines: false});
