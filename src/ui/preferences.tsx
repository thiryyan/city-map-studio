/* City Map Studio — « Préférences » (#182, chantier H) : ce qui se règle une fois pour l'appareil sort de « À propos et dépannage » (réservé à la version, aux
 * mesures et au diagnostic) : le moteur cartographique (choix, fichier de données hors ligne) et l'apparence et la taille du texte de l'interface. Fenêtre à part,
 * ouverte par le lien « Préférences » du bas du panneau ; mêmes composants et mêmes identifiants qu'avant (engine-seg, file-in, btn-ui-smaller…). */
import {render} from 'preact';
import {closeDialog} from '../core/port.js';
import {Consent, Engine, UiSize, UiTheme} from './about.js';
import {consentOn, dataFileView, engineView, packView} from '../core/ui-signals.js';
import {OfflineMaps} from './offline-host.js';
import {DeviceDataFold} from './device-host.js';
import {Fold} from './components/section.js';
import {shownMode} from './mode.js';

/** Ce qui est utilisé en ce moment, en une phrase : moteur, en ligne ou hors ligne, et quel fichier */
function InUse() {
  const gpu = engineView.value === 'maplibre', pack = packView.value, file = dataFileView.value;
  const [mode, line] = gpu
    ? pack ? ['Vectoriel GPU · hors ligne', `Carte « ${pack} » gardée sur l'appareil (aucune requête réseau).`]
      : consentOn.value ? ['Vectoriel GPU · en ligne', 'Tuiles OpenFreeMap, chargées par le réseau.'] : ['Vectoriel GPU · en attente', 'Carte non affichée : accord réseau non donné.']
    : ['Fichier · hors ligne', file ? `Fichier « ${file} ».` : 'Aucun fichier chargé : importez ou rechargez une carte.'];
  return <p class="hint" id="in-use" role="status"><strong>En ce moment : {mode}.</strong> {line}</p>;
}

function Prefs() {
  return <>
    <h2 id="prefs-title">Préférences</h2>
    <InUse />
    <section aria-labelledby="prefs-h-engine"><h3 id="prefs-h-engine">Moteur cartographique</h3>
      <Fold id="fold-prefs-engine" title="Mode de la carte" current={{online: 'En ligne', pack: 'Hors ligne · carte gardée', file: 'Hors ligne · fichier'}[shownMode()]}><Engine /><Consent /></Fold></section>
    <section aria-labelledby="prefs-h-offline"><h3 id="prefs-h-offline">Cartes hors ligne</h3><OfflineMaps /></section>
    <section aria-labelledby="prefs-h-theme"><h3 id="prefs-h-theme">Apparence de l'interface</h3><UiTheme /></section>
    <section aria-labelledby="prefs-h-size"><h3 id="prefs-h-size">Taille du texte de l'interface</h3><UiSize /></section>
    <section aria-labelledby="prefs-h-data"><h3 id="prefs-h-data">Données de l'appareil</h3><DeviceDataFold /></section>
    <button class="btn wide mt10" id="prefs-close" type="button" onClick={() => closeDialog('prefs')}>Fermer</button>
  </>;
}

/** Monte la fenêtre dans `#prefs-root` (le `<dialog id="prefs">` reste dans index.html) */
export function mountPrefs(): void { render(<Prefs />, document.getElementById('prefs-root')!); }
