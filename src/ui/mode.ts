/* City Map Studio — Mode de la carte (#205) : « En ligne », « Hors ligne · carte gardée » ou « Hors ligne · fichier », un seul choix pour la carte et la recherche de lieux.
 * Le mode se déduit de l'état existant (moteur, carte GPU gardée activée) ; rien de plus n'est enregistré. Passer en ligne demande l'accord réseau une fois. */
import {signal} from '@preact/signals';
import {engineView, packView} from '../core/ui-signals.js';
import {needConsent} from '../services/consent.js';
import {setEngine} from './panel.js';

export type Mode = 'online' | 'pack' | 'file';
/** « Carte gardée » choisie sans carte activée : la liste s'affiche, le choix se fait dans la liste */
export const choosing = signal(false);
export const modeOf = (): Mode => engineView.value === 'file' ? 'file' : packView.value ? 'pack' : 'online';
/** Mode montré par le sélecteur */
export const shownMode = (): Mode => choosing.value ? 'pack' : modeOf();

export async function chooseMode(m: Mode): Promise<void> {
  if (m === 'file') { choosing.value = false; setEngine('file'); return; }
  if (m === 'pack') {
    if (packView.value) { choosing.value = false; setEngine('maplibre', true); } else choosing.value = true;   // la carte gardée se choisit dans la liste
    return;
  }
  if (!needConsent(() => { void chooseMode('online'); })) return;   // l'accord est demandé une fois, puis mémorisé
  choosing.value = false;
  if (packView.value) (await import('./offline-panel.js')).deactivatePack();
  setEngine('maplibre', true);
}
