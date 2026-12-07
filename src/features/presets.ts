/* City Map Studio — Ambiances, histoires, gabarit, orientation, format (#118, issu de features.ts). */
import {emit} from '../core/events.js';
import {$, setSeg, toast} from '../core/dom.js';
import {AMBIANCES, THEMES, type Ambiance} from '../content/config.js';
import {KIND_LABELS, STORIES} from '../content/stories.js';
import {DEFAULT_DOC, type PosterDoc} from '../core/doc/schema.js';
import {commitHistory} from '../core/doc/history.js';
import {drawTexture, layoutPreview, redrawAll, scheduleOver} from '../view/preview.js';
import {isoFromFr} from '../core/text.js';
import {loadFonts} from '../render/fonts.js';
import {cmpSnap, noteChange} from './compare.js';
import {onUi} from '../core/port.js';
import {bumpThumbs} from '../core/thumbs.js';
import {update} from '../core/doc/store.js';
import {saveState} from '../storage/documents.js';
import {doc, ui} from '../core/doc/state.js';
import {needsPlace2, needsSky, traitsOf} from '../content/layouts/index.js';
// ---------- Ambiances et histoires ----------
/** Cœur d'une ambiance : réglages posés dans le document, sans étape d'historique ni message ; renvoie les parties changées */
function ambianceCore(p: Ambiance): string[] {
  // Seulement ce qui existe dans le type d'affiche courant (#77) : rien ne change en silence pour un autre type.
  // Illustration : ni carte ni repère ; Carte + illustration : sans gabarit (la composition en tient lieu).
  const map=doc.kind==='map', withMap=doc.kind!=='illustration', parts=['thème','polices','papier'];
  update(_s=>(_s.style.theme=p.theme)); update(_s=>(_s.style.colors={...THEMES[p.theme].c})); update(_s=>(_s.style.typography.font=p.font)); update(_s=>(_s.style.typography.fontTitle=p.fontTitle)); update(_s=>(_s.style.typography.illusText.style='auto')); update(_s=>(_s.style.texture=p.texture)); update(_s=>(_s.style.folds=!!p.folds));
  const fx={...DEFAULT_DOC.style.effects,...(p.fx||{})};
  if(withMap){ update(_s=>(_s.style.markerStyle=p.markerStyle)); update(_s=>(_s.style.effects=fx)); update(_s=>(_s.style.ornaments={...DEFAULT_DOC.style.ornaments,...(p.orn||{})})); parts.push('repère','effets'); }
  else update(_s=>(_s.style.effects.foil=fx.foil));   // dorure des textes : seul effet d'une affiche illustrée
  if(map){ setLayout(p.layout,true); parts.push('gabarit'); }
  return parts;
}
/** Après un changement de réglages visuels : état relu, polices chargées, aperçu, vignettes et papier redessinés */
function refreshLook(): void {
  emit('state:synced'); loadFonts().then(()=>{ scheduleOver(); bumpThumbs(); }); redrawAll(true); drawTexture();
}
function applyAmbiance(k: string){
  const a=AMBIANCES.find(x=>x[0]===k); if(!a) return; const p=a[2];
  commitHistory(0);   // étape d'historique explicite : un choix fait juste après le démarrage reste annulable
  const before=cmpSnap();
  const parts=ambianceCore(p);
  noteChange(before,`l'ambiance « ${a[1]} »`);
  refreshLook(); commitHistory();
  toast(`Ambiance « ${a[1]} » : ${parts.slice(0,-1).join(', ')} et ${parts.at(-1)} · « Annuler » pour revenir`);
}
/** Histoire (#151) : textes de l'occasion (dédicace, noms d'exemple, date affichée) et ambiance associée, en UNE étape d'historique annulable.
 *  Raccourci appliqué une fois : le document ne mémorise pas l'histoire. Les noms saisis ne sont jamais remplacés ; la date saisie est
 *  conservée, jamais inventée ; le type d'affiche n'est jamais changé en silence : s'il diffère du type conseillé, le message le dit. */
function applyStory(k: string){
  const s=STORIES.find(x=>x[0]===k), a=s && AMBIANCES.find(x=>x[0]===s[4]); if(!s || !a) return;
  const [,name,ded,names,,kind,chrono]=s;
  commitHistory(0);
  const before=cmpSnap();
  update(_s=>(_s.texts.dedication=ded)); update(_s=>(_s.style.typography.show.dedication=true));
  if(!doc.texts.names.trim() || STORIES.some(x=>x[3]===doc.texts.names)){ update(_s=>(_s.texts.names=names)); update(_s=>(_s.style.typography.show.names=true)); }
  if(doc.texts.date.trim()) update(_s=>(_s.style.typography.show.date=true));
  ambianceCore(a[2]);
  if(chrono){ update(_s=>(_s.places.numbered=true)); update(_s=>(_s.places.linkMarkers=true)); }   // Chronologie (#152) : lieux numérotés et reliés
  noteChange(before,`l'histoire « ${name} »`);
  refreshLook(); commitHistory();
  toast(`Histoire « ${name} » appliquée${chrono && !doc.places.markers2.length ? ' · ajoutez vos lieux dans « Le lieu »' : ''}${kind && doc.kind!==kind ? ` · type conseillé : ${KIND_LABELS[kind]}` : ''} · « Annuler » pour revenir`);
}
/** « Mes textes seuls » : une histoire vide. Seuls restent affichés les textes que vous avez saisis ; les textes d'exemple (ceux de l'affiche neuve et ceux
 *  des histoires) sont vidés et leur ligne masquée. Ni ambiance, ni polices, ni gabarit ne changent. Une seule étape d'historique annulable. */
