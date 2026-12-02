/* City Map Studio — Registre des réglages (Horizon 5, lot 1, #166 ; décision D8).
 * Une seule description des réglages et des commandes du panneau : où ils vivent (étape, section, « Plus de réglages »), quel champ du
 * document ils écrivent, de quel type ils sont, quand ils sont sans objet. La palette de commandes, les badges d'incompatibilité,
 * l'inspecteur (TARGETS), l'ouverture d'office des sections (ACTIVE) et l'inventaire de l'interface (docs/inventaire-interface.md) en
 * sont déduits. Données pures (couche content) : aucun import hors de content/.
 * Ajouter un réglage au panneau : une entrée ici (le parcours 24 échoue sinon), puis `npm run inventaire`. */
import {AMBIANCES, DUOS, MARKERS, TEXTURES, THEMES} from './config.js';
import {LAYOUT_LIST} from './layouts/index.js';

export type StepId = 'story' | 'place' | 'look' | 'object';
/** toggle : case ; choice : une valeur parmi d'autres ; range : curseur ; text : champ ; action : commande ; navigate : mène au panneau */
export type SettingKind = 'toggle' | 'choice' | 'range' | 'text' | 'action' | 'navigate';

export interface Setting {
  /** Identifiant stable (« look.effects.foil ») */
  id: string;
  label: string;
  /** Synonymes cherchés par la palette (sans accents ni majuscules nécessaires) */
  keywords?: string[];
  /** Étape du panneau ; absente pour une commande de la barre d'actions */
  step?: StepId;
  /** Section du panneau (clé de SECTIONS) */
  section: string;
  /** Champ du document écrit par le réglage (= `data-k` de l'élément du panneau) */
  field?: string;
  /** Sélecteur de l'élément du panneau, quand il n'a pas de `data-k` */
  sel?: string;
  kind: SettingKind;
  /** Valeur posée par une option (kind: 'choice') */
  value?: string;
  /** Contexte où le réglage a un objet : « kind:map », « kind:map|map-illustration » */
  when?: string;
  /** Commande (kind: 'action') exécutée par la palette */
  cmd?: string;
  /** Section du journal d'emprises (src/render/layout-journal.ts) que règle l'entrée : cible de l'inspecteur */
  journal?: string;
  /** false : un écart au défaut n'ouvre pas d'office « Plus de réglages » (valeur posée par le gabarit ou l'ambiance) */
  watch?: false;
}

export interface SectionDef {
  label: string;
  step?: StepId;
  /** Dans « Plus de réglages » de l'étape */
  more?: boolean;
  /** Groupe replié qui contient la section (chemin affiché par la palette) */
  group?: string;
}

export const STEP_LABELS: Record<StepId, string> = {story: 'L’histoire', place: 'Le lieu', look: 'L’allure', object: 'L’objet'};

export const SECTIONS: Record<string, SectionDef> = {
  'bar': {label: 'Barre d’actions'},
  'story.kind': {label: 'Type d’affiche', step: 'story'},
  'story.stories': {label: 'Histoires', step: 'story', group: 'Histoires'},
  'story.texts': {label: 'Vos textes', step: 'story', group: 'Vos textes'},
  'story.sizes': {label: 'Tailles des textes', step: 'story', more: true},
  'story.order': {label: 'Ordre des lignes', step: 'story', more: true},
  'story.coords': {label: 'Coordonnées', step: 'story', more: true},
  'story.labels': {label: 'Légendes des deux lieux', step: 'story'},
  'story.sound': {label: 'Son et souvenir', step: 'story', group: 'Son et souvenir'},
  'place.search': {label: 'Villes et cadrage', step: 'place'},
  'place.marker': {label: 'Lieu de rencontre', step: 'place'},
  'place.markerStyle': {label: 'Style du repère', step: 'place', group: 'Style du repère'},
  'place.places': {label: 'Plusieurs lieux', step: 'place', group: 'Plusieurs lieux'},
  'place.route': {label: 'Itinéraire', step: 'place', group: 'Itinéraire'},
  'place.sky': {label: 'Ciel du jour J', step: 'place', group: 'Ciel du jour J'},
  'look.ambiances': {label: 'Ambiances', step: 'look', group: 'Ambiances'},
  'look.theme': {label: 'Thème', step: 'look', group: 'Réglages de l’allure'},
  'look.layout': {label: 'Gabarit', step: 'look', group: 'Réglages de l’allure'},
  'look.fonts': {label: 'Polices', step: 'look', group: 'Réglages de l’allure'},
  'look.paper': {label: 'Papier', step: 'look', more: true},
  'look.form': {label: 'Mise en page', step: 'look', more: true},
  'look.trace': {label: 'Tracé', step: 'look', more: true},
  'look.effects': {label: 'Effets', step: 'look', more: true},
  'look.focus': {label: 'Autour du repère', step: 'look', more: true},
  'look.ornaments': {label: 'Ornements', step: 'look', more: true},
  'look.layers': {label: 'Calques', step: 'look', more: true},
  'look.sources': {label: 'Mention des sources', step: 'look', more: true},
  'look.plates': {label: 'Plaques', step: 'look', more: true},
  'look.illustration': {label: 'Illustration', step: 'look'},
  'look.titlePos': {label: 'Titre et sous-titre', step: 'look', group: 'Titre et sous-titre'},
  'object.export': {label: 'Exporter', step: 'object'},
  'object.share': {label: 'Partager', step: 'object', more: true},
  'object.files': {label: 'Fichiers', step: 'object', more: true},
};

