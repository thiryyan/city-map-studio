/* City Map Studio — Étape 4 · L'objet : « Que voulez-vous en faire ? » (Horizon 2, lot 2, #126).
 * Visible : format (A4, A3, 50 × 70 cm, 10 × 15 cm), orientation, type de fichier (PNG ou PDF), relecture des réglages modifiés, zone de
 * sécurité affichée à l'écran, aperçu au mur, export, Mes affiches.
 * Plus de réglages : zone de sécurité affichée à l'écran, fichier de configuration, sauvegarde de toutes les affiches, illustrations dans les fichiers, partage par lien ; emplacement réservé aux Séries (lot 3).
 * Réactif : format, orientation et type de fichier, avec les dimensions annoncées (déduites de l'affiche). Hébergé (balisage posé une fois,
 * rempli par les modules existants par leurs identifiants) : relecture, zone de sécurité, résultat de l'export, Mes affiches. */
import {Component, render, type ComponentChildren} from 'preact';
import {EXPORT_MAX_DPI} from '../content/config.js';
import {exportSpec} from '../core/geo/geo.js';
import {parts} from '../core/doc/store.js';
import {setFileType, setFormat, setOrient} from '../features/presets.js';
import {MoreSettings} from './components/section.js';
import {Segmented} from './components/segmented.js';

class Once extends Component<{children?: ComponentChildren}> { shouldComponentUpdate() { return false; } render() { return this.props.children; } }
const hosted = (jsx: ComponentChildren) => () => <Once>{jsx}</Once>;

/** Format, orientation, type de fichier ; les dimensions annoncées suivent l'affiche */
function Render() {
  const o = parts.output.value; parts.style.value;
  const e = exportSpec(), pdf = o.fileType === 'pdf', cm = (v: number) => (v / 10).toLocaleString('fr-FR');
  const hint = `${/^a\d/.test(e.key) ? `${e.name} (${cm(e.mm[0])} × ${cm(e.mm[1])} cm)` : e.name} : ${e.W} × ${e.H} px à ${e.dpi} DPI`
    + (e.dpi < EXPORT_MAX_DPI ? ' — résolution abaissée pour rester dans la limite de mémoire des images de cet appareil ; amplement suffisante vue à distance.' : '.')
    + (pdf ? " Document PDF à la taille exacte d'impression (image JPEG haute qualité)." : ' Image PNG sans perte.')
    + (e.key === '10x15' ? ' Tirage photo : sans marge de fond perdu, au format exact de 10 × 15 cm.' : '');
  return <>
    <h2 class="sec" id="hRender">Rendu</h2>
    <h3>Format d'impression</h3>
    <Segmented id="formatSeg" label="Format d'impression" value={o.format} onChange={setFormat}
      options={[{value: 'a4', label: 'A4'}, {value: 'a3', label: 'A3'}, {value: '50x70', label: '50 × 70 cm'}, {value: '10x15', label: '10 × 15 cm'}]} />
    <h3>Orientation</h3>
    <Segmented id="orientSeg" label="Orientation" value={o.orientation} onChange={setOrient} options={[{value: 'portrait', label: 'Portrait'}, {value: 'landscape', label: 'Paysage'}]} />
    <h3>Fichier exporté</h3>
    <Segmented id="fileSeg" label="Fichier exporté" value={o.fileType} onChange={setFileType} options={[{value: 'png', label: 'Image PNG'}, {value: 'pdf', label: 'Document PDF'}]} />
    <p class="hint" id="formatHint" aria-live="polite">{hint}</p>
  </>;
}

const Review = hosted(<>
  <h2 class="sec" id="hChanges">Relecture : ce qui a changé</h2>
  <p class="hint" id="changesHint">Réglages qui s'écartent des valeurs par défaut, par partie (le lieu, le cadrage et vos textes ne sont jamais comptés). « Voir » ouvre le réglage ; « Réinitialiser » ne rétablit que cette partie, et « Annuler » revient en arrière.</p>
  <ul class="changes" id="changesList" aria-labelledby="hChanges"></ul>
  <p class="hint" id="changesEmpty" hidden>Aucun réglage modifié : l'affiche suit les valeurs par défaut.</p>
  <button class="btn wide" id="bReset" type="button" title="Revenir à tous les réglages par défaut, lieu et textes compris">Tout réinitialiser</button>
</>);

const Preview = hosted(<>
  <h2 class="sec">Aperçu</h2>
  <button class="btn wide mt8" type="button" id="bMockup">Voir l'affiche au mur</button>
</>);

