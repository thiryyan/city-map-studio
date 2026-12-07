/* City Map Studio — Constantes et réglages (thèmes, polices, gabarits, état par défaut).
 * Module ES (#102), importé par src/app/main.ts ; réuni en un seul script par le build (scripts/build.mjs). */

/* =========================================================================
   City Map Studio — 100 % open source
   Licence MIT © Contributeurs de City Map Studio (cf. LICENSE)
   MapLibre GL JS (BSD-3) · OpenFreeMap (données OSM ODbL, schéma © OpenMapTiles CC-BY 4.0) · Nominatim
   ========================================================================= */

import {LAYOUT_LIST} from './layouts/index.js';

// ---------- Constantes ----------
// Formats d'impression : [clé, nom, petit côté, grand côté (mm)]. A4 et A3 ont le rapport √2 ; 50 × 70 cm, le rapport 7/5 ;
// 10 × 15 cm (tirage photo chez un labo, sans fond perdu), le rapport 3/2.
const FORMATS: [string, string, number, number][] = [['a4','A4',210,297],['a3','A3',297,420],['50x70','50 × 70 cm',500,700],['10x15','10 × 15 cm',100,150]];
const EXPORT_MAX_DPI = 300;
// Surface maximale d'un canevas d'export : 16,7 Mpx sous Safari iOS (au-delà, le canevas reste vide) ; même prudence
// sur Android (mémoire) ; 40 Mpx ailleurs. La résolution d'un grand format est abaissée (par pas de 10 DPI) pour tenir.
const CANVAS_MAX_PX = (/iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || (navigator.platform==='MacIntel' && navigator.maxTouchPoints>1)) ? 16777216 : 40e6;
const GL_TILE_MAX = 4096;   // côté maximal d'un rendu WebGL (MapLibre) : au-delà, la carte est rendue en plusieurs tuiles
const REF_W = 800;               // largeur de référence du cadre carte (zoom de référence)
const MARKER_BASE = 0.055;       // 100 % = 5,5 % de la largeur de l'affiche
const GOLD = '#C5A059';
const OFM_URL = 'https://tiles.openfreemap.org/planet';
// Attribution déclarée sur la source du style (texte statique ; affichée sous l'aperçu par #map-credit, la carte n'ayant pas de contrôle d'attribution)
const OFM_ATTRIBUTION = 'OpenFreeMap © OpenMapTiles · Données © contributeurs OpenStreetMap';
const ML_VERSION = '4.7.1';
// lib/ : copie embarquée dans le dépôt (BSD-3, cf. lib/LICENSE-maplibre-gl.txt), seule source de MapLibre (aucun CDN : CSP script-src 'self')
const ML_BASE = 'lib/';
const NOMINATIM = 'https://nominatim.openstreetmap.org/search';
// Stockage local : toutes les clés de cette version commencent par « cms3. » et sa base IndexedDB s'appelle « cms3 »
// (#100). La version classique (racine du site, même origine) garde « cityMapStudio.* » : aucune des deux ne lit
// ni n'écrit les données de l'autre.

// ---------- Types partagés (#103) ----------
/** Police : familles CSS, échelle (petit œil), graisse, manuscrite (jamais en capitales), descripteurs à charger */
export interface Font { fam: string; scale?: number; weight?: number; script?: boolean; load: string[] }
/** Couleurs d'une affiche (une par élément de COLOR_LABELS) */
export interface Colors { paper: string; land: string; water: string; park: string; building: string; roadMajor: string; roadMinor: string;
  path: string; rail: string; text: string; frame: string; marker: string }
export interface Theme { cat: string; name: string; c: Colors }