const MAP = 'kind:map|map-illustration', ILLUS = 'kind:illustration|map-illustration';
const t = (id: string, section: string, field: string, label: string, keywords?: string[], when?: string): Setting => ({id, section, field, label, kind: 'toggle', ...(keywords && {keywords}), ...(when && {when})});
const r = (id: string, section: string, field: string, label: string, keywords?: string[], when?: string): Setting => ({id, section, field, label, kind: 'range', ...(keywords && {keywords}), ...(when && {when})});
const x = (id: string, section: string, field: string, label: string, keywords?: string[]): Setting => ({id, section, field, label, kind: 'text', ...(keywords && {keywords})});
const a = (id: string, section: string, sel: string, label: string, keywords?: string[], when?: string): Setting => ({id, section, sel, label, kind: 'action', cmd: 'click', ...(keywords && {keywords}), ...(when && {when})});
const n = (id: string, section: string, sel: string, label: string, keywords?: string[], when?: string): Setting => ({id, section, sel, label, kind: 'navigate', ...(keywords && {keywords}), ...(when && {when})});

const LINES: [string, string, string, string[]][] = [
  ['title', 'le titre', 'Titre', ['ville', 'nom de la ville']], ['subtitle', 'le sous-titre', 'Sous-titre', ['région', 'pays']],
  ['dedication', 'la dédicace', 'Dédicace', ['message', 'phrase']], ['names', 'les noms', 'Noms', ['prénoms', 'couple']],
  ['date', 'la date', 'Date', ['jour', 'anniversaire']]];
const SIZES: [string, string][] = [['title', 'du titre'], ['subtitle', 'du sous-titre'], ['dedication', 'de la dédicace'], ['names', 'des noms'], ['date', 'de la date'], ['coords', 'des coordonnées']];

