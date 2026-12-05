/* City Map Studio — src/view/thumbnails (#118). */
import type {Ctx2D} from '../core/canvas.js';
import {Rect} from '../core/geo/geo.js';
import {drawPoster} from '../render/poster.js';
import {drawToned} from '../render/compose.js';
import {withState} from '../core/doc/store.js';
import {doc} from '../core/doc/state.js';
/** Carte schématique des vignettes, passée par le tirage de l'affiche (#189) */
const thumbMap=(c: Ctx2D,r: Rect)=>drawToned(c,r,doc.style.print||'none',doc.style.colors,(c,r)=>sketchMap(c as Ctx2D,r));
const sketchMap=(c: Ctx2D,r: Rect)=>{ c.strokeStyle=doc.style.colors.roadMinor; c.globalAlpha=.35; c.lineWidth=.5; for(let i=0;i<14;i++){c.beginPath();c.moveTo(r.x+i*7,r.y);c.lineTo(r.x+i*7-20,r.y+r.h);c.stroke();c.beginPath();c.moveTo(r.x,r.y+i*8);c.lineTo(r.x+r.w,r.y+i*8+6);c.stroke()} c.globalAlpha=1; c.fillStyle=doc.style.colors.water; c.fillRect(r.x,r.y+r.h*0.45,r.w,r.h*0.08); };
function thumb(cv: HTMLCanvasElement,patch: Record<string, unknown>){ const land=doc.output.orientation==='landscape'; if(cv.width!==(land?99:70)){ cv.width=land?99:70; cv.height=land?70:99; }
  const ctx=cv.getContext('2d')!; withState(patch,()=>{ drawPoster(ctx,cv.width,cv.height,'all',thumbMap); drawPoster(ctx,cv.width,cv.height,'over'); }); }
/** Exécute fn avec un état provisoirement modifié (vignettes) */
/** Vignettes : drawPoster lit l'état global ; il est modifié le temps d'un rendu SYNCHRONE puis rétabli.
 *  Une fonction asynchrone rendrait la main avec l'état modifié : elle est refusée. */

export {thumb, thumbMap};