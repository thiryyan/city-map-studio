/* City Map Studio — « Couleurs d'après une image » (étape 3, Plus de réglages) : une photo, ou l'illustration importée en modes illustrés.
 * Le nuancier, la note et la version (claire ou sombre) se déduisent du signal `imagePalette` (src/core/ui-signals.ts), écrit par
 * src/features/palette.ts. */
import {render} from 'preact';
import {imagePalette} from '../core/ui-signals.js';
import {palette} from '../features/palette.js';
import {Segmented} from './components/segmented.js';

function ImageColors() {
  const p = imagePalette.value;
  return <>
    <h3>Couleurs d'après une image</h3>
    <div class="row">
      <button class="btn grow illusonly" type="button" id="btn-pal-illustration" onClick={() => palette.fromIllus()}>L'illustration</button>
      <label class="btn grow">Une photo<input type="file" id="photo-in" accept="image/*" hidden
        onChange={e => { const t = e.currentTarget as HTMLInputElement; if (t.files?.[0]) void palette.fromFile(t.files[0]); t.value = ''; }} /></label>
    </div>
    <div id="photo-pal" hidden={!p}>
      <div class="pal" id="photo-sw" aria-hidden="true">{p?.hex.map(h => <i key={h} style={{background: h}} />)}</div>
      <Segmented id="photo-seg" label="Version de la palette" value={p?.mode ?? 'light'} onChange={v => palette.apply(v)}
        options={[{value: 'light', label: 'Claire'}, {value: 'dark', label: 'Sombre'}]} />
      <p class="hint" id="photo-note">{p?.src === 'illus' ? "Couleurs tirées de l'illustration importée : papier, textes et carte s'y accordent." : 'La photo reste sur votre appareil : seules ses couleurs sont gardées.'}</p>
    </div>
  </>;
}
export function mountImageColors(): void { render(<ImageColors />, document.getElementById('image-colors-root')!); }
