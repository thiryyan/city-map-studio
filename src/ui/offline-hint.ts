/* City Map Studio — Hors de la zone gardée (#205) : avec une carte GPU gardée, la carte reste vide hors de sa zone. Quand le centre de la vue en sort,
 * un bandeau propose de passer en ligne ; il disparaît au retour dans la zone ou au changement de mode. */
import {on} from '../core/events.js';
import {doc} from '../core/doc/state.js';
import {engineView, packView} from '../core/ui-signals.js';
import {activePack} from '../map/offline-source.js';
import {chooseMode} from './mode.js';
import {showBanner} from './shell.js';

let shown = false;
function check(): void {
  const p = activePack(), c = doc.places.center, [w, s, e, n] = p?.bounds ?? [0, 0, 0, 0];
  const out = !!p && engineView.value === 'maplibre' && doc.kind !== 'illustration' && !(c.lon >= w && c.lon <= e && c.lat >= s && c.lat <= n);
  if (out && !shown) { shown = true; showBanner(true, `Hors de la zone de la carte gardée « ${p!.name} » : la carte est vide`, 'Passer en ligne', () => { void chooseMode('online'); }); }
  else if (!out && shown) { shown = false; showBanner(false); }
}
export function initOfflineHint(): void {
  on('state:saved', check); on('state:synced', check); engineView.subscribe(check); packView.subscribe(check);
}
