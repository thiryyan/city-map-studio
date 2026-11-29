// Affiches de référence (#120) : une affiche par chemin de code du rendu, pas par valeur de catalogue.
// Gardé : chaque gabarit (portrait), le paysage des gabarits qui changent de disposition, chaque repère, papier, effet,
// ornement et composition illustrée (du code de dessin distinct). Réduit : thèmes, formats et ambiances sont des données
// (couleurs, proportions, combinaisons de réglages déjà couverts) ; leur validité est vérifiée sous Node.
import {MARKERS, THEMES} from '../../src/content/config.js';

export type Scenario = {name: string; patch: Record<string, unknown>; ambiance?: string};

const LAYOUTS = ['souvenir', 'classic', 'fade', 'medallion', 'heart', 'arch', 'travel', 'polaroid', 'diptych', 'sky', 'typo'];
const SKY = {when: '2023-09-23T22:00', tz: 120};
const PLACE2 = {center: {lat: 47.59, lon: 1.34}, zoom: 14.5, marker: {lat: 47.59, lon: 1.34}};

export function mapScenarios(): Scenario[] {
  const S: Scenario[] = [];
  const add = (name: string, patch: Record<string, unknown>, ambiance?: string) => S.push({name, patch, ambiance});
  for (const lay of LAYOUTS) add(`gabarit ${lay}`, {layout: lay, sky: SKY, place2: PLACE2});
  for (const lay of ['souvenir', 'travel', 'diptych']) add(`gabarit ${lay} paysage`, {layout: lay, orient: 'landscape', place2: PLACE2});
  for (const th of ['nuit', 'encre']) add(`thème ${th}`, {layout: 'classic', theme: th, colors: {...THEMES[th].c}});
  for (const [m] of MARKERS) if (m !== 'heart') add(`repère ${m}`, {layout: 'classic', markerStyle: m});   // heart : repère par défaut, déjà dans « gabarit classic »
  for (const tx of ['grain', 'aquarelle', 'kraft', 'toile', 'ancien']) add(`papier ${tx}`, {texture: tx});
  add('plis', {folds: true});
  for (const fx of ['hatch', 'outline', 'pencil', 'glow', 'waterlines', 'dots', 'parkHatch', 'riso', 'halo', 'quarter', 'foil']) add(`effet ${fx}`, {layout: 'classic', fx: {[fx]: true}});
  add('ornements', {layout: 'classic', orn: {scale: true, compass: true, grid: true}});
  add('calques masqués', {layers: {parks: false, buildings: false, rail: false}});
  add('textes et tailles', {layout: 'classic', texts: {title: 'Périgueux', subtitle: 'Dordogne', dedication: 'Pour toujours, ici et ailleurs, ensemble', names: 'Léa & Tom', date: 'Le 1er juillet 2023'},
    textScale: {title: 130, dedication: 80}, coordFormat: 'dms', dedWrap: 'two', fontTitle: 'cinzel', font: 'fraunces'});
  add('lignes masquées', {layout: 'souvenir', show: {subtitle: false, names: false}});
  add('lieux numérotés', {layout: 'classic', numbered: true, linkMarkers: true,
    markers2: [{lat: 47.588, lon: 1.332, label: 'Mariage'}, {lat: 47.584, lon: 1.34, label: 'Maison'}], markerLabel: 'Rencontre'});
  add('itinéraire', {layout: 'classic', route: {name: 'Balade', show: true, pts: [[47.583, 1.33], [47.586, 1.334], [47.589, 1.338], [47.587, 1.342]]},
    routeStyle: {color: 'frame', width: 2, dash: true}});
  add('format 10x15', {format: '10x15'});   // proportions 2:3 (A4 : toutes les autres)
  add('ambiance nuit', {}, 'nuit');          // application d'une ambiance (les 13 sont validées sous Node)
  return S;
}

/** Affiches illustrées : l'image importée (dégradé et disque, 900 × 1270) est la même pour toutes */
export const ILLUSTRATED: Scenario[] = [
  {name: 'Illustration', patch: {mode: 'illus'}},
  {name: 'Illustration, titre en cartouche', patch: {mode: 'illus', illusText: {deco: {title: 'cartouche', foot: 'filets'}, pos: 'bc'}}},
  ...['med', 'vig', 'hb', 'cote', 'fondu'].map(c => ({name: `Carte + illustration ${c}`, patch: {mode: 'mix', mix: {compo: c, shape: 'circle', pos: 'bas', split: 'half'}}})),
];
