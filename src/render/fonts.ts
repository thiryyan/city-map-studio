/* City Map Studio — Polices de l'affiche (#118, sorti de l'interface) : chargement et vérification avant l'export. */
import {fontFaces} from '../core/canvas.js';
import {glyphs} from './poster-text.js';
import {textStyle} from './illustration-text.js';
import {FONTS} from '../content/config.js';
import {fontOf, lineFx} from './poster-text.js';
import {TEXT_STYLE_KEYS} from '../content/enums.js';
import {doc} from '../core/scene.js';
import {NOTE_FONT} from './personal-layers.js';
/** Polices utilisées par l'affiche : titre, texte, police manuscrite éventuelle ; Bebas Neue pour le titre « Vintage » des modes illustrés */
async function loadFonts(){
  try{ await Promise.all(loadFonts.used().flatMap(f=>f.load).map(f=>fontFaces!.load(f))); }catch(e){}
  glyphs.clear();   // largeurs mesurées avec une police de secours pendant le chargement
}
/** true si toutes les variantes de la famille active sont chargées (sinon l'export utiliserait une police de secours) */
loadFonts.used=()=>[fontOf('title'),fontOf('','dedication'),fontOf('','date'),...TEXT_STYLE_KEYS.flatMap(k=>{ const f=lineFx(k)?.font; return f && FONTS[f] ? [FONTS[f]] : []; }),   // typographie par texte (#197)
  ...(textStyle().vint ? [FONTS.bebas] : []),...(doc.places.notes?.some(n=>n.kind==='word') ? [FONTS[NOTE_FONT]] : [])];   // mots manuscrits (#187, lot 21)
function fontsReady(){ try{ return loadFonts.used().flatMap(f=>f.load).every(f=>fontFaces!.check(f)); }catch(e){ return true; } }


/** Dans un Worker, les polices ne viennent pas des feuilles de style de la page : on déclare les @font-face de lib/fonts/fonts.css
 *  (famille, style, graisse, plages de caractères) comme FontFace ; elles ne se chargent qu'à la demande (loadFonts), comme dans la page. */
function registerFontFaces(css: string, baseUrl: string){
  if(!fontFaces) return 0; let n=0;
  for(const m of css.matchAll(/@font-face\{([^}]*)\}/g)){
    const d=m[1], get=(k: string)=>new RegExp('(?:^|;)'+k+':([^;]*)').exec(d)?.[1]?.trim();
    const fam=get('font-family')?.replace(/^['"]|['"]$/g,''), src=/url\(([^)]*)\)/.exec(d)?.[1];
    if(!fam || !src) continue;
    const face=new FontFace(fam,`url(${new URL(src.replace(/^['"]|['"]$/g,''),baseUrl).href})`,
      {style:get('font-style')||'normal', weight:get('font-weight')||'400', display:'swap', unicodeRange:get('unicode-range')||'U+0-10FFFF'});
    fontFaces.add(face); n++;
  }
  return n;
}
export {fontsReady, loadFonts, registerFontFaces};
