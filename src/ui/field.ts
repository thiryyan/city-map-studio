/* City Map Studio — Écriture d'un réglage depuis un composant d'étape (#126) : même chaîne que les champs liés du panneau
 * (écriture par update, valeurs lues, aperçu). */
import {update} from '../core/doc/store.js';
import {setPath} from '../core/path.js';
import {changed} from '../view/preview.js';
import {syncOutputs, updateFontSamples} from './panel.js';

export function setField(k: string, v: unknown): void {
  update(s => setPath(s, k, v)); syncOutputs();
  if (k === 'texts.title' || k === 'texts.names' || k === 'texts.dedication') updateFontSamples();
  changed();
}
