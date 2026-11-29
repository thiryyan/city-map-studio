/* City Map Studio — « À propos et dépannage » : moteur cartographique (#126).
 * Le choix du moteur, son explication et le bloc d'import du moteur Fichier se déduisent de `engineSignal` et de l'état de la librairie
 * MapLibre (src/core/ui-signals.ts) ; la mention « © OpenMapTiles » sous l'affiche suit le moteur (schéma OpenMapTiles : moteur GPU seulement). */
import {effect} from '@preact/signals';
import {render} from 'preact';
import {engineSignal, mlLibSignal} from '../core/ui-signals.js';
import {Segmented} from './components/segmented.js';
import {setEngine} from './panel.js';

function AboutEngine() {
  const engine = engineSignal.value, fail = mlLibSignal.value === 'fail';
  const hint = engine === 'maplibre'
    ? fail ? 'Librairie MapLibre impossible à charger (copie locale introuvable).' : 'Tuiles vectorielles OpenFreeMap : instantané, mers et côtes correctes, idéal sur mobile.'
    : 'Aucun accès réseau requis : importez un fichier de données OSM. Tracé vectoriel au détail maximal, aperçu et export identiques.';
  return <>
    <h3>Moteur cartographique</h3>
    <Segmented id="engineSeg" label="Moteur cartographique" value={engine} onChange={v => setEngine(v)}
      options={[{value: 'maplibre', label: 'Vectoriel GPU', disabled: fail}, {value: 'file', label: 'Fichier (hors ligne)'}]} />
    <p class="hint" id="engineHint">{hint}</p>
    <div id="fileBlock" hidden={engine !== 'file'}>
      <ol>
        <li>Exportez la zone voulue depuis <a href="https://www.openstreetmap.org/export" target="_blank" rel="noopener">openstreetmap.org/export</a> (fichier .osm), ou utilisez un fichier OSM obtenu par un autre outil.</li>
        <li>Enregistrez le fichier, puis importez-le ici. Formats acceptés : .osm (XML), JSON OSM ou GeoJSON.</li>
      </ol>
      <label class="btn wide">Importer un fichier de données<input type="file" id="fileIn" accept=".json,.geojson,.osm,.xml,application/json,application/geo+json,text/xml" hidden /></label>
    </div>
  </>;
}

export function mountAboutEngine(): void {
  render(<AboutEngine />, document.getElementById('about-engine-root')!);
  effect(() => { document.getElementById('mcOmt')!.hidden = engineSignal.value !== 'maplibre'; });
}