/** Réglages et commandes écrits à la main (un par champ du panneau) */
const BASE: Setting[] = [
  // Barre d'actions
  {...a('bar.undo', 'bar', '#btn-undo', 'Annuler', ['défaire', 'retour arrière', 'ctrl z'])},
  {...a('bar.redo', 'bar', '#btn-redo', 'Rétablir', ['refaire'])},
  {...a('bar.clean', 'bar', '#btn-clean', 'Aperçu de l’affiche seule', ['plein écran', 'voir', 'zoom'])},
  {...a('bar.edit', 'bar', '#btn-edit', 'Modifier sur l’affiche', ['déplacer', 'glisser', 'cadrer'])},
  // L'histoire
  ...LINES.flatMap(([k, , L, kw]) => [{...x(`story.text.${k}`, 'story.texts', `texts.${k}`, L, kw), journal: `story.${k}`}, t(`story.show.${k}`, 'story.texts', `style.typography.show.${k}`, `Afficher ${LINES.find(l => l[0] === k)![1]}`, ['masquer ' + L.toLowerCase()])]),
  n('story.date-picker', 'story.texts', '#date-in', 'Choisir la date dans le calendrier', ['calendrier']),
  a('story.express', 'story.kind', '#btn-express-story', 'Créer en cinq gestes', ['express', 'rapide', 'assistant']),
  r('story.size.all', 'story.sizes', 'style.typography.textScaleAll', 'Taille de tous les textes', ['police', 'agrandir', 'réduire']),
  ...SIZES.map(([k, l]) => r(`story.size.${k}`, 'story.sizes', `style.typography.textScale.${k}`, `Taille ${l}`, ['police'])),
  a('story.size.reset', 'story.sizes', '#btn-ts-reset', 'Tailles par défaut des textes', ['réinitialiser tailles']),
  a('story.order.reset', 'story.order', '#btn-order-reset', 'Ordre des lignes du gabarit', ['ordre', 'lignes']),
  {...n('story.dedwrap', 'story.order', '#ded-wrap-seg', 'Coupure de la dédicace', ['une ligne', 'deux lignes', 'retour à la ligne']), field: 'style.typography.dedWrap'},
  {...t('story.show.coords', 'story.coords', 'style.typography.show.coords', 'Afficher les coordonnées', ['latitude', 'longitude', 'gps']), watch: false},
  {...x('story.coords.manual', 'story.coords', 'texts.coordsManual', 'Coordonnées affichées', ['gps', 'latitude']), journal: 'story.coords', sel: '#coordsManual'},
  {...n('story.sound', 'story.sound', '#qr-content, #sound summary', 'Son et souvenir (code QR)', ['qr', 'musique', 'chanson', 'lien', 'vidéo']), kind: 'text', field: 'qr.content', journal: 'story.sound'},
  x('story.sound.caption', 'story.sound', 'qr.caption', 'Légende du code QR', ['scannez']),
  r('story.sound.size', 'story.sound', 'qr.size', 'Taille du code QR', ['qr', 'millimètres']),
  {...n('story.coords.format', 'story.coords', '#coord-seg', 'Format des coordonnées', ['degrés', 'décimal', 'dms']), field: 'style.typography.coordFormat'},
  {...x('story.label1', 'story.labels', 'texts.label1', 'Légende du lieu 1'), when: 'layout:diptych'},
  {...x('story.label2', 'story.labels', 'texts.label2', 'Légende du lieu 2'), when: 'layout:diptych'},
  // Le lieu
  n('place.search', 'place.search', '#q', 'Chercher une adresse ou une ville', ['lieu', 'ville', 'adresse', 'carte']),
  a('place.geo', 'place.search', '#btn-geo', 'Ma position actuelle', ['gps', 'localiser', 'ici']),
  {...n('place.zoom', 'place.search', '#zoom', 'Cadrage de la carte (zoom)', ['échelle', 'quartier'], MAP), kind: 'range', journal: 'place.frame'},
  {...a('place.marker.place', 'place.marker', '#btn-place2', 'Placer le repère sur la carte', ['épingle', 'point'], MAP)},
  a('place.marker.center', 'place.marker', '#btn-marker-center', 'Repère au centre', ['centrer'], MAP),
  n('place.marker.coords', 'place.marker', '#marker-in', 'Coordonnées du lieu de rencontre', ['gps', 'google maps'], MAP),
  {...n('place.marker.style', 'place.markerStyle', '#marks .card.on, #marks .card', 'Style du repère', ['épingle', 'symbole', 'cœur'], MAP), journal: 'place.marker'},
  r('place.marker.size', 'place.markerStyle', 'style.markerSize', 'Taille du repère', ['épingle'], MAP),
  r('place.marker.opacity', 'place.markerStyle', 'style.markerOpacity', 'Opacité du repère', ['transparence'], MAP),
  n('place.marker.fill', 'place.markerStyle', '#fill-seg', 'Remplissage du repère', ['plein', 'contour'], MAP),
  n('place.marker.color', 'place.markerStyle', '#m-color', 'Couleur du repère', ['teinte'], MAP),
  {...a('place.places.add', 'place.places', '#btn-add-place', 'Ajouter un lieu', ['plusieurs lieux', 'étape'], MAP), journal: 'place.places'},
  a('place.places.fit', 'place.places', '#btn-fit-places', 'Cadrer tous les lieux', ['chronologie'], MAP),
  n('place.route.gpx', 'place.route', '#gpx-in', 'Importer un tracé GPX', ['itinéraire', 'randonnée', 'parcours'], MAP),
  a('place.route.paste', 'place.route', '#btn-gpx-paste', 'Coller un GPX', ['itinéraire'], MAP),
  {...n('place.route.show', 'place.route', '#route-show', 'Afficher l’itinéraire', ['parcours', 'tracé'], MAP), kind: 'toggle'},
  {...n('place.route.dash', 'place.route', '#route-dash', 'Itinéraire en pointillés', ['tirets'], MAP), kind: 'toggle'},
  {...n('place.route.width', 'place.route', '#route-w', 'Épaisseur de l’itinéraire', ['trait'], MAP), kind: 'range'},
  a('place.route.fit', 'place.route', '#btn-fit-route', 'Cadrer sur l’itinéraire', [], MAP),
  a('place.route.remove', 'place.route', '#btn-del-route', 'Retirer l’itinéraire', ['supprimer'], MAP),
  a('place.route.prompt', 'place.route', '#btn-copy-route', 'Copier le prompt d’itinéraire', ['ia', 'chatgpt'], MAP),
  {...n('place.sky.when', 'place.sky', '#sky-when', 'Date et heure du ciel', ['étoiles', 'nuit', 'astronomie']), journal: 'place.sky'},
  n('place.sky.tz', 'place.sky', '#sky-tz', 'Fuseau horaire du ciel', ['heure']),
  t('place.sky.lines', 'place.sky', 'style.sky.lines', 'Constellations', ['étoiles']),
  t('place.sky.grid', 'place.sky', 'style.sky.grid', 'Grille de repérage du ciel'),
  t('place.sky.moon', 'place.sky', 'style.sky.moon', 'Lune et sa phase'),
  t('place.sky.planets', 'place.sky', 'style.sky.planets', 'Planètes visibles'),
  t('place.sky.milky', 'place.sky', 'style.sky.milky', 'Voie lactée', ['galaxie']),
  // L'allure
  {...t('look.paper.illus', 'look.paper', 'illustration.paper', 'Papier jauni sur l’illustration', ['vieilli', 'ancien'], ILLUS), watch: false},
  {...t('look.paper.folds', 'look.paper', 'style.folds', 'Plis d’une carte dépliée', ['pliure', 'papier']), watch: false},
  t('look.effects.foil', 'look.paper', 'style.effects.foil', 'Dorure', ['or', 'doré', 'métal', 'gold', 'reflets']),
  {...r('look.form.margin', 'look.form', 'style.margin', 'Marge (passe-partout)', ['bord', 'cadre'], MAP), watch: false},
  {...t('look.form.ring', 'look.form', 'style.ring', 'Contour de la forme', ['trait', 'cercle'], MAP), watch: false},
  r('look.trace.stroke', 'look.trace', 'style.stroke', 'Épaisseur des rues', ['trait', 'routes'], MAP),
  r('look.trace.water', 'look.trace', 'style.waterScale', 'Mise en valeur des cours d’eau', ['rivière', 'fleuve'], MAP),
  t('look.effects.hatch', 'look.effects', 'style.effects.hatch', 'Eau hachurée', ['rivière', 'gravure'], MAP),
  t('look.effects.outline', 'look.effects', 'style.effects.outline', 'Bâtiments en contour', ['immeubles'], MAP),
  t('look.effects.pencil', 'look.effects', 'style.effects.pencil', 'Trait crayon', ['dessin', 'esquisse'], MAP),
  t('look.effects.glow', 'look.effects', 'style.effects.glow', 'Lueur', ['néon', 'lumineux', 'sombre'], MAP),
  t('look.effects.waterlines', 'look.effects', 'style.effects.waterlines', 'Lignes d’eau gravées', ['rives', 'gravure'], MAP),
  t('look.effects.dots', 'look.effects', 'style.effects.dots', 'Bâtiments pointillés', ['points', 'immeubles'], MAP),
  t('look.effects.parkHatch', 'look.effects', 'style.effects.parkHatch', 'Parcs hachurés', ['espaces verts', 'jardins'], MAP),
  t('look.effects.riso', 'look.effects', 'style.effects.riso', 'Surimpression riso', ['risographie', 'décalage'], MAP),
  t('look.focus.halo', 'look.focus', 'style.effects.halo', 'Halo du souvenir', ['effacer', 'flou', 'centre'], MAP),
  t('look.focus.quarter', 'look.focus', 'style.effects.quarter', 'Quartier en relief', ['mettre en valeur'], MAP),
  {...t('look.ornaments.scale', 'look.ornaments', 'style.ornaments.scale', 'Échelle graphique', ['kilomètres', 'mètres'], MAP), journal: 'look.ornaments'},
  t('look.ornaments.compass', 'look.ornaments', 'style.ornaments.compass', 'Rose des vents', ['boussole', 'nord'], MAP),
  t('look.ornaments.grid', 'look.ornaments', 'style.ornaments.grid', 'Graduations (latitude et longitude)', ['grille', 'coordonnées'], MAP),
  t('look.layers.parks', 'look.layers', 'style.layers.parks', 'Calque Parcs et espaces verts', ['jardins', 'verdure'], MAP),
  t('look.layers.buildings', 'look.layers', 'style.layers.buildings', 'Calque Bâtiments', ['immeubles', 'maisons'], MAP),
  t('look.layers.rail', 'look.layers', 'style.layers.rail', 'Calque Voies ferrées', ['train', 'rails'], MAP),
  n('look.colors', 'look.layers', '#colors-box', 'Personnaliser les couleurs', ['teintes', 'palette'], MAP),
  {...t('look.sources', 'look.sources', 'style.attribution', 'Mention complète des sources', ['openstreetmap', 'licence', 'crédits'], MAP), journal: 'look.sources'},
  {...n('look.illustration', 'look.illustration', '#illustration-section button, #illustration-section input', 'Illustration (image, prompt, cadrage)', ['image', 'dessin', 'ia', 'prompt'], ILLUS), journal: 'look.illustration'},
  r('look.illus.zoom', 'look.illustration', 'illustration.zoom', 'Zoom de l’illustration', ['cadrage', 'agrandir'], ILLUS),
  r('look.illus.bright', 'look.illustration', 'illustration.bright', 'Luminosité de l’illustration', ['clair', 'sombre'], ILLUS),
  r('look.illus.contrast', 'look.illustration', 'illustration.contrast', 'Contraste de l’illustration', [], ILLUS),
  r('look.illus.satur', 'look.illustration', 'illustration.satur', 'Saturation de l’illustration', ['couleurs', 'vif'], ILLUS),
  r('look.illus.grain', 'look.illustration', 'illustration.grain', 'Grain de l’illustration', ['texture', 'bruit'], ILLUS),
  t('look.illus.flat', 'look.illustration', 'illustration.flat', 'Aplats (couleurs réduites)', ['affiche', 'pop'], ILLUS),
  t('look.illus.upscale', 'look.illustration', 'illustration.upscale', 'Agrandir l’illustration ×2', ['qualité', 'résolution', 'netteté'], ILLUS),
  {...n('look.plates.deco', 'look.titlePos', '#t-deco-seg .chip.on, #t-deco-seg .chip', 'Plaques des textes', ['cartouche', 'bannière', 'étiquette', 'fond du titre']), journal: 'look.plates'},
  {...r('look.plates.off', 'look.plates', 'style.typography.illusText.off', 'Décalage de l’ombre du texte', ['ombre'], ILLUS)},
  {...r('look.plates.alpha', 'look.plates', 'style.typography.illusText.plate.alpha', 'Transparence des plaques', ['fond'], ILLUS)},
  {...r('look.plates.gap', 'look.plates', 'style.typography.illusText.plate.gap', 'Espace autour des plaques', [], ILLUS)},
  {...r('look.plates.w', 'look.plates', 'style.typography.illusText.plate.w', 'Trait des plaques', [], ILLUS)},
  // L'objet
  {id: 'object.export', section: 'object.export', sel: '#btn-export', label: 'Exporter l’affiche', keywords: ['télécharger', 'imprimer', 'enregistrer', 'hd'], kind: 'action', cmd: 'click'},
  {id: 'object.export.pdf', section: 'object.export', label: 'Exporter en PDF', keywords: ['imprimer', 'télécharger'], kind: 'action', cmd: 'export:pdf'},
  {id: 'object.export.png', section: 'object.export', label: 'Exporter en PNG', keywords: ['image', 'photo', 'télécharger'], kind: 'action', cmd: 'export:png'},
  a('object.mockup', 'object.export', '#btn-mockup', 'Voir l’affiche au mur', ['cadre', 'mur', 'maquette']),
  a('object.share', 'object.share', '#btn-share', 'Copier le lien de l’affiche', ['partager', 'envoyer', 'url']),
  t('object.safe', 'object.export', 'ui.safeZone', 'Afficher la zone de sécurité', ['marges', 'imprimante', 'bord']),
  a('object.cfg', 'object.files', '#btn-cfg-export', 'Télécharger l’affiche en cours (fichier)', ['sauvegarder', 'configuration']),
  n('object.open', 'object.files', '#cfg-in', 'Ouvrir un fichier d’affiche', ['importer', 'charger']),
  a('object.backup', 'object.files', '#btn-saves-backup', 'Sauvegarder toutes mes affiches', ['copie', 'archive']),
  n('object.saves', 'object.files', '#save-name', 'Enregistrer dans Mes affiches', ['sauver', 'nom']),
];
for (const s of BASE) s.step ??= SECTIONS[s.section]?.step;   // l'étape suit la section (aucune pour la barre d'actions)
// object.safe : case du panneau (id safe-tog), sans data-k ; ui.safeZone n'est pas un champ du document
{ const s = BASE.find(b => b.id === 'object.safe')!; delete s.field; s.sel = '#safe-tog'; }

