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

/** Applique la variante au document courant : un `update` pour le style (et les textes d'une proposition de « Décrire en mots », #142),
 *  une étape d'historique, l'aperçu redessiné. `after` : cadrage après l'écriture, dans la même étape (itinéraire ajouté). `what` : ce qui s'annule (« une variante », « une description »). */
export function adoptVariant(v: Variant, what = 'une variante', quiet = false, after?: () => void){
  commitHistory(0);   // un choix fait juste après le démarrage reste annulable
  const before = cmpSnap(), {layout, ...rest} = v.patch, next = styleWith(doc.style, rest);
  update(d => { Object.assign(d.style, next); if (v.texts) Object.assign(d.texts, v.texts); if (v.illus) Object.assign(d.illustration, JSON.parse(JSON.stringify(v.illus))); if (v.places?.route && d.places.route) Object.assign(d.places.route, v.places.route); });
  after?.();
  if(layout && layout !== doc.style.layout) setLayout(layout, true);
  noteChange(before, what);
  emit('state:synced'); loadFonts().then(() => { scheduleOver(); bumpThumbs(); }); redrawAll(true); drawTexture(); commitHistory();
  if(!quiet) toast(`${v.label.replace(/^Variante \d+ : /, 'Variante adoptée : ').replace(/^Proposition \d+ : /, 'Proposition adoptée : ')} · « Annuler » pour revenir`);
}
