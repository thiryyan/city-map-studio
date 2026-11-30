/* City Map Studio — Interface des textes des modes illustrés : présentations, ornements, zones, ordre des lignes (extrait de features/illustration.ts, #119). */
import {toast} from '../core/dom.js';
import {update} from '../core/doc/store.js';
import {scheduleOver} from '../view/preview.js';
import type {PosBag} from '../core/doc/schema.js';
import {arcShape, mapMoved, posOf, zoneOf} from '../render/illustration-text.js';
import {saveState} from '../storage/documents.js';
import {doc} from '../core/doc/state.js';
import {PosterDoc} from '../core/doc/schema.js';
import {traitsOf} from '../content/layouts/index.js';

// ---------- Interface ----------
export const SW_TEXT=[['auto','Auto : couleur Texte du thème'],['#24365A','Bleu nuit'],['#2C2A29','Encre'],['#B5654B','Terracotta'],['#F3EAD8','Crème'],['#FFFFFF','Blanc']];
export const SW_SHADOW=[['auto','Auto : aucune en Carte, couleur du papier sur une illustration'],['','Sans ombre'],['#F3EAD8','Crème'],['#D9CDB5','Sable'],['#C5A059','Or'],['#24365A','Bleu nuit'],['#2C2A29','Encre']];
export const SW_OUTLINE=[['','Sans contour'],['#24365A','Bleu nuit'],['#2C2A29','Encre'],['#F3EAD8','Crème'],['#FFFFFF','Blanc'],['#C5A059','Or']];
export const POS_NAMES: Record<string, string>={top:'en haut',middle:'au milieu',bottom:'en bas'}, COL_NAMES: Record<string, string>={left:'à gauche',center:'au centre',right:'à droite'};
export const POS_ARROWS=['↖','↑','↗','←','•','→','↙','↓','↘'];
// Présentations des blocs (#86) : nom et description (bulle)
export const DECO_NAMES: Record<string, string>={plain:'Texte seul',cartouche:'Cartouche',banner:'Bandeau',label:'Étiquette',capsule:'Capsule',rules:'Filets art déco',arc:'Arc',seal:'Cachet',vertical:'Vertical'};
export const DECO_TIPS: Record<string, string>={plain:'Lettres seules, avec leur ombre et leur contour',cartouche:'Plaque couleur papier encadrée d\u2019un trait, façon carte ancienne',
  banner:'Bande couleur papier sur toute la largeur de la zone',label:'Plaque couleur papier à coins coupés, façon étiquette de bagage',
  capsule:'Plaque pleine aux bouts arrondis, lettres couleur papier',rules:'Sans fond : filets au-dessus et au-dessous, losange au centre',
  arc:'Titre courbé autour de la carte ronde ou en arche',seal:'Tampon rond : titre en couronne, étoile au centre',vertical:'Titre pivoté le long d\u2019un bord'};
export const DECO_HINTS: Record<string, string>={arc:'Le titre suit la forme de la carte : une position en haut de la grille le place au-dessus, en bas au-dessous.',
  seal:'Le cachet se glisse sur l\u2019aperçu, comme un tampon ; le sous-titre court en bas de la couronne.',
  vertical:'Le titre longe le bord le plus proche : à gauche il se lit de bas en haut, à droite de haut en bas.'};
// Trait des plaques et ordre des lignes (Textes, Plus de réglages)
export const SW_FILL=[['auto','Auto : couleur du papier'],['#F3EAD8','Crème'],['#D9CDB5','Sable'],['#FFFFFF','Blanc'],['#24365A','Bleu nuit'],['#2C2A29','Encre'],['#B5654B','Terracotta'],['#C5A059','Or']];
export const SW_PLATE=[['auto','Auto : encre de la plaque (couleur papier sur la capsule, couleur des lettres pour les filets)'],['#24365A','Bleu nuit'],['#2C2A29','Encre'],['#B5654B','Terracotta'],['#C5A059','Or'],['#F3EAD8','Crème'],['#FFFFFF','Blanc']];
export const LINE_NAMES: Record<string, string>={title:'Titre',subtitle:'Sous-titre',coords:'Coordonnées',dedication:'Dédicace',names:'Noms',date:'Date'};
// Gabarits du bloc du bas (#90)
export const TPL_NAMES: Record<string, string>={classic:'Classique',stack:'Empilé',line:'Ligne unique',souvenir:'Souvenir',notebook:'Carnet',columns:'Colonnes'};
export const TPL_TIPS: Record<string, string>={classic:'Lignes empilées : dédicace, noms, date · coordonnées',stack:'Une ligne par information, les unes sous les autres : dédicace, noms, date, coordonnées',line:'Tout sur une ligne : dédicace · noms · date · coordonnées',
  souvenir:'Dédicace | noms à gauche, date et coordonnées à droite',notebook:'Aligné à gauche : noms en grand, filet, dédicace, date · coordonnées',
  columns:'Date à gauche, dédicace et noms au centre, coordonnées à droite'};
