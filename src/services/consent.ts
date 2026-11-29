/* City Map Studio — Accord préalable aux services tiers (RGPD), issu de src/core/doc/state.ts (#125).
 * Aucune requête vers un service tiers (tuiles, Nominatim) avant l'accord explicite de l'utilisateur. La fenêtre de demande
 * s'ouvre par une demande de port (src/core/port.ts) : ce module n'importe pas l'interface. */
import {closeDialog, openDialog} from '../core/port.js';

const CONSENT_KEY = 'cms:consent';
let consent = (() => { try { return localStorage.getItem(CONSENT_KEY) === '1'; } catch (e) { return false; } })();
let consentNext: (() => void) | null = null;
const byId = (id: string) => document.getElementById(id) as HTMLElement;
/** true si l'accord est donné ; sinon affiche la demande et exécute `next` après acceptation */
function needConsent(next?: () => void){
  if (consent) return true;
  consentNext = next || null;
  openDialog('consent');
  return false;
}
/** Accord donné (bouton de la demande) : enregistré ; renvoie l'action en attente (needConsent), à exécuter par
 *  l'interface après le chargement de la carte (src/ui/consent.ts) */
function grantConsent(): (() => void) | null {
  consent = true; try { localStorage.setItem(CONSENT_KEY, '1'); } catch (e) {}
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
  const el = byId('consentInfo'); el.textContent = '';
  el.append(consent ? 'Services cartographiques autorisés (OpenFreeMap, Nominatim). ' : 'Aucun service tiers n\'est contacté sans votre accord. ');
  const b = document.createElement('button'); b.className = 'btn sm'; b.type = 'button';
  b.textContent = consent ? 'Retirer l\'accord' : 'Autoriser la carte';
  b.onclick = consent ? withdrawConsent : () => { needConsent(); };
  el.append(b);
}

export {consent, grantConsent, needConsent, refuseConsent, updateConsentInfo, withdrawConsent};
