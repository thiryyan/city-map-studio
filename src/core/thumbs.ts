/* City Map Studio — Vignettes à redessiner (#126) : les vignettes (gabarits, ambiances, repères) suivent le document ; ce signal
 * signale ce qui ne passe pas par lui (polices chargées, données du ciel arrivées). */
import {signal} from '@preact/signals-core';
export const thumbEpoch = signal(0);
export const bumpThumbs = (): void => { thumbEpoch.value++; };
