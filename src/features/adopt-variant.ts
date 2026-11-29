/* City Map Studio — Adopter une Variante (#127) : le correctif de style est appliqué en une seule étape d'historique (annulable),
 * comme une ambiance (src/features/presets.ts). Le gabarit passe par setLayout (état propre à certains gabarits, aperçu). */
import {emit} from '../core/events.js';
import {toast} from '../core/dom.js';
import {commitHistory} from '../core/doc/history.js';
import {update} from '../core/doc/store.js';
import {doc} from '../core/doc/state.js';
import {loadFonts} from '../render/fonts.js';
import {bumpThumbs} from '../core/thumbs.js';
import {drawTexture, redrawAll, scheduleOver} from '../view/preview.js';
import {noteChange, cmpSnap} from './compare.js';
import {setLayout} from './presets.js';
import {styleWith, type Variant} from './variants.js';

/** Applique la variante au document courant : un `update` pour le style, une étape d'historique, l'aperçu redessiné */
export function adoptVariant(v: Variant){
  commitHistory(0);   // un choix fait juste après le démarrage reste annulable
  const before = cmpSnap(), {layout, ...rest} = v.patch, next = styleWith(doc.style, rest);
  update(d => { Object.assign(d.style, next); });
  if(layout && layout !== doc.style.layout) setLayout(layout, true);
  noteChange(before, 'une variante');
  emit('state:synced'); loadFonts().then(() => { scheduleOver(); bumpThumbs(); }); redrawAll(true); drawTexture(); commitHistory();
  toast(`${v.label.replace(/^Variante \d+ : /, 'Variante adoptée : ')} · « Annuler » pour revenir`);
}