/** Mise en forme du bloc du bas. Comme une présentation, elle sort le bloc du gabarit (Carte) ou de la bande (Vignette). */
export function setTpl(v: PosBag['ftpl']){
  const P=posOf();
  update(()=>{ P.ftpl=v; });
  if(v!=='classic' && doc.kind==='map' && !mapMoved().foot){ update(()=>Object.assign(P,{fpos:'bottom-center',ffree:null})); toast('Lignes du bas posées sur l\u2019affiche, hors du gabarit'); }
  if(v!=='classic' && doc.kind==='map-illustration' && doc.illustration.mix.compo==='vignette' && zoneOf('foot')==='illustration'){ update(()=>{ P.zone={...P.zone!,foot:'map'}; P.ffree=null; }); toast('Lignes du bas posées sur la carte'); }
  scheduleOver(); saveState();
}
/** Mises en page prêtes (#86) : elles ne font que remplir zone, position et présentation */
export const PRESETS: [string, (s: PosterDoc)=>boolean, (P: PosBag)=>void][]=[
  ['Titre en cartouche sur la carte', (s: PosterDoc)=>s.kind==='map-illustration' || (s.kind==='map' && !traitsOf(s.style.layout).letters),
    P=>Object.assign(P,{pos:'top-center',free:null},{deco:{...P.deco,title:'cartouche'}},P.zone ? {zone:{...P.zone,title:'map'}} : {})],
  ['Bandeau à la jonction', (s: PosterDoc)=>s.kind==='map-illustration' && ['stacked','fade'].includes(s.illustration.mix.compo),
    P=>Object.assign(P,{pos:'middle-center',free:{x:0.5,y:doc.illustration.mix.compo==='fade' ? 0.62 : doc.illustration.mix.split==='two-thirds' ? 2/3 : 0.5},deco:{...P.deco,title:'banner'},zone:{...P.zone,title:'poster'}})],
  ['Titre en arc sur le médaillon', (s: PosterDoc)=>!!arcShape(s),
    P=>Object.assign(P,{pos:doc.kind==='map' ? 'middle-center' : doc.illustration.mix.pos==='top' ? 'bottom-center' : 'top-center',free:null,deco:{...P.deco,title:'arc'}},P.zone ? {zone:{...P.zone,title:'illustration'}} : {})],
  ['Cachet en coin', (s: PosterDoc)=>s.kind==='map-illustration' || (s.kind==='map' && !traitsOf(s.style.layout).letters),
    P=>Object.assign(P,{pos:'top-right',free:null,deco:{...P.deco,title:'seal'}},P.zone ? {zone:{...P.zone,title:'map'}} : {})]];
/** Présentation d'un bloc. Un bloc encore dans le gabarit (Carte) ou dans la bande de la vignette en sort pour la recevoir. */
export function setDeco(k: string,d: string){update(()=>{
  const P=posOf(); P.deco={...P.deco,[k]:d};
  if(d!=='plain' && doc.kind==='map' && !mapMoved()[k]){
    if(k==='title') Object.assign(P,{pos:d==='arc' ? 'middle-center' : d==='seal' ? 'top-right' : 'top-center',free:null}); else Object.assign(P,{fpos:'bottom-center',ffree:null});
    toast(k==='title' ? 'Titre posé sur l\u2019affiche, hors du gabarit' : 'Lignes du bas posées sur l\u2019affiche, hors du gabarit');
  }
  if(d!=='plain' && doc.kind==='map-illustration' && doc.illustration.mix.compo==='vignette' && zoneOf(k)==='illustration'){
    P.zone={...P.zone!,[k]:'map'}; if(k==='title') P.free=null; else P.ffree=null;
    toast(k==='title' ? 'Titre posé sur la carte' : 'Lignes du bas posées sur la carte');
  }
  scheduleOver(); saveState();
});}
/** Zone d'un bloc (Carte + illustration) : la position libre, relative à l'ancienne zone, est oubliée */
export function setZone(k: string,z: string){
  update(_s=>{ const P=_s.style.typography.illusText.mix; P.zone={...P.zone,[k]:z}; if(k==='title') P.free=null; else P.ffree=null; });
  scheduleOver(); saveState();
}
/** Position d'un bloc ('title' | 'foot') : une des 9 positions, ou 'auto' (bas : à l'opposé du titre ; Carte : dans le gabarit) */
export function setPos(k: string,p: string){update(()=>{
  Object.assign(posOf(),k==='title' ? {pos:p,free:null} : {fpos:p,ffree:null});
  scheduleOver(); saveState();
});}
