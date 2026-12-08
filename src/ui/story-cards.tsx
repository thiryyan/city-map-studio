/* City Map Studio — Cartes « Histoire » (Horizon 4, lot 3, #151) : une carte par occasion (src/content/stories.ts), en tête de L'histoire
 * et sur le premier écran d'Express. Un toucher applique l'histoire (textes + ambiance, une seule étape d'historique) ; aucune carte n'est
 * « choisie » ensuite : une histoire est un raccourci, le document ne la mémorise pas. */
import {STORIES} from '../content/stories.js';
import {resetAll} from './panel.js';
import {ownTexts, applyStory} from '../features/presets.js';

export function StoryCards({id, onPick}: {id: string; onPick?: (key: string) => void}) {
  return <div class="fonts stories" id={id} role="group" aria-label="Histoires">
    {STORIES.map(([k, n, d]) => <button type="button" key={k} data-v={k} onClick={() => { applyStory(k); onPick?.(k); }}>
      <b>{n}</b><small>{d}</small></button>)}
    <button type="button" data-v="mes-textes" id="story-own" onClick={() => { resetAll(ownTexts()); onPick?.('mes-textes'); }}>
      <b>Mes textes seuls</b><small>Histoire vide : seulement ce que vous avez saisi</small></button>
  </div>;
}