function applyOwnTexts(){
  const D=DEFAULT_DOC.texts, example=new Set<string>([D.title,D.subtitle,D.dedication,D.names,D.date,...STORIES.flatMap(x=>[x[2],x[3]])]);
  commitHistory(0);
  const before=cmpSnap(); let kept=0;
  for(const k of ['title','subtitle','dedication','names','date'] as const){
    const v=(doc.texts as Record<string,string>)[k].trim(), own=!!v && !example.has(v);
    if(!own) update(_s=>((_s.texts as Record<string,string>)[k]=''));
    update(_s=>(_s.style.typography.show[k]=own)); if(own) kept++;
  }
  noteChange(before,'l\'histoire « Mes textes seuls »');
  refreshLook(); commitHistory();
  toast(kept ? `Mes textes seuls : ${kept} texte${kept>1?'s':''} conservé${kept>1?'s':''}, les exemples sont retirés · « Annuler » pour revenir` : 'Mes textes seuls : aucun texte à conserver pour l\'instant, saisissez-les dans « Vos textes » · « Annuler » pour revenir');
}
/** Gabarit : met à jour l'état propre à certains gabarits (deux lieux, ciel), puis l'aperçu */
function setLayout(k: string,quiet?: boolean){
  update(_s=>(_s.style.layout=k));
  if(needsPlace2(k) && !doc.places.place2) update(_s=>(_s.places.place2={center:{...doc.places.center},zoom:doc.places.zoom,marker:{...doc.places.marker},bearing:doc.places.bearing,pitch:doc.places.pitch}));
  if(!needsPlace2(k) && (doc.places.active||0)===1) { update(_s=>(_s.places.active=0)); const o=doc.places.place2; update(_s=>(_s.places.place2={center:doc.places.center,zoom:doc.places.zoom,marker:doc.places.marker,bearing:doc.places.bearing,pitch:doc.places.pitch})); update(_s=>(_s.places.center=o!.center)); update(_s=>(_s.places.zoom=o!.zoom)); update(_s=>(_s.places.marker=o!.marker)); update(_s=>(_s.places.bearing=o!.bearing??0)); update(_s=>(_s.places.pitch=o!.pitch??0)); }
  if(needsSky(k) && !doc.places.sky.when){ update(_s=>(_s.places.sky.when=(isoFromFr(doc.texts.date)||new Date().toISOString().slice(0,10))+'T22:00')); }
  ui.snap=null; bumpThumbs(); updateLayoutUI(); layoutPreview(); saveState();
  if(!quiet && needsPlace2(k)) toast('Deux lieux : touchez la seconde carte pour la cadrer et y placer son repère');
}
function setOrient(v: string){ update(_s=>(_s.output.orientation=v as PosterDoc['output']['orientation'])); setSeg('orient-seg',v); ui.snap=null; bumpThumbs(); layoutPreview(); saveState(); }
/** Format d'impression : le rapport de l'affiche peut changer (50 × 70 cm) ; aperçu et vignettes suivent */
function setFormat(v: string){ update(_s=>(_s.output.format=v)); setSeg('format-seg',v); ui.snap=null; bumpThumbs(); layoutPreview(); saveState(); }
/** Retour à la ligne de la dédicace : la carte peut céder de la hauteur (geom), d'où la mise en page complète */
function setDedWrap(v: string){ update(_s=>(_s.style.typography.dedWrap=v as PosterDoc['style']['typography']['dedWrap'])); setSeg('ded-wrap-seg',v); ui.snap=null; bumpThumbs(); layoutPreview(); saveState(); }
function setFileType(v: string){ update(_s=>(_s.output.fileType=v as PosterDoc['output']['fileType'])); setSeg('file-seg',v); saveState(); }
/** Sections visibles selon le gabarit */
function updateLayoutUI(){
  const L=doc.style.layout;
  // Marge et contour (#77) : en Carte, selon le gabarit ; en Carte + illustration, médaillon (contour) et vignette (marge)
  const mix=doc.kind==='map-illustration', cp=doc.illustration.mix?.compo;
  $('ring-tog').hidden=mix ? cp!=='medallion' : !traitsOf(L).ring;
  $('margin-box').hidden=mix && cp!=='vignette';
  $('mix-form-h').hidden=$('mix-form-hint').hidden=mix && cp!=='medallion' && cp!=='vignette';
  $('mix-form-hint').textContent=cp==='medallion' ? 'Médaillon : trait autour de la forme de la carte.' : cp==='vignette' ? 'Vignette : marge autour de la carte et de sa bande de texte.' : '';
}
// Demandes du port (src/core/port.ts) réalisées ici
onUi('setDedWrap', setDedWrap);

export {applyAmbiance, applyOwnTexts, applyStory, setDedWrap, setFileType, setFormat, setLayout, setOrient, updateLayoutUI};