const FONTS: Record<string, Font> = {
  serif:{fam:'"Playfair Display", Georgia, "Times New Roman", serif', load:['400 20px "Playfair Display"','italic 400 20px "Playfair Display"']},
  // Garalde : élégance classique, italique calligraphique (petit œil : agrandie de 12 %, graisse 500 pour l'impression)
  garamond:{fam:'"Cormorant Garamond", Garamond, Georgia, serif', scale:1.12, weight:500, load:['500 20px "Cormorant Garamond"','italic 500 20px "Cormorant Garamond"']},
  // Géométrique Art déco : capitales élancées, esprit affiche de voyage
  deco:{fam:'"Josefin Sans", "Futura", "Century Gothic", sans-serif', scale:1.04, load:['400 20px "Josefin Sans"','italic 400 20px "Josefin Sans"']},
  sans:{fam:'Montserrat, "Helvetica Neue", Arial, sans-serif', load:['400 20px Montserrat','italic 400 20px Montserrat']},
  // Serif douce et chaleureuse
  fraunces:{fam:'Fraunces, Georgia, serif', load:['400 20px Fraunces','italic 400 20px Fraunces']},
  // Géométrique façon Futura
  jost:{fam:'Jost, Futura, "Century Gothic", sans-serif', load:['400 20px Jost','italic 400 20px Jost']},
  // Linéale condensée, capitales seules : affiche de voyage
  bebas:{fam:'"Bebas Neue", Oswald, Impact, sans-serif', scale:1.18, load:['400 20px "Bebas Neue"']},
  // Calligraphie anglaise : dédicace et noms ; jamais en capitales ni espacée (script:true), petit œil compensé
  vibes:{fam:'"Great Vibes", "Brush Script MT", cursive', scale:1.4, script:true, load:['400 20px "Great Vibes"']},
  // Gravées : lettres des inscriptions et des cartes anciennes
  // Capitales romaines lapidaires (les minuscules sont des petites capitales ; pas d'italique : penchée par le navigateur si besoin)
  cinzel:{fam:'Cinzel, "Trajan Pro", Georgia, serif', load:['400 20px Cinzel']},
  // Scripts : Satisfy (pinceau détendu, Apache 2.0), Courgette (ronde et lisible) ; jamais en capitales ni espacées (script:true), petit œil compensé
  satisfy:{fam:'Satisfy, "Brush Script MT", cursive', scale:1.2, script:true, load:['400 20px Satisfy']},
  courgette:{fam:'Courgette, "Brush Script MT", cursive', scale:1.15, script:true, load:['400 20px Courgette']},
  // Capitales de bande dessinée, épaisses et penchées : titres percutants
  bangers:{fam:'Bangers, Impact, "Arial Black", sans-serif', scale:1.1, load:['400 20px Bangers']},
  // Romain du XVIIe siècle, encrage irrégulier : l'écriture des cartes anciennes, avec son italique
  fell:{fam:'"IM Fell English", Garamond, Georgia, serif', scale:1.05, load:['400 20px "IM Fell English"','italic 400 20px "IM Fell English"']},
  // Capitales évasées à la manière des inscriptions romaines, minuscules douces (pas d'italique)
  marcellus:{fam:'Marcellus, "Trajan Pro", Georgia, serif', load:['400 20px Marcellus']},
  // Enrichissement (#197) : serif, linéales, affiche, scripts, machine à écrire ; latin et latin-ext, SIL OFL (Special Elite : Apache 2.0)
  lora:{fam:'"Lora", Georgia, serif', load:['400 20px "Lora"', 'italic 400 20px "Lora"']},
  baskerville:{fam:'"Libre Baskerville", Baskerville, Georgia, serif', scale:0.92, load:['400 20px "Libre Baskerville"', 'italic 400 20px "Libre Baskerville"']},
  ebgaramond:{fam:'"EB Garamond", Garamond, Georgia, serif', scale:1.1, load:['400 20px "EB Garamond"', 'italic 400 20px "EB Garamond"']},
  spectral:{fam:'"Spectral", Georgia, serif', scale:1.04, load:['400 20px "Spectral"', 'italic 400 20px "Spectral"']},
  dmserif:{fam:'"DM Serif Display", Georgia, serif', load:['400 20px "DM Serif Display"', 'italic 400 20px "DM Serif Display"']},
  oldstandard:{fam:'"Old Standard TT", "Times New Roman", serif', scale:0.98, load:['400 20px "Old Standard TT"', 'italic 400 20px "Old Standard TT"']},
  raleway:{fam:'Raleway, "Helvetica Neue", Arial, sans-serif', load:['400 20px Raleway', 'italic 400 20px Raleway']},
  poppins:{fam:'Poppins, "Helvetica Neue", Arial, sans-serif', scale:0.96, load:['400 20px Poppins', 'italic 400 20px Poppins']},
  nunito:{fam:'Nunito, "Helvetica Neue", Arial, sans-serif', load:['400 20px Nunito', 'italic 400 20px Nunito']},
  worksans:{fam:'"Work Sans", "Helvetica Neue", Arial, sans-serif', load:['400 20px "Work Sans"', 'italic 400 20px "Work Sans"']},
  quicksand:{fam:'Quicksand, "Helvetica Neue", Arial, sans-serif', scale:1.04, load:['400 20px Quicksand']},
  oswald:{fam:'Oswald, Impact, sans-serif', scale:1.05, load:['400 20px Oswald']},
  anton:{fam:'Anton, Impact, sans-serif', scale:1.08, load:['400 20px Anton']},
  abril:{fam:'"Abril Fatface", Georgia, serif', scale:0.98, load:['400 20px "Abril Fatface"']},
  archivo:{fam:'"Archivo Black", "Arial Black", sans-serif', scale:0.94, load:['400 20px "Archivo Black"']},
  limelight:{fam:'Limelight, Georgia, serif', scale:0.96, load:['400 20px Limelight']},
  poiret:{fam:'"Poiret One", "Century Gothic", sans-serif', scale:1.15, load:['400 20px "Poiret One"']},
  dancing:{fam:'"Dancing Script", "Brush Script MT", cursive', scale:1.25, script:true, load:['400 20px "Dancing Script"']},
  pacifico:{fam:'Pacifico, "Brush Script MT", cursive', scale:1.05, script:true, load:['400 20px Pacifico']},
  caveat:{fam:'Caveat, "Comic Sans MS", cursive', scale:1.35, script:true, load:['400 20px Caveat']},
  sacramento:{fam:'Sacramento, "Brush Script MT", cursive', scale:1.5, script:true, load:['400 20px Sacramento']},
  parisienne:{fam:'Parisienne, "Brush Script MT", cursive', scale:1.3, script:true, load:['400 20px Parisienne']},
  lobster:{fam:'Lobster, "Brush Script MT", cursive', scale:1.08, script:true, load:['400 20px Lobster']},
  elite:{fam:'"Special Elite", "Courier New", monospace', scale:0.95, load:['400 20px "Special Elite"']},
  courier:{fam:'"Courier Prime", "Courier New", monospace', scale:0.98, load:['400 20px "Courier Prime"', 'italic 400 20px "Courier Prime"']},
  cinzeldeco:{fam:'"Cinzel Decorative", Georgia, serif', scale:0.92, load:['400 20px "Cinzel Decorative"']}
};
// Cartes de police : [clé, nom, catégorie]
const FONT_LIST=[['serif','Playfair','classique'],['garamond','Garamond','classique'],['fraunces','Fraunces','classique'],['lora','Lora','classique'],['baskerville','Baskerville','classique'],
  ['ebgaramond','EB Garamond','classique'],['spectral','Spectral','classique'],['dmserif','DM Serif','classique'],['oldstandard','Old Standard','classique'],
  ['sans','Montserrat','moderne'],['jost','Jost','moderne'],['raleway','Raleway','moderne'],['poppins','Poppins','moderne'],['nunito','Nunito','moderne'],['worksans','Work Sans','moderne'],['quicksand','Quicksand','moderne'],
  ['deco','Art déco','affiche'],['bebas','Bebas','affiche'],['bangers','Bangers','affiche'],['oswald','Oswald','affiche'],['anton','Anton','affiche'],['abril','Abril Fatface','affiche'],['archivo','Archivo Black','affiche'],['limelight','Limelight','affiche'],['poiret','Poiret One','affiche'],
  ['vibes','Calligraphie','manuscrite'],['satisfy','Satisfy','manuscrite'],['courgette','Courgette','manuscrite'],['dancing','Dancing Script','manuscrite'],['pacifico','Pacifico','manuscrite'],['caveat','Caveat','manuscrite'],['sacramento','Sacramento','manuscrite'],['parisienne','Parisienne','manuscrite'],['lobster','Lobster','manuscrite'],
  ['cinzel','Cinzel','gravure'],['fell','Fell','gravure'],['marcellus','Marcellus','gravure'],['cinzeldeco','Cinzel Deco','gravure'],
  ['elite','Special Elite','machine'],['courier','Courier Prime','machine']];
