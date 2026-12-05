/* City Map Studio — Carte GPU interactive (#187, lots 10 et 11, extrait de map/engines.ts) : tirage de chaque image et noms lus
 * dans les tuiles. */
import {doc} from '../core/scene.js';
import {toneRect} from '../render/print-tone.js';
import {labelsFromTiles, type MapLabel} from '../render/map-labels.js';
import {type MlMap, mlMap} from './map-state.js';

/** Noms sur la carte (#187, lot 11) : demandés ? Noms lus dans les tuiles de la carte GPU interactive */
export const labelsOn=()=>{ const o=doc.style.mapLabels; return !!o && (o.quarters||o.water||o.streets); };
export const mlLive: {labels: MapLabel[] | null}={labels:null};
/** Relit les noms de la carte interactive (réglage changé) */
export function mlRefreshLabels(){ mlLive.labels = labelsOn() && mlMap ? labelsFromTiles(mlMap as never) : null; }

/** Tirage de la carte GPU interactive : la carte WebGL est copiée à chaque image dans un canvas posé dessus, puis retaillée
 *  par la même fonction que l'export (src/render/print-tone.ts) ; masqué sans tirage */
export function toneLive(map: Pick<MlMap,'getCanvas'|'getContainer'>){
  const tone=doc.style.print||'none', box=map.getContainer();
  let cv=box.querySelector<HTMLCanvasElement>('canvas.tone-live');
  if(tone==='none'){ if(cv) cv.hidden=true; return; }
  const src=map.getCanvas();
  if(!cv){ cv=document.createElement('canvas'); cv.className='tone-live'; cv.setAttribute('aria-hidden','true'); box.appendChild(cv); }
  if(cv.width!==src.width || cv.height!==src.height){ cv.width=src.width; cv.height=src.height; }
  cv.hidden=false; const x=cv.getContext('2d',{willReadFrequently:true})!;
  x.drawImage(src,0,0); toneRect(x,0,0,cv.width,cv.height,tone,doc.style.colors);
}
