/* City Map Studio — Sélection dans « Mes ajouts » (zones, flèches, mots) : lue par le panneau (src/ui/look-personal.tsx) et par la retouche sur la
 * carte (src/ui/personal-edit.ts). État de session, jamais enregistré dans le document. */
import {signal} from '@preact/signals-core';

export type AddKind = 'zones' | 'notes';
export interface Selected {k: AddKind; i: number}
export const selected = signal<Selected | null>(null);
export const isSel = (s: Selected | null, k: AddKind, i: number) => !!s && s.k === k && s.i === i;
/** La retouche sur la carte est ouverte (posé par src/ui/personal-edit.ts ; lu par le dessin, qui la referme à son ouverture) */
export const editActive = signal(false);