const FONT_CATS=[['','Toutes'],['classique','Classiques'],['moderne','Modernes'],['manuscrite','Manuscrites'],['affiche','Affiche'],['gravure','Gravées'],['machine','Machine à écrire']];
// Duos typographiques : [clé, nom, police du titre, police du texte]
const DUOS=[['origine','Origine','serif','serif'],['mariage','Mariage','marcellus','vibes'],['voyage','Voyage','bebas','jost'],['classique','Classique','serif','garamond'],
  ['moderne','Moderne','jost','jost'],['chaleureux','Chaleureux','fraunces','sans'],['cartographe','Cartographe','cinzel','fell']];

const COLOR_LABELS: Record<keyof Colors, string> = {paper:'Papier',land:'Terre',water:'Eau',park:'Parcs',building:'Bâtiments',roadMajor:'Rues principales',roadMinor:'Rues secondaires',path:'Chemins',rail:'Voies ferrées',text:'Texte',frame:'Filets',marker:'Repère'};
const THEMES: Record<string, Theme> = {
  souvenir:{cat:'clair',name:'Souvenir',c:{paper:'#FFFFFF',land:'#F2F2F2',water:'#C9D9DE',park:'#E2E2E2',building:'#D8D8D8',roadMajor:'#111111',roadMinor:'#4A4A4A',path:'#8E8E8E',rail:'#9A9A9A',text:'#111111',frame:'#111111',marker:'#D0312D'}},
  gallery:{cat:'clair',name:'Galerie Or & Noir',c:{paper:'#FFFFFF',land:'#FFFFFF',water:'#E9DDBF',park:'#F1F1F1',building:'#ECECEC',roadMajor:'#18181B',roadMinor:'#3F3F46',path:'#8A8A93',rail:'#A1A1AA',text:'#18181B',frame:'#C5A059',marker:'#C5A059'}},
  onyx:{cat:'sombre',name:'Prestige Onyx & Or',c:{paper:'#0F1115',land:'#0F1115',water:'#2A2415',park:'#16171C',building:'#1A1B21',roadMajor:'#D4AF37',roadMinor:'#8C7A3E',path:'#5E5432',rail:'#6B5E33',text:'#F3E5AB',frame:'#D4AF37',marker:'#F3E5AB'}},
  white:{cat:'clair',name:'Blanc minimaliste',c:{paper:'#FFFFFF',land:'#FFFFFF',water:'#E5E7EB',park:'#F3F4F6',building:'#EEEEEE',roadMajor:'#111111',roadMinor:'#3A3A3A',path:'#9CA3AF',rail:'#9CA3AF',text:'#111111',frame:'#111111',marker:'#111111'}},
  cream:{cat:'clair',name:'Crème & Encre',c:{paper:'#F4EFE6',land:'#F4EFE6',water:'#D6E0E2',park:'#E9E3D6',building:'#E6DFD2',roadMajor:'#2C2A29',roadMinor:'#57534E',path:'#A8A29E',rail:'#A8A29E',text:'#2C2A29',frame:'#2C2A29',marker:'#C5A059'}},
  night:{cat:'sombre',name:'Nuit boréale',c:{paper:'#0B192C',land:'#0B192C',water:'#1E3E62',park:'#10213A',building:'#132640',roadMajor:'#E2E8F0',roadMinor:'#94A3B8',path:'#475569',rail:'#64748B',text:'#E2E8F0',frame:'#D4AF37',marker:'#D4AF37'}},
  sepia:{cat:'couleur',name:'Sépia vintage',c:{paper:'#EFE6D5',land:'#EFE6D5',water:'#DFD2B8',park:'#E6DCC6',building:'#E2D6BF',roadMajor:'#433422',roadMinor:'#6B5A43',path:'#A8957A',rail:'#A8957A',text:'#433422',frame:'#433422',marker:'#8B2635'}}
};

