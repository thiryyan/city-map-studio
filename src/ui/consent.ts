/* City Map Studio — Réponse à la demande d'accord préalable (#118, issu de src/core/doc/state.ts).
 * L'accord lui-même (donné ou non, action en attente) reste dans l'état ; ici, ce qui suit la réponse : chargement de
 * la carte, action en attente, proposition d'ambiance, ou passage au moteur Fichier. */
import {setStatus} from '../core/dom.js';
import {loadMaplibre} from '../map/engines.js';
import {renderMap} from '../view/preview.js';
import {maybeWelcome} from './welcome.js';
import {setEngine} from './panel.js';
import {grantConsent, refuseConsent} from '../services/consent.js';
import {mlLib, osmData} from '../map/map-state.js';
import {packActive} from '../map/offline-source.js';
import {ui} from '../core/doc/state.js';

function giveConsent(){
  const next=grantConsent();
  (async()=>{
    if(mlLib==='fail'){ await loadMaplibre(); }
    if(next) next();
    maybeWelcome();
    if(ui.engine==='maplibre') renderMap(true);                              // la carte s'affiche dans tous les cas
  })();
}
function declineConsent(){
  refuseConsent();
  if(packActive()){ maybeWelcome(); return; }   // une carte gardée sert la carte : refuser une recherche en ligne ne change rien
  setEngine('file',true); maybeWelcome();   // consigne d'import : ligne d'état (le fichier s'importe dans « À propos et dépannage »)
  if(!osmData) setStatus('Hors ligne · importez un fichier de données (menu « À propos et dépannage »)','wait');
}

export {declineConsent, giveConsent};