/** Options des choix fermés, produites depuis les catalogues (aucune recopie) */
function options(): Setting[] {
  const o = (id: string, section: string, sel: string, label: string, keywords: string[], when?: string): Setting =>
    ({id, section, step: SECTIONS[section].step, sel, label, kind: 'choice', keywords, ...(when && {when})});
  return [
    ...AMBIANCES.map(([k, nm]) => o(`look.ambiance.${k}`, 'look.ambiances', `#ambiances [data-v="${k}"]`, `Ambiance ${nm}`, ['style', 'ambiance'])),
    ...Object.entries(THEMES).map(([k, th]) => o(`look.theme.${k}`, 'look.theme', `#themes [data-v="${k}"]`, `Thème ${th.name}`, ['couleurs', th.cat])),
    ...LAYOUT_LIST.map(([k, nm]) => o(`look.layout.${k}`, 'look.layout', `#layouts [data-v="${k}"]`, `Gabarit ${nm}`, ['forme', 'mise en page'], 'kind:map')),
    ...DUOS.map(([k, nm]) => o(`look.duo.${k}`, 'look.fonts', `#duos [data-v="${k}"]`, `Polices ${nm}`, ['typographie', 'police', 'écriture'])),
    ...TEXTURES.map(([k, nm]) => o(`look.texture.${k}`, 'look.theme', `#textures [data-v="${k}"]`, `Papier ${nm}`, ['texture', 'fond'])),
    ...MARKERS.map(([k, nm]) => o(`place.marker.style.${k}`, 'place.markerStyle', `#marks [data-v="${k}"]`, `Repère ${nm}`, ['épingle', 'symbole'], MAP)),
  ];
}

