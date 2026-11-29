/* City Map Studio — Ambiances, modèles de texte, gabarit, orientation, format (#118, issu de features.ts). */
import {$, setSeg, toast} from '../core/dom.js';
import {AMBIANCES, EXPORT_MAX_DPI, OCCASIONS, THEMES} from '../content/config.js';
import {DEFAULT_DOC, type PosterDoc} from '../core/doc/schema.js';
import {commitHistory} from '../core/doc/history.js';
import {contrast} from '../core/color.js';
import {drawTexture, layoutPreview, redrawAll, scheduleOver} from '../view/preview.js';
import {exportSpec} from '../core/geo/geo.js';
import {isoFromFr} from '../core/text.js';
import {loadFonts} from '../render/fonts.js';
import {renderPlaces} from './places.js';
import {cmpSnap, noteChange} from './compare.js';
import {onUi, refreshCards, syncInputs} from '../core/port.js';
import {update} from '../core/doc/store.js';
import {saveState} from '../storage/documents.js';
import {doc, ui} from '../core/doc/state.js';
// ---------- Ambiances et modèles de texte ----------
function applyAmbiance(k: string){
  const a=AMBIANCES.find(x=>x[0]===k); if(!a) return; const p=a[2];
  commitHistory(0);   // étape d'historique explicite : un choix fait juste après le démarrage reste annulable
  const before=cmpSnap();
  // Seulement ce qui existe dans le type d'affiche courant (#77) : rien ne change en silence pour un autre type.
  // Illustration : ni carte ni repère ; Carte + illustration : sans gabarit (la composition en tient lieu).
  const map=doc.kind==='map', withMap=doc.kind!=='illustration', parts=['thème','polices','papier'];
  update(_s=>(_s.style.theme=p.theme)); update(_s=>(_s.style.colors={...THEMES[p.theme].c})); update(_s=>(_s.style.typography.font=p.font)); update(_s=>(_s.style.typography.fontTitle=p.fontTitle)); update(_s=>(_s.style.typography.illusText.style='auto')); update(_s=>(_s.style.texture=p.texture)); update(_s=>(_s.style.folds=!!p.folds));
  const fx={...DEFAULT_DOC.style.effects,...(p.fx||{})};
  if(withMap){ update(_s=>(_s.style.markerStyle=p.markerStyle)); update(_s=>(_s.style.effects=fx)); update(_s=>(_s.style.ornaments={...DEFAULT_DOC.style.ornaments,...(p.orn||{})})); parts.push('repère','effets'); }
  else update(_s=>(_s.style.effects.foil=fx.foil));   // dorure des textes : seul effet d'une affiche illustrée
  if(map){ setLayout(p.layout,true); parts.push('gabarit'); }
  noteChange(before,`l'ambiance « ${a[1]} »`);
  syncInputs(); loadFonts().then(()=>{ scheduleOver(); refreshCards(); }); redrawAll(true); drawTexture(); commitHistory();
  toast(`Ambiance « ${a[1]} » : ${parts.slice(0,-1).join(', ')} et ${parts.at(-1)} · « Annuler » pour revenir`);
}
function applyOccasion(k: string){
  const o=OCCASIONS.find(x=>x[0]===k); if(!o) return; commitHistory(0);
  const before=cmpSnap();
  update(_s=>(_s.texts.dedication=o[2])); update(_s=>(_s.style.typography.show.dedication=true));
  if(!doc.texts.names.trim() || OCCASIONS.some(x=>x[3]===doc.texts.names)) update(_s=>(_s.texts.names=o[3]));
  noteChange(before,`le modèle « ${o[1]} »`);
  syncInputs(); scheduleOver(); commitHistory(); toast(`Modèle « ${o[1]} » appliqué · « Annuler » pour revenir`);
}
/** Gabarit : met à jour l'état propre à certains gabarits (deux lieux, ciel), puis l'aperçu */
function setLayout(k: string,quiet?: boolean){
  update(_s=>(_s.style.layout=k));
  if(k==='diptych' && !doc.places.place2) update(_s=>(_s.places.place2={center:{...doc.places.center},zoom:doc.places.zoom,marker:{...doc.places.marker}}));
  if(k!=='diptych' && (doc.places.active||0)===1) { update(_s=>(_s.places.active=0)); const o=doc.places.place2; update(_s=>(_s.places.place2={center:doc.places.center,zoom:doc.places.zoom,marker:doc.places.marker})); update(_s=>(_s.places.center=o!.center)); update(_s=>(_s.places.zoom=o!.zoom)); update(_s=>(_s.places.marker=o!.marker)); }
  if(k==='sky' && !doc.places.sky.when){ update(_s=>(_s.places.sky.when=(isoFromFr(doc.texts.date)||new Date().toISOString().slice(0,10))+'T22:00')); }
  ui.snap=null; refreshCards(); updateLayoutUI(); layoutPreview(); saveState();
  if(!quiet && k==='diptych') toast('Deux lieux : touchez la seconde carte pour la cadrer et y placer son repère');
}
function setOrient(v: string){ update(_s=>(_s.output.orientation=v as PosterDoc['output']['orientation'])); setSeg('orientSeg',v); updateExportLabel(); ui.snap=null; refreshCards(); layoutPreview(); saveState(); }
/** Format d'impression : le rapport de l'affiche peut changer (50 × 70 cm) ; aperçu et vignettes suivent */
function setFormat(v: string){ update(_s=>(_s.output.format=v)); setSeg('formatSeg',v); updateExportLabel(); ui.snap=null; refreshCards(); layoutPreview(); saveState(); }
/** Retour à la ligne de la dédicace : la carte peut céder de la hauteur (geom), d'où la mise en page complète */
function setDedWrap(v: string){ update(_s=>(_s.style.typography.dedWrap=v as PosterDoc['style']['typography']['dedWrap'])); setSeg('dedWrapSeg',v); ui.snap=null; refreshCards(); layoutPreview(); saveState(); }
function setFileType(v: string){ update(_s=>(_s.output.fileType=v as PosterDoc['output']['fileType'])); setSeg('fileSeg',v); updateExportLabel(); saveState(); }
/** Dimensions affichées sur le bouton d'export et sous le choix du format : suivent le format et l'orientation */
function updateExportLabel(){
  const e=exportSpec(), pdf=doc.output.fileType==='pdf', cm=(v: number)=>(v/10).toLocaleString('fr-FR');
  $('exportDims').textContent=`\u00a0· ${e.W} × ${e.H} px`;
  $('exportDpi').textContent=`\u00a0· ${e.key==='a4'?'':e.name+' · '}${e.dpi} DPI${pdf?' · PDF':''}`;
  $('formatHint').textContent=`${/^a\d/.test(e.key)?`${e.name} (${cm(e.mm[0])} × ${cm(e.mm[1])} cm)`:e.name} : ${e.W} × ${e.H} px à ${e.dpi} DPI`
    +(e.dpi<EXPORT_MAX_DPI?` — résolution abaissée pour rester dans la limite de mémoire des images de cet appareil ; amplement suffisante vue à distance.`:'.')
    +(pdf?' Document PDF à la taille exacte d\'impression (image JPEG haute qualité).':' Image PNG sans perte.')
    +(e.key==='10x15'?' Tirage photo : sans marge de fond perdu, au format exact de 10 × 15 cm.':'');
}
/** Sections visibles selon le gabarit */
function updateLayoutUI(){
  const L=doc.style.layout;
  // Marge et contour (#77) : en Carte, selon le gabarit ; en Carte + illustration, médaillon (contour) et vignette (marge)
  const mix=doc.kind==='map-illustration', cp=doc.illustration.mix?.compo;
  $('ringTog').hidden=mix ? cp!=='medallion' : !['medallion','heart','arch'].includes(L);
  $('marginBox').hidden=mix && cp!=='vignette';
  $('mixFormH').hidden=$('mixFormHint').hidden=mix && cp!=='medallion' && cp!=='vignette';
  $('mixFormHint').textContent=cp==='medallion' ? 'Médaillon : trait autour de la forme de la carte.' : cp==='vignette' ? 'Vignette : marge autour de la carte et de sa bande de texte.' : '';
  $('skyBox').hidden=L!=='sky'; $('placeBox').hidden=L!=='diptych'; $('labelsBox').hidden=L!=='diptych';
  setSeg('placeSeg',String(doc.places.active||0));
  if(L==='sky'){ $('skyWhen').value=doc.places.sky.when; $('skyTz').value=String(doc.places.sky.tz); }
  if($('mList')) renderPlaces();
}
/** Contraste à l'impression : avertit quand des éléments se distinguent mal */
function updateContrast(){
  const c=doc.style.colors, w=[];
  if(contrast(c.roadMajor,c.land)<3) w.push('les rues principales ressortent peu sur la terre');
  if(contrast(c.text,c.paper)<4.5) w.push('le texte manque de contraste avec le papier');
  if(contrast(c.marker,c.land)<1.8) w.push('le repère se distingue mal de la carte');
  $('contrastWarn').textContent = w.length ? '⚠ À l\'impression, '+w.join(' ; ')+'.' : '';
}

// Demandes du port (src/core/port.ts) réalisées ici
onUi('setDedWrap', setDedWrap);

export {applyAmbiance, applyOccasion, setDedWrap, setFileType, setFormat, setLayout, setOrient, updateContrast, updateExportLabel, updateLayoutUI};
