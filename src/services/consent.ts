/* City Map Studio — Accord préalable aux services tiers (RGPD), issu de src/core/doc/state.ts (#125).
 * Aucune requête vers un service tiers (tuiles, Nominatim) avant l'accord explicite de l'utilisateur. La fenêtre de demande
 * s'ouvre par une demande de port (src/core/port.ts) : ce module n'importe pas l'interface. */
import {closeDialog, openDialog} from '../core/port.js';
import {consentOn} from '../core/ui-signals.js';

const CONSENT_KEY = 'cms:consent';
let consent = (() => { try { return localStorage.getItem(CONSENT_KEY) === '1'; } catch (e) { return false; } })();
let consentNext: (() => void) | null = null;
/** true si l'accord est donné ; sinon affiche la demande et exécute `next` après acceptation */
function needConsent(next?: () => void){
  if (consent) return true;
  consentNext = next || null;
  openDialog('consent');
  return false;
}
/** Accord donné (bouton de la demande) : enregistré ; renvoie l'action en attente (needConsent), à exécuter par
 *  l'interface après le chargement de la carte (src/ui/consent.ts) */
/** Accord enregistré, sans fenêtre : le bouton « Découvrir » du Présentoir vaut accord réseau (#169, D15, E14) */
function acceptConsent(){ consent = true; try { localStorage.setItem(CONSENT_KEY, '1'); } catch (e) {} }
function grantConsent(): (() => void) | null {
  acceptConsent();
  closeDialog('consent');
  updateConsentInfo();
  const next = consentNext; consentNext = null; return next;
}
/** Accord refusé : la demande se ferme, l'action en attente est abandonnée */
function refuseConsent(){ consentNext = null; closeDialog('consent'); }
function withdrawConsent(){
  try { localStorage.removeItem(CONSENT_KEY); } catch (e) {}
  location.reload();
}
/** Ligne d'état de l'accord, dans Lieu › Avancé */
function updateConsentInfo(){
  consentOn.value = consent;   // la ligne d'état est un composant (src/ui/about.tsx)
}

export {acceptConsent, consent, grantConsent, needConsent, refuseConsent, updateConsentInfo, withdrawConsent};