let all: Setting[] | null = null;
/** Registre complet : réglages écrits à la main, puis options des catalogues */
export function settings(): Setting[] { return all ??= [...BASE, ...options()]; }
/** Réglages écrits à la main seulement (champs du panneau et commandes) : socle de TARGETS, ACTIVE et des badges */
export const BASE_SETTINGS: readonly Setting[] = BASE;
/** Entrée par identifiant */
export const settingById = (id: string): Setting | undefined => settings().find(s => s.id === id);
/** Sélecteur de l'élément du panneau qui porte l'entrée */
export const selectorOf = (s: Setting): string | undefined => s.sel ?? (s.field ? `[data-k="${s.field}"]` : undefined);
/** Chemin affiché d'une entrée : « L’allure › Plus de réglages › Effets » */
export function pathOf(s: Setting): string {
  const sec = SECTIONS[s.section], step = s.step ?? sec?.step;
  return [step ? STEP_LABELS[step] : 'Barre d’actions', sec?.more ? 'Plus de réglages' : sec?.group, sec?.label].filter((v, i, l) => v && l.indexOf(v) === i).join(' › ');
}
/** Raison pour laquelle l'entrée est sans objet dans ce contexte, ou '' */
export function inapplicable(s: Setting, ctx: {kind: string; layout: string}): string {
  if (!s.when) return '';
  const [k, v] = s.when.split(':'), ok = v.split('|');
  if (k === 'kind' && !ok.includes(ctx.kind)) return ctx.kind === 'illustration' ? 'Sans objet sur une affiche illustrée (sans carte)' : 'Seulement sur une affiche illustrée';
  if (k === 'layout' && !ok.includes(ctx.layout)) return 'Seulement avec le gabarit Deux lieux';
  return '';
}
