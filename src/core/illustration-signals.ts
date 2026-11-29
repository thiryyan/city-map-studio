/* City Map Studio — Signals de l'interface de l'illustration (#126), hors du noyau de rendu (le Worker d'export n'embarque pas les signals).
 * `illusRev` : version de l'état de l'illustration (IS) ; l'interface (src/ui/step-illustration.tsx) se redessine quand elle change.
 * `illusError` : message d'erreur d'import ; `pistesBusy` : lecture des pistes de la carte en cours. */
import {signal} from '@preact/signals-core';
export const illusRev = signal(0);
export const bumpIllus = (): void => { illusRev.value++; };
export const illusError = signal('');
export const pistesBusy = signal(false);
/** Avertissement de la mise en page des textes (chevauchements), relevé à chaque aperçu par src/ui/illustration-hits.ts */
export const textWarn = signal('');
