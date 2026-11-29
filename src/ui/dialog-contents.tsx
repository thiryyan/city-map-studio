/* City Map Studio — Contenu des deux fenêtres modales qui restaient en balisage : demande d'accord (carte) et aperçu au mur.
 * Les `<dialog>` restent dans index.html (ouverture, focus et Échap : src/ui/dialogs.ts) ; leur contenu se déduit de signals.
 * Aperçu au mur : mur, cadre et passe-partout lus sur `mockView` (écrit par drawMockup, src/view/preview.ts). */
import {render} from 'preact';
import {mockView} from '../core/ui-signals.js';
import {closeDialog} from './dialogs.js';
import {declineConsent, giveConsent} from './consent.js';
import {downloadMockup, drawMockup, FRAMES, mock, WALLS} from '../view/preview.js';

function ConsentBox() {
  return <>
    <h2 id="consent-title">Afficher la carte ?</h2>
    <p>Le fond de carte vient d'<b>OpenFreeMap</b> : l'afficher lui transmet votre adresse IP. Rien d'autre n'est envoyé, ni cookie ni mesure d'audience.</p>
    <details><summary>En savoir plus</summary><p>La recherche d'adresse (<b>Nominatim</b>), utilisée seulement à votre demande, reçoit aussi votre adresse IP. Les pistes Wikipédia de l'étape L'allure, désactivées par défaut, ne sont demandées qu'à votre demande, avec ce même accord. Votre choix est mémorisé dans ce navigateur et reste modifiable dans « À propos et dépannage ».</p></details>
    <div class="row"><button class="btn pri" id="btn-consent-yes" type="button" autofocus onClick={giveConsent}>Afficher la carte</button>
      <button class="btn" id="btn-consent-file" type="button" onClick={declineConsent}>Travailler hors ligne</button></div>
  </>;
}

function MockupBox() {
  const v = mockView.value;
  return <>
    <canvas id="mock-cv"></canvas>
    <div class="chips" id="mock-walls" aria-label="Couleur du mur">
      {WALLS.map(([n], i) => <button type="button" key={n} class={'chip' + (i === v.wall ? ' on' : '')} onClick={() => { mock.wall = i; drawMockup(); }}>{n}</button>)}</div>
    <div class="chips" id="mock-frames" aria-label="Cadre">
      {FRAMES.map(([n], i) => <button type="button" key={n} class={'chip' + (i === v.frame ? ' on' : '')} onClick={() => { mock.frame = i; drawMockup(); }}>{'Cadre ' + n.toLowerCase()}</button>)}</div>
    <label class="tog">Passe-partout<input type="checkbox" id="mock-mat" checked={v.mat} onChange={e => { mock.mat = (e.currentTarget as HTMLInputElement).checked; drawMockup(); }} /></label>
    <div class="row"><button class="btn pri" type="button" id="mock-dl" onClick={downloadMockup}>Télécharger l'aperçu</button></div>
    <button class="btn" type="button" id="mock-close" onClick={() => closeDialog('mockup')}>Fermer</button>
  </>;
}

export function mountDialogContents(): void {
  render(<ConsentBox />, document.getElementById('consent-root')!);
  render(<MockupBox />, document.getElementById('mockup-root')!);
}