/** Bouton d'export : les dimensions annoncées suivent le format ; l'état « désactivé » et le résultat restent gérés par l'export */
function ExportButton() {
  const o = parts.output.value; parts.style.value;
  const e = exportSpec(), pdf = o.fileType === 'pdf';
  return <>
    <h2 class="sec">Export</h2>
    <p class="hint">Pour imprimer chez vous, choisissez « Taille réelle » ou « 100 % » dans la fenêtre d'impression, et non « Ajuster à la page ».</p>
    <button class="btn pri" id="bExport" type="button"><span>Exporter l'affiche HD<span class="xl" id="exportDims">&nbsp;· {e.W} × {e.H} px</span><span class="nw" id="exportDpi">&nbsp;· {e.key === 'a4' ? '' : e.name + ' · '}{e.dpi} DPI{pdf ? ' · PDF' : ''}</span></span></button>
  </>;
}
const ExportResult = hosted(
  <div class="result" id="result" hidden role="region" aria-label="Affiche exportée">
    <img id="resImg" alt="Aperçu de l'affiche exportée" />
    <div class="hint" id="resInfo"></div>
    <div class="hint">Si le téléchargement ne démarre pas, faites un appui long sur l'image puis « Enregistrer l'image ».</div>
    <div class="row"><a class="btn pri" id="resDl" download>Télécharger</a><button class="btn" id="resShare" type="button" hidden>Partager</button></div>
    <button class="btn sm" id="resClose" type="button">Masquer l'aperçu</button>
  </div>);

const Saves = hosted(<>
  <h2 class="sec" id="savesTitle">Mes affiches</h2>
  <p class="hint">Enregistrez la configuration de l'affiche (lieu, cadrage, textes, style, effets) pour la retrouver plus tard. Les affiches restent dans ce navigateur ; téléchargez-les en fichier pour les garder ailleurs ou les ouvrir sur un autre appareil. Les données importées (moteur Fichier) ne sont pas incluses.</p>
  <form id="saveForm" class="row"><input type="text" id="saveName" class="grow" maxLength={80} aria-label="Nom de l'affiche à enregistrer" placeholder="Nom de l'affiche" autocomplete="off" /><button class="btn pri" type="submit">Enregistrer</button></form>
  <ul class="saves" id="savesList" aria-label="Affiches enregistrées"></ul>
  <p class="hint" id="savesEmpty">Aucune affiche enregistrée pour l'instant. Astuce : Ctrl + S (⌘ + S) enregistre l'affiche en cours.</p>
</>);

const MoreFiles = hosted(<>
  <h3>Zone de sécurité</h3>
  <label class="tog">Afficher la zone de sécurité (5 mm du bord, imprimante de bureau)<input type="checkbox" id="safeTog" /></label>
  <p class="hint" id="safeWarn" aria-live="polite"></p>
  <h3>Fichier de configuration</h3>
  <div class="row"><button class="btn grow" type="button" id="bCfgExport">Télécharger l'affiche en cours</button><label class="btn grow">Ouvrir un fichier<input type="file" id="cfgIn" accept=".json,application/json" hidden /></label></div>
  <button class="btn wide" type="button" id="bSavesBackup">Sauvegarder toutes mes affiches dans un fichier</button>
  <label class="tog">Inclure les illustrations dans les fichiers<input type="checkbox" id="cfgImg" checked /></label>
  <p class="hint">Les affiches illustrées gardent leur image dans ce navigateur. Incluse dans le fichier, elle voyage avec lui (fichier plus lourd) ; sinon, il faudra la réimporter sur un autre appareil. Le lien partagé ne contient jamais l'image.</p>
  <h3>Partager par lien</h3>
  <button class="btn wide" type="button" id="bShare">Copier le lien de l'affiche</button>
  <div id="shareBox" hidden><input type="text" id="shareOut" readonly aria-label="Lien de l'affiche" /><p class="hint">Le lien contient le lieu, les textes et les réglages, encodés dans l'adresse : rien n'est envoyé à un serveur. Partagez-le seulement avec des personnes de confiance.</p></div>
  {/* Emplacement réservé aux Séries (lot 3) */}
  <div id="seriesSlot" hidden></div>
</>);

export function StepObject() {
  return <>
    <h2 class="sec step-head" id="hObject">L’objet <small>Que voulez-vous en faire ?</small></h2>
    <Render />
    <Review />
    <Preview />
    <ExportButton />
    <ExportResult />
    <Saves />
    <MoreSettings step="object" detail="zone de sécurité, fichiers, partage par lien"><MoreFiles /></MoreSettings>
  </>;
}

/** Monte l'étape dans `#object-root` */
export function mountObject(): void { render(<StepObject />, document.getElementById('object-root')!); }
