/* City Map Studio — Carte GPU interactive (#187, lots 10 et 11, extrait de map/engines.ts) : tirage de chaque image et noms lus
 * dans les tuiles ; cadre de référence de la carte (#189). */
import {doc} from '../core/scene.js';
import {ui} from '../core/doc/state.js';
import {$} from '../core/dom.js';
import {REF_W} from '../content/config.js';
import {finishMap, mapFinishOn} from '../render/marker-fade.js';
import {labelsFromTiles, type MapLabel} from '../render/map-labels.js';
import {type MlMap, mlMap} from './map-state.js';

/** Carte interactive (#189) : dessinée dans un cadre de largeur de référence (REF_W px CSS) au zoom même de l'affiche, puis réduite
 *  par CSS à la taille du cadre de l'aperçu, sa densité de pixels compensée. Elle charge donc les mêmes tuiles (même niveau de détail :
 *  bâtiments, petites rues, contours) et reçoit le même style que l'export : l'aperçu agrandi ou exporté ne change pas d'allure. */
export const mlZoom = () => doc.places.zoom;
/** Échelle de l'aperçu (largeur du cadre / REF_W) et densité de pixels de la carte interactive */
export const mlScale = () => (ui.slotCss.w||300)/REF_W, mlPixelRatio = () => (ui.dpr||window.devicePixelRatio||1)*mlScale();
/** Cadre de référence de la carte interactive : REF_W px CSS de large, réduit à la taille du cadre de l'aperçu */
export function mlFrame(){
  const k=mlScale(), r=(ui.slotCss.h||300)/(ui.slotCss.w||300), el=$('ml-map');
  Object.assign(el.style,{width:REF_W+'px',height:Math.round(REF_W*r)+'px',transformOrigin:'0 0',transform:`scale(${k})`});
}

/** Noms sur la carte (#187, lot 11) : demandés ? Noms lus dans les tuiles de la carte GPU interactive */
export const labelsOn=()=>{ const o=doc.style.mapLabels; return !!o && (o.quarters||o.water||o.streets); };
export const mlLive: {labels: MapLabel[] | null}={labels:null};
/** Relit les noms de la carte interactive (réglage changé) */
export function mlRefreshLabels(){ mlLive.labels = labelsOn() && mlMap ? labelsFromTiles(mlMap as never) : null; }

/** Tirage et dégradé du repère de la carte GPU interactive : la carte WebGL est copiée à chaque image dans un canvas posé dessus, puis retaillée
 *  par la même fonction que l'export (src/render/print-tone.ts) ; masqué sans tirage */
export function toneLive(map: Pick<MlMap,'getCanvas'|'getContainer'>){
  const box=map.getContainer(), view=doc.kind==='illustration' ? null : doc.places;   // couleur en dégradé du repère (#187, lot 19), puis tirage
  let cv=box.querySelector<HTMLCanvasElement>('canvas.tone-live');
  if(!mapFinishOn(view)){ if(cv) cv.hidden=true; return; }
  const src=map.getCanvas();
  if(!cv){ cv=document.createElement('canvas'); cv.className='tone-live'; cv.setAttribute('aria-hidden','true'); box.appendChild(cv); }
  if(cv.width!==src.width || cv.height!==src.height){ cv.width=src.width; cv.height=src.height; }
  cv.hidden=false; const x=cv.getContext('2d',{willReadFrequently:true})!;
  x.drawImage(src,0,0); finishMap(x,cv.width,cv.height,view);
}
