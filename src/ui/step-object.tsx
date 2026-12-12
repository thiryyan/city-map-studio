/* City Map Studio — Étape 4 · L'objet : « Que voulez-vous en faire ? » (Horizon 2, lot 2, #126).
 * Visible : format (A4, A3, 50 × 70 cm, 10 × 15 cm), orientation, type de fichier (PNG ou PDF), relecture des réglages modifiés, zone de
 * sécurité affichée à l'écran, aperçu au mur, export, Mes affiches.
 * Plus de réglages : zone de sécurité affichée à l'écran, fichier de configuration, sauvegarde de toutes les affiches, illustrations dans les fichiers, partage par lien ; emplacement réservé aux Séries (lot 3).
 * Réactif : format, orientation et type de fichier, avec les dimensions annoncées (déduites de l'affiche). Hébergé (balisage posé une fois,
 * rempli par les modules existants par leurs identifiants) : relecture, zone de sécurité, résultat de l'export, Mes affiches. */
import {Component, render, type ComponentChildren} from 'preact';
import {EXPORT_MAX_DPI} from '../content/config.js';
import {PRINT_BOOSTS, PRINT_BOOST_LABELS} from '../content/enums.js';
import {exportSpec} from '../core/geo/geo.js';
import {parts} from '../core/doc/store.js';
import {setBoost, setFileType, setFormat, setOrient} from '../features/presets.js';
import {Fold, MoreSettings} from './components/section.js';
import {Segmented} from './components/segmented.js';
import {shareLink} from '../features/share.js';
import {SeriesSection} from './series-panel.js';
import {VideoSection} from './video-panel.js';
import {ExportButton, ExportResultView, FilesAndShare, Review} from './object-panels.js';
import {Saves} from './saves-panel.js';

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
  const fmt = ({a4: 'A4', a3: 'A3', '50x70': '50 × 70 cm', '10x15': '10 × 15 cm'} as Record<string, string>)[o.format] ?? o.format;
  return <Fold id="fold-render" headId="h-render" title="Rendu" current={`${fmt} · ${o.orientation === 'landscape' ? 'Paysage' : 'Portrait'} · ${pdf ? 'PDF' : 'PNG'}${o.boost !== 'none' ? ' · renfort ' + PRINT_BOOST_LABELS[o.boost]!.toLowerCase() : ''}`}>
    <h3>Format d'impression</h3>
    <Segmented id="format-seg" label="Format d'impression" value={o.format} onChange={setFormat}
      options={[{value: 'a4', label: 'A4'}, {value: 'a3', label: 'A3'}, {value: '50x70', label: '50 × 70 cm'}, {value: '10x15', label: '10 × 15 cm'}]} />
    <h3>Orientation</h3>
    <Segmented id="orient-seg" label="Orientation" value={o.orientation} onChange={setOrient} options={[{value: 'portrait', label: 'Portrait'}, {value: 'landscape', label: 'Paysage'}]} />
    <h3>Fichier exporté</h3>
    <Segmented id="file-seg" label="Fichier exporté" value={o.fileType} onChange={setFileType} options={[{value: 'png', label: 'Image PNG'}, {value: 'pdf', label: 'Document PDF'}]} />
    <p class="hint" id="format-hint" aria-live="polite">{hint}</p>
    <h3>Renfort pour l'impression</h3>
    <Segmented id="boost-seg" label="Renfort pour l'impression" value={o.boost} onChange={setBoost}
      options={PRINT_BOOSTS.map(k => ({value: k, label: PRINT_BOOST_LABELS[k]!}))} />
    <p class="hint" id="boost-hint" aria-live="polite">{o.boost === 'none' ? "Imprimée chez vous sur papier glacé, une affiche claire sort souvent pâle. « Léger » à « Fort » renforce le contraste et les couleurs du fichier exporté ; l'aperçu ne change pas."
      : "Appliqué au fichier exporté seulement (PNG ou PDF) ; le blanc du papier et le code QR restent intacts. Trop soutenu à l'impression ? Redescendez d'un niveau."}</p>
  </Fold>;
}


const Preview = hosted(<>
  <h2 class="sec">Aperçu</h2>
  <button class="btn wide mt8" type="button" id="btn-mockup">Voir l'affiche au mur</button>
  <button class="btn wide mt8" type="button" id="btn-light">Lumière sur l'affiche</button>
  <button class="btn wide mt8" type="button" id="btn-gift" aria-describedby="gift-note" onClick={() => { void shareLink(true); }}>Copier le lien Présentoir</button>
  <p class="hint" id="gift-note">Pour offrir l'affiche : le destinataire voit « Une affiche vous attend », sans menus, avec l'effet de lumière. Les affiches illustrées et celles du moteur Fichier n'y sont pas disponibles.</p>
</>);

/** Bouton d'export : les dimensions annoncées suivent le format ; l'état « bloqué » et le résultat viennent de src/ui/object-panels.tsx */
function ExportSection() {
  const o = parts.output.value; parts.style.value;
  const e = exportSpec(), pdf = o.fileType === 'pdf';
  return <>
    <h2 class="sec">Export</h2>
    <p class="hint">Pour imprimer chez vous, choisissez « Taille réelle » ou « 100 % » dans la fenêtre d'impression, et non « Ajuster à la page ».</p>
    <ExportButton dims={`${e.W} × ${e.H} px`} dpi={`${e.key === 'a4' ? '' : e.name + ' · '}${e.dpi} DPI${pdf ? ' · PDF' : ''}`} />
    <ExportResultView />
  </>;
}

export function StepObject() {
  return <>
    <h2 class="sec step-head" id="h-object">L’objet <small>Que voulez-vous en faire ?</small></h2>
    <Render />
    <Review />
    <Preview />
    <ExportSection />
    <VideoSection />
    <Saves />
    <SeriesSection />
    <MoreSettings step="object" detail="zone de sécurité, partage par lien"><FilesAndShare /></MoreSettings>
  </>;
}

/** Monte l'étape dans `#object-root` */
export function mountObject(): void { render(<StepObject />, document.getElementById('object-root')!); }