Object.assign(THEMES,{
  sage:{cat:'couleur',name:'Sauge',c:{paper:'#EEF1EA',land:'#EEF1EA',water:'#C8D6CF',park:'#DCE5D6',building:'#E2E7DE',roadMajor:'#34473B',roadMinor:'#5E6F62',path:'#9AA89C',rail:'#9AA89C',text:'#34473B',frame:'#34473B',marker:'#B5654B'}},
  terracotta:{cat:'couleur',name:'Terracotta',c:{paper:'#F4EADF',land:'#F4EADF',water:'#B9CFCB',park:'#EADCCB',building:'#EBDDCF',roadMajor:'#7A3B26',roadMinor:'#9C6248',path:'#C4A28E',rail:'#C4A28E',text:'#5A2A1A',frame:'#C96A3D',marker:'#C96A3D'}},
  blush:{cat:'couleur',name:'Rose poudré',c:{paper:'#F8EEEC',land:'#F8EEEC',water:'#E2D3D6',park:'#F0E2E0',building:'#EFE3E1',roadMajor:'#5E4447',roadMinor:'#846A6D',path:'#B9A3A5',rail:'#B9A3A5',text:'#5E4447',frame:'#C5A059',marker:'#C98A8E'}},
  autumn:{cat:'couleur',name:'Automne',c:{paper:'#F2E6D0',land:'#F2E6D0',water:'#CFD8D3',park:'#E6D9BE',building:'#E8DCC4',roadMajor:'#3B2F2A',roadMinor:'#6A5A50',path:'#A8988A',rail:'#A8988A',text:'#3B2F2A',frame:'#B07A1E',marker:'#C2861F'}},
  navy:{cat:'clair',name:'Marine',c:{paper:'#F1ECE2',land:'#F1ECE2',water:'#D5DCE4',park:'#E6E2D6',building:'#E7E1D5',roadMajor:'#14284B',roadMinor:'#3E5274',path:'#98A3B4',rail:'#98A3B4',text:'#14284B',frame:'#14284B',marker:'#C0392B'}},
  ink:{cat:'clair',name:'Encre de Chine',c:{paper:'#FFFFFF',land:'#FFFFFF',water:'#111111',park:'#E5E5E5',building:'#EDEDED',roadMajor:'#000000',roadMinor:'#1A1A1A',path:'#6B6B6B',rail:'#6B6B6B',text:'#000000',frame:'#000000',marker:'#D0312D'}},
  blueprint:{cat:'sombre',name:'Plan d\'architecte',c:{paper:'#1F3A5F',land:'#1F3A5F',water:'#2C4F7C',park:'#24436B',building:'#284A73',roadMajor:'#E8F1FA',roadMinor:'#A9C1DA',path:'#6F8DB0',rail:'#6F8DB0',text:'#E8F1FA',frame:'#E8F1FA',marker:'#FFD166'}},
  riso:{cat:'couleur',name:'Risographie',c:{paper:'#F3EEE3',land:'#F3EEE3',water:'#FF6C9C',park:'#E9E3D4',building:'#E7E0D1',roadMajor:'#0078BF',roadMinor:'#3A8FCB',path:'#8DB8DA',rail:'#8DB8DA',text:'#005A92',frame:'#FF6C9C',marker:'#FF6C9C'}},
  neon:{cat:'sombre',name:'Néon',c:{paper:'#120B24',land:'#120B24',water:'#1E1440',park:'#170F2E',building:'#1B1236',roadMajor:'#FF4FD8',roadMinor:'#9B5DE5',path:'#4B3A78',rail:'#4B3A78',text:'#F5E9FF',frame:'#36E3FF',marker:'#36E3FF'}}
});
const THEME_CATS=[['','Tous'],['clair','Clairs'],['sombre','Sombres'],['couleur','Couleurs']];

