/* City Map Studio — Écriture d'un réglage depuis le panneau (#126).
 * Une seule chaîne pour les champs liés du balisage (`data-k`) et pour les composants d'étape : écriture par update, valeurs lues,
 * comparaison « avant / après » des effets, puis le rafraîchissement que le réglage demande (aperçu, texture, ciel, calques…). */
import {cmpSnap, COMPARE, noteChange} from '../features/compare.js';
import {update} from '../core/doc/store.js';
import {doc, ui} from '../core/doc/state.js';
import {emit} from '../core/events.js';
import {setPath} from '../core/path.js';
import {saveState} from '../storage/documents.js';
import {mlRefreshLabels} from '../map/engines.js';
import {changed, drawTexture, drawUnder, layoutPreview, redrawAll, renderMap} from '../view/preview.js';

/** Écrit le réglage `k` ; `el` (la case ou le curseur touché) donne l'étiquette de la comparaison pour les effets, ornements et plis */
export function applyField(k: string, v: unknown, el?: HTMLInputElement): void {
  const cmpLabel = el && el.type === 'checkbox' && /^style\.(effects|ornaments)\.|^style\.folds$/.test(k) ? COMPARE.fxLabel(el, k) : '', before = cmpLabel && cmpSnap();
  update(s => setPath(s, k, v)); 
  if (cmpLabel) noteChange(before as ReturnType<typeof cmpSnap>, cmpLabel);
  if (k.startsWith('places.sky.') || k.startsWith('style.sky.')) { drawUnder(); saveState(); return; }
  if (k === 'style.folds') { drawTexture(); saveState(); return; }
  if (k === 'places.bearing' || k === 'places.pitch') { drawUnder(); renderMap(true); changed(); return; }   // orientation (#187) : la carte interactive tourne aussi
  if (k === 'style.focusRadius') { if (doc.style.effects.quarter || doc.style.effects.gradient) { ui.snap = null; redrawAll(true); } else changed(); return; }   // dégradé du repère (#187, lot 19) : la carte se retaille
  if (k === 'places.numbered' || k === 'places.linkMarkers') { changed(); return; }
  if (k.startsWith('style.overflow.') || k.startsWith('style.loupe.') || k.startsWith('style.halo.') || k.startsWith('style.zoneStyle.') || k.startsWith('style.noteStyle.')) { changed(); return; }   // débord du cadre (#187, lot 12) : couche du dessus seulement
  if (k.startsWith('style.mapLabels.')) { mlRefreshLabels(); ui.snap = null; renderMap(false); changed(); return; }   // noms sur la carte (#187, lot 11) : couche du dessus seulement
  if (k.startsWith('illustration.') || k.startsWith('style.typography.illusText.')) { emit('illus:input', k); return; }   // modes illustrés (src/ui/illustration.ts)
  if (k.startsWith('style.layers.') || k.startsWith('style.effects.') || k.startsWith('style.layerTone.') || k.startsWith('style.shadow.') || k.startsWith('style.halftone.') || k.startsWith('style.coast.') || k === 'style.layerOrder' || k === 'style.print') { ui.snap = null; redrawAll(true); }
  else if (k === 'style.margin') { layoutPreview(); saveState(); }
  else if (k === 'style.stroke' || k === 'style.waterScale' || k.startsWith('style.trace.')) { redrawAll(true); }
  else { changed(); }
}
/** Compatibilité des composants d'étape : écrit un réglage sans élément (pas de comparaison) */
export const setField = (k: string, v: unknown) => applyField(k, v);

/** Champs liés du balisage (`data-k`) qui ne sont pas dans un composant d'étape */
export function bindFields(): void {
  document.querySelectorAll<HTMLInputElement>('[data-k]').forEach(el => {
    if (el.closest('#story-root,#place-root,#look-paper-root,#look-map-root')) return;   // les composants d'étape gèrent leurs champs
    el.addEventListener('input', () => applyField(el.dataset.k!, el.type === 'checkbox' ? el.checked : el.type === 'range' ? parseFloat(el.value) : el.value, el));
  });
}
