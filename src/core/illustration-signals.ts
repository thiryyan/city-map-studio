/* City Map Studio — Signals de l'interface de l'illustration (#126), hors du noyau de rendu (le Worker d'export n'embarque pas les signals).
 * L'état de l'illustration (IS) est lui-même réactif (src/core/reactive.ts) : l'interface se redessine quand un champ lu change.
 * `illusError` : message d'erreur d'import ; `pistesBusy` : lecture des pistes de la carte en cours. */
import {signal} from '@preact/signals-core';
export const illusError = signal('');
export const pistesBusy = signal(false);
/** Avertissement de la mise en page des textes (chevauchements), relevé à chaque aperçu par src/ui/illustration-hits.ts */
export const textWarn = signal('');