/** Gabarits : [identifiant, nom], dans l'ordre du registre (src/content/layouts/) */
const LAYOUTS: [string, string][] = LAYOUT_LIST;
const MARKERS = [['heart-geo','Cœur géo.'],['dot','Point'],['heart','Cœur'],['ring','Anneau'],['pin','Épingle'],['star','Étoile'],['house','Maison'],['rings','Alliances'],['anchor','Ancre'],['feet','Petits pieds']];
// Papier : texture générée par le code (aucune image), appliquée à l'aperçu et à l'export
const TEXTURES=[['none','Lisse'],['grain','Grain'],['watercolor','Aquarelle'],['kraft','Kraft'],['canvas','Toile'],['aged','Ancien']];
// Ambiances : thème + duo de polices + gabarit + repère (+ papier, effets fx, ornements orn, plis) ; les textes et le lieu sont conservés
/** Ambiance : réglages posés d'un toucher (thème, polices, gabarit, repère, papier, effets, ornements, plis) */
export interface Ambiance { theme: string; font: string; fontTitle: string; layout: string; markerStyle: string; texture: string; fx?: Record<string, boolean>; orn?: Record<string, boolean>; folds?: boolean }
const AMBIANCES: [string, string, Ambiance][]=[
  ['mariage','Mariage doré',{theme:'gallery',fontTitle:'marcellus',font:'vibes',layout:'heart',markerStyle:'rings',texture:'none'}],
  ['naissance','Naissance sauge',{theme:'sage',fontTitle:'fraunces',font:'fraunces',layout:'arch',markerStyle:'feet',texture:'grain'}],
  ['voyage','Carnet de voyage',{theme:'terracotta',fontTitle:'bebas',font:'jost',layout:'travel',markerStyle:'pin',texture:'kraft',fx:{pencil:true}}],
  ['plan','Plan d\'architecte',{theme:'blueprint',fontTitle:'jost',font:'jost',layout:'classic',markerStyle:'dot',texture:'none',fx:{outline:true}}],
  ['nuit','Nuit en ville',{theme:'neon',fontTitle:'bebas',font:'jost',layout:'fade',markerStyle:'ring',texture:'none',fx:{glow:true}}],
  ['mer','Bord de mer',{theme:'navy',fontTitle:'marcellus',font:'jost',layout:'polaroid',markerStyle:'anchor',texture:'canvas'}],
  ['encre','Encre de Chine',{theme:'ink',fontTitle:'cinzel',font:'garamond',layout:'medallion',markerStyle:'heart-geo',texture:'watercolor',fx:{hatch:true}}],
  ['ancienne','Carte ancienne',{theme:'sepia',fontTitle:'garamond',font:'garamond',layout:'classic',markerStyle:'star',texture:'aged',folds:true,fx:{waterlines:true,parkHatch:true},orn:{scale:true,compass:true,grid:true}}],
  ['gala','Soirée de gala',{theme:'onyx',fontTitle:'marcellus',font:'garamond',layout:'medallion',markerStyle:'rings',texture:'none',fx:{foil:true,glow:true}}],
  ['riso','Risographie',{theme:'riso',fontTitle:'bebas',font:'jost',layout:'travel',markerStyle:'pin',texture:'grain',fx:{riso:true,dots:true}}],
  ['lettres','Lettres de ville',{theme:'cream',fontTitle:'bebas',font:'jost',layout:'typo',markerStyle:'dot',texture:'grain'}],
  ['quartier','Notre quartier',{theme:'souvenir',fontTitle:'',font:'garamond',layout:'classic',markerStyle:'heart',texture:'none',fx:{halo:true,quarter:true}}],
  ['souvenir','Souvenir',{theme:'souvenir',fontTitle:'',font:'serif',layout:'souvenir',markerStyle:'heart',texture:'none'}]
];
const MARKER_COLORS = [['Or','#C5A059'],['Rouge','#D0312D'],['Noir','#111111'],['Blanc','#FFFFFF']];

const PRESETS: [string, number, number, number, string, string][] = [
  ['Blois · Loire',47.5861,1.3359,14,'Blois','Val de Loire • France'],
  ['Périgueux · Isle',45.1843,0.7215,14,'Périgueux','Périgord • France'],
  ['Fontainebleau · Forêt',48.4047,2.7016,14,'Fontainebleau','Île-de-France • France']
];

// Hiérarchie routière (largeur de base en px pour un cadre de 800 px)
const ROADS: [string, number, keyof Colors][] = [
  ['path',0.45,'path'],['service',0.55,'roadMinor'],['minor',0.9,'roadMinor'],['tertiary',1.3,'roadMinor'],
  ['secondary',1.8,'roadMajor'],['primary',2.4,'roadMajor'],['trunk',2.8,'roadMajor'],['motorway',3.2,'roadMajor']
];
const HW_CLASS: Record<string, string> = {motorway:'motorway',motorway_link:'motorway',trunk:'trunk',trunk_link:'trunk',primary:'primary',primary_link:'primary',
  secondary:'secondary',secondary_link:'secondary',tertiary:'tertiary',tertiary_link:'tertiary',residential:'minor',living_street:'minor',
  unclassified:'minor',service:'service',footway:'path',path:'path',cycleway:'path',steps:'path',track:'path',pedestrian:'path'};
const WATERWAY_W: Record<string, number> = {river:3,canal:2,stream:0.8};

export {AMBIANCES, CANVAS_MAX_PX, COLOR_LABELS, DUOS, EXPORT_MAX_DPI, FONTS, FONT_CATS, FONT_LIST, FORMATS, GL_TILE_MAX, GOLD, HW_CLASS, LAYOUTS, MARKERS, MARKER_BASE, MARKER_COLORS, ML_BASE, ML_VERSION, NOMINATIM, OFM_ATTRIBUTION, OFM_URL, PRESETS, REF_W, ROADS, TEXTURES, THEMES, THEME_CATS, WATERWAY_W};
