/* City Map Studio — Registre des réglages (Horizon 5, lot 1, #166 ; décision D8).
 * Une seule description des réglages et des commandes du panneau : où ils vivent (étape, section, « Plus de réglages »), quel champ du
 * document ils écrivent, de quel type ils sont, quand ils sont sans objet. La palette de commandes, les badges d'incompatibilité,
 * l'inspecteur (TARGETS), l'ouverture d'office des sections (ACTIVE) et l'inventaire de l'interface (docs/inventaire-interface.md) en
 * sont déduits. Données pures (couche content) : aucun import hors de content/.
 * Chargé à la demande (palette de commandes) : le démarrage ne lit que les sections (settings-sections.ts) et l'index produit depuis ce
 * registre (settings-index.ts : cibles de l'inspecteur, champs qui ouvrent « Plus de réglages »).
 * Ajouter un réglage au panneau : une entrée ici (le parcours 24 échoue sinon), puis `npm run registre`. */
import {AMBIANCES, MARKERS, TEXTURES, THEMES} from './config.js';
import {TYPO_TYPES} from './typo-types.js';
import {DENSITIES, DENSITY_LABELS, LINE_CAPS, LINE_CAP_LABELS, TUNNEL_LABELS, TUNNEL_STYLES} from './enums.js';
import {LAYER_TREATMENTS, TREATMENT_NAMES, PRINT_TONES, PRINT_TONE_LABELS, PRINT_BOOSTS, PRINT_BOOST_LABELS} from './enums.js';
import {LAYOUT_LIST} from './layouts/index.js';
import {SECTIONS, STEP_LABELS, type StepId} from './settings-sections.js';

export {SECTIONS, STEP_LABELS};
export type {SectionDef, StepId} from './settings-sections.js';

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

const LAYER_NAMES_FR: Record<string, string> = {water: 'Eau', parks: 'Parcs', buildings: 'Bâtiments'};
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
  a('story.own', 'story.stories', '#story-own', 'Mes textes seuls : histoire vide avec seulement mes textes', ['page blanche', 'vider les exemples', 'sans exemple', 'nouvelle histoire']),
  a('story.textsets', 'story.texts', '#textset-save', 'Enregistrer mes textes pour une autre affiche (jeux de textes, fichier .txt)', ['sauvegarder', 'restaurer', 'importer', 'exporter', 'texte brut', 'réutiliser']),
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
  {...n('story.wave', 'story.sound', '#sound summary', 'Onde sonore (extrait d’un MP3)', ['onde', 'son', 'musique', 'mp3', 'chanson', 'audio']), journal: 'story.wave'},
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
  t('place.rings', 'place.markerStyle', 'style.rings.on', 'Ondes de distance autour du repère', ['cercles', 'rayon', 'distance', 'concentriques', 'km'], MAP),
  {...t('place.loupe', 'place.markerStyle', 'style.loupe.on', 'Loupe : médaillon agrandi autour du lieu', ['zoom', 'agrandir', 'médaillon', 'détail', 'grossir', 'loupe', 'grossissement', 'coin', 'déplacer', 'glisser'], MAP), journal: 'place.loupe'},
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
  {...t('look.paper.illus', 'look.illustration', 'illustration.paper', 'Papier jauni sur l’illustration', ['vieilli', 'ancien'], ILLUS), watch: false},
  {...t('look.paper.folds', 'look.paper', 'style.folds', 'Plis d’une carte dépliée', ['pliure', 'papier']), watch: false},
  t('look.effects.foil', 'look.paper', 'style.effects.foil', 'Dorure', ['or', 'doré', 'métal', 'gold', 'reflets']),
  {...r('look.form.margin', 'look.form', 'style.margin', 'Marge (passe-partout)', ['bord', 'cadre'], MAP), watch: false},
  {...t('look.form.ring', 'look.form', 'style.ring', 'Contour de la forme', ['trait', 'cercle'], MAP), watch: false},
  r('look.trace.stroke', 'look.trace', 'style.stroke', 'Épaisseur des rues', ['trait', 'routes'], MAP),
  r('look.trace.water', 'look.trace', 'style.waterScale', 'Mise en valeur des cours d’eau', ['rivière', 'fleuve'], MAP),
  r('look.orient.bearing', 'look.orient', 'places.bearing', 'Orientation de la carte', ['rotation', 'tourner', 'nord', 'boussole', 'pivoter'], MAP),
  a('look.orient.north', 'look.orient', '#btn-north-up', 'Nord en haut', ['orientation', 'redresser', 'rotation'], MAP),
  r('look.orient.pitch', 'look.orient', 'places.pitch', 'Perspective de la carte', ['inclinaison', 'incliner', '3d', 'relief', 'vue oblique', 'pitch'], MAP),
  r('look.trace.major', 'look.trace', 'style.trace.major', 'Épaisseur des grands axes', ['boulevards', 'avenues', 'autoroutes', 'hiérarchie'], MAP),
  r('look.trace.minor', 'look.trace', 'style.trace.minor', 'Épaisseur des rues de quartier', ['ruelles', 'hiérarchie'], MAP),
  r('look.trace.path', 'look.trace', 'style.trace.path', 'Épaisseur des chemins', ['sentiers', 'pistes', 'hiérarchie'], MAP),
  r('look.trace.coast', 'look.trace', 'style.coast.width', 'Ligne de côte', ['rive', 'littoral', 'berge', 'contour'], MAP),
  t('look.labels.places', 'look.trace', 'style.mapLabels.quarters', 'Noms des quartiers sur la carte', ['nom', 'étiquette', 'quartier', 'toponyme', 'lieu-dit'], MAP),
  t('look.labels.water', 'look.trace', 'style.mapLabels.water', 'Noms de l’eau sur la carte', ['nom', 'rivière', 'fleuve', 'lac', 'étiquette'], MAP),
  t('look.overflow.water', 'look.trace', 'style.overflow.water', 'L’eau déborde sur le passe-partout', ['débord', 'fleuve', 'marge', 'dépasser', 'sortir'], MAP),
  t('look.overflow.marker', 'look.trace', 'style.overflow.marker', 'Le repère dépasse de la carte', ['débord', 'repère', 'dépasser', 'sortir'], MAP),
  t('look.labels.streets', 'look.trace', 'style.mapLabels.streets', 'Noms des rues sur la carte', ['nom', 'rue', 'avenue', 'étiquette', 'boulevard'], MAP),
  t('look.trace.bridges', 'look.trace', 'style.trace.bridges', 'Ponts soulignés', ['pont', 'viaduc', 'filet'], MAP),
  t('look.effects.hatch', 'look.effects', 'style.effects.hatch', 'Eau hachurée', ['rivière', 'gravure'], MAP),
  t('look.effects.outline', 'look.effects', 'style.effects.outline', 'Bâtiments en contour', ['immeubles'], MAP),
  t('look.effects.pencil', 'look.effects', 'style.effects.pencil', 'Trait crayon', ['dessin', 'esquisse'], MAP),
  t('look.effects.glow', 'look.effects', 'style.effects.glow', 'Lueur', ['néon', 'lumineux', 'sombre'], MAP),
  t('look.effects.night', 'look.effects', 'style.effects.night', 'Ville la nuit (rues allumées selon leur classe)', ['nuit', 'nocturne', 'éclairage', 'réverbères', 'lumières', 'sodium'], MAP),
  t('look.effects.waterlines', 'look.effects', 'style.effects.waterlines', 'Lignes d’eau gravées', ['rives', 'gravure'], MAP),
  t('look.effects.dots', 'look.effects', 'style.effects.dots', 'Bâtiments pointillés', ['points', 'immeubles'], MAP),
  t('look.effects.parkHatch', 'look.effects', 'style.effects.parkHatch', 'Parcs hachurés', ['espaces verts', 'jardins'], MAP),
  t('look.effects.riso', 'look.effects', 'style.effects.riso', 'Surimpression riso', ['risographie', 'décalage'], MAP),
  t('look.effects.waterOutline', 'look.effects', 'style.effects.waterOutline', 'Eau en contour', ['rivière', 'rives', 'plan'], MAP),
  t('look.effects.parkOutline', 'look.effects', 'style.effects.parkOutline', 'Parcs en contour', ['espaces verts', 'jardins'], MAP),
  t('look.focus.halo', 'look.focus', 'style.effects.halo', 'Halo du souvenir', ['effacer', 'flou', 'centre', 'cœur', 'forme', 'contour', 'dessiner'], MAP),
  t('look.focus.quarter', 'look.focus', 'style.effects.quarter', 'Quartier en relief', ['mettre en valeur'], MAP),
  t('look.focus.gradient', 'look.focus', 'style.effects.gradient', 'Couleur en dégradé, du lieu vers le gris neutre', ['dégradé', 'teinte', 'gris', 'neutre', 'couleur du repère', 'désaturer'], MAP),
  a('look.layers.zoneDraw', 'look.layers', '#btn-zone-draw', 'Dessiner une zone teintée', ['quartier', 'zone', 'teinte', 'surligner', 'dessiner', 'opacité', 'contour'], MAP),
  n('look.layers.zoneFind', 'look.layers', '#btn-zone-open', 'Choisir un quartier à teinter', ['quartier', 'zone', 'arrondissement', 'nom'], MAP),
  a('look.layers.noteArrow', 'look.layers', '#btn-note-arrow', 'Ajouter une flèche sur la carte', ['annotation', 'flèche', 'montrer', 'pointer', 'couleur', 'taille'], MAP),
  n('look.layers.noteWord', 'look.layers', '#btn-note-open', 'Écrire un mot sur la carte', ['annotation', 'manuscrit', 'écriture', 'mot', 'note'], MAP),
  {...t('look.ornaments.scale', 'look.ornaments', 'style.ornaments.scale', 'Échelle graphique', ['kilomètres', 'mètres'], MAP), journal: 'look.ornaments'},
  t('look.ornaments.compass', 'look.ornaments', 'style.ornaments.compass', 'Rose des vents', ['boussole', 'nord'], MAP),
  t('look.ornaments.grid', 'look.ornaments', 'style.ornaments.grid', 'Graduations (latitude et longitude)', ['grille', 'coordonnées'], MAP),
  t('look.ornaments.neatline', 'look.ornaments', 'style.ornaments.neatline', 'Bordure graduée (minutes de latitude et longitude)', ['bordure', 'graduations', 'minutes', 'carte ancienne'], MAP),
  t('look.ornaments.cartouche', 'look.ornaments', 'style.ornaments.cartouche', 'Cartouche ancien (titre et coordonnées)', ['cartouche', 'carte ancienne', 'enroulement', 'titre'], MAP),
  t('look.ornaments.legend', 'look.ornaments', 'style.ornaments.legend', 'Légende des calques affichés', ['légende', 'clé', 'calques'], MAP),
  t('look.effects.shadows', 'look.effects', 'style.effects.shadows', 'Ombres portées des bâtiments', ['ombre', 'soleil', 'hauteur', 'volume', 'relief'], MAP),
  t('look.effects.watercolor', 'look.effects', 'style.effects.watercolor', 'Aquarelle', ['lavis', 'peinture', 'pinceau', 'pigment'], MAP),
  t('look.effects.halftone', 'look.effects', 'style.effects.halftone', 'Trame en demi-teinte', ['points', 'impression', 'sérigraphie', 'dissoudre', 'fondu'], MAP),
  t('look.layers.parks', 'look.layers', 'style.layers.parks', 'Calque Parcs et espaces verts', ['jardins', 'verdure'], MAP),
  t('look.layers.buildings', 'look.layers', 'style.layers.buildings', 'Calque Bâtiments', ['immeubles', 'maisons'], MAP),
  r('look.layers.tone.water', 'look.layers', 'style.layerTone.water', 'Intensité de l’eau', ['opacité', 'transparence', 'calque', 'rivière'], MAP),
  r('look.layers.tone.parks', 'look.layers', 'style.layerTone.parks', 'Intensité des parcs', ['opacité', 'transparence', 'calque'], MAP),
  n('look.layers.order', 'look.layers', '#layer-order', 'Ordre des calques', ['dessus', 'dessous', 'superposition', 'premier plan', 'glisser'], MAP),
  r('look.layers.tone.buildings', 'look.layers', 'style.layerTone.buildings', 'Intensité des bâtiments', ['opacité', 'transparence', 'calque'], MAP),
  r('look.layers.tone.rail', 'look.layers', 'style.layerTone.rail', 'Intensité des voies ferrées', ['opacité', 'transparence', 'calque'], MAP),
  t('look.layers.rail', 'look.layers', 'style.layers.rail', 'Calque Voies ferrées', ['train', 'rails'], MAP),
  t('look.layers.transit', 'look.layers', 'style.layers.transit', 'Calque Métro et tramway', ['métro', 'tramway', 'transports'], MAP),
  t('look.layers.nature', 'look.layers', 'style.layers.nature', 'Calque Nature', ['zones humides', 'marais', 'champs', 'campagne'], MAP),
  t('look.layers.ferry', 'look.layers', 'style.layers.ferry', 'Calque Ferries', ['bac', 'bateau', 'traversée'], MAP),
  // intensité du métro, de la nature et des ferries : curseurs affichés avec leur calque seulement (comme le rayon autour du repère), hors registre
  {...n('look.colors', 'look.colors', '#colors-box', 'Personnaliser les couleurs', ['teintes', 'palette'], MAP), watch: false},
  {...t('look.sources', 'look.sources', 'style.attribution', 'Mention complète des sources', ['openstreetmap', 'licence', 'crédits'], MAP), journal: 'look.sources'},
  {...n('look.illustration', 'look.illustration', '#illustration-section button, #illustration-section input', 'Illustration (image, prompt, cadrage)', ['image', 'dessin', 'ia', 'prompt'], ILLUS), journal: 'look.illustration'},
  r('look.illus.zoom', 'look.illustration', 'illustration.zoom', 'Zoom de l’illustration', ['cadrage', 'agrandir'], ILLUS),
  r('look.illus.bright', 'look.illustration', 'illustration.bright', 'Luminosité de l’illustration', ['clair', 'sombre'], ILLUS),
  r('look.illus.contrast', 'look.illustration', 'illustration.contrast', 'Contraste de l’illustration', [], ILLUS),
  r('look.illus.satur', 'look.illustration', 'illustration.satur', 'Saturation de l’illustration', ['couleurs', 'vif'], ILLUS),
  r('look.illus.grain', 'look.illustration', 'illustration.grain', 'Grain de l’illustration', ['texture', 'bruit'], ILLUS),
  t('look.illus.flat', 'look.illustration', 'illustration.flat', 'Aplats (couleurs réduites)', ['affiche', 'pop'], ILLUS),
  t('look.illus.upscale', 'look.illustration', 'illustration.upscale', 'Agrandir l’illustration ×2', ['qualité', 'résolution', 'netteté'], ILLUS),
  n('look.font.title', 'look.textfonts', '#font-title-seg', 'Police du titre', ['typographie', 'écriture', 'lettres', 'caractères', 'titre', 'vintage', 'manuscrite']),
  n('look.cardframe.line', 'look.form', '#card-line', 'Bordure de la carte : simple, double, pointillée, tirets, points…', ['bordure', 'filet', 'encadrement', 'pointillé', 'double ligne', 'coins', 'crayon'], MAP),
  r('look.cardframe.width', 'look.form', 'style.cardFrame.width', 'Épaisseur de la bordure de la carte', ['filet', 'ligne'], MAP),
  r('look.cardframe.gap', 'look.form', 'style.cardFrame.gap', 'Éloignement de la bordure de la carte', ['marge de la bordure'], MAP),
  t('look.cardframe.shadow', 'look.form', 'style.cardFrame.shadow', 'Ombre portée de la carte', ['relief', 'ombre de la bordure'], MAP),
  r('look.cardframe.fade', 'look.form', 'style.cardFrame.fade', 'Fondu des bords de la carte vers le papier', ['estomper', 'dégradé', 'bords flous', 'transparence'], MAP),
  n('look.typo.lines', 'look.textfonts', '#ts-keys', 'Réglage détaillé de chaque texte (graisse, couleur, ombre, contour)', ['gras', 'italique', 'couleur du texte', 'opacité', 'flou', 'halo', 'lettrage']),
  n('look.font.text', 'look.textfonts', '#font-seg', 'Police du texte', ['typographie', 'écriture', 'lettres', 'caractères', 'dédicace', 'noms', 'manuscrite']),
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
  a('object.light', 'object.export', '#btn-light', 'Lumière sur l’affiche', ['reflet', 'dorure', 'eau', 'nuit', 'lumières', 'éclairage']),
  a('object.video', 'object.export', '#btn-video', 'Créer la vidéo en boucle', ['mp4', 'boucle', 'story', 'rayon de lumière', 'néon', 'clignoter', 'clignotement']),
  a('object.share', 'object.share', '#btn-share', 'Copier le lien de l’affiche', ['partager', 'envoyer', 'url']),
  a('object.gift', 'object.export', '#btn-gift', 'Copier le lien Présentoir', ['offrir', 'cadeau', 'partager', 'lumière']),
  t('object.safe', 'object.export', 'ui.safeZone', 'Afficher la zone de sécurité', ['marges', 'imprimante', 'bord']),
  a('object.cfg', 'object.files', '#btn-cfg-export', 'Exporter l’affiche ouverte (fichier d’affiche)', ['sauvegarder', 'configuration', 'télécharger']),
  n('object.open', 'object.files', '#cfg-in', 'Importer un fichier d’affiche', ['importer', 'charger', 'ouvrir', 'mettre à jour']),
  a('object.backup', 'object.files', '#btn-saves-backup', 'Tout exporter (fichier de toutes mes affiches)', ['copie', 'archive', 'sauvegarder']),
  n('object.saves', 'object.files', '#open-state', 'Enregistrer dans Mes affiches', ['sauver', 'nom', 'enregistrer sous', 'corbeille']),
];
// Effets, ornements, calques et couleurs (#182) : désormais sous « Plus de réglages », mais posés par les gabarits et ambiances : un écart ne l'ouvre pas d'office
for (const s of BASE) if (['look.effects', 'look.focus', 'look.ornaments', 'look.layers', 'look.colors'].includes(s.section)) s.watch = false;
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
    ...TYPO_TYPES.map(t => o(`look.duo.${t.id}`, 'look.fonts', `#duos [data-v="${t.id}"]`, `Polices ${t.name}`, ['typographie', 'police', 'écriture', 'lettrage', 'préréglage'])),
    ...TEXTURES.map(([k, nm]) => o(`look.texture.${k}`, 'look.theme', `#textures [data-v="${k}"]`, `Papier ${nm}`, ['texture', 'fond'])),
    ...MARKERS.map(([k, nm]) => o(`place.marker.style.${k}`, 'place.markerStyle', `#marks [data-v="${k}"]`, `Repère ${nm}`, ['épingle', 'symbole'], MAP)),
    ...DENSITIES.map(k => o(`look.trace.density.${k}`, 'look.trace', `#trace-density [data-v="${k}"]`, `Densité du tracé ${DENSITY_LABELS[k]}`, ['rues', 'détail', 'simplifier', 'épurer'], MAP)),
    ...Object.entries(LAYER_TREATMENTS).flatMap(([l, ts]) => ts.map(k => o(`look.layers.treatment.${l}.${k}`, 'look.layers', `#tr-${l} [data-v="${k}"]`, `${LAYER_NAMES_FR[l]} : ${TREATMENT_NAMES[k]}`, ['calque', 'contour', 'motif', 'rendu'], MAP))),
    ...TUNNEL_STYLES.map(k => o(`look.trace.tunnels.${k}`, 'look.trace', `#trace-tunnels [data-v="${k}"]`, `Tunnels ${TUNNEL_LABELS[k]!.toLowerCase()}`, ['souterrain', 'passage'], MAP)),
    ...PRINT_TONES.map(k => o(`look.effects.print.${k}`, 'look.effects', `#print-tone [data-v="${k}"]`, `Tirage ${PRINT_TONE_LABELS[k]}`, ['cyanotype', 'néon', 'linogravure', 'taille-douce', 'gravure', 'impression', 'virage'], MAP)),
    ...PRINT_BOOSTS.map(k => o(`object.boost.${k}`, 'object.export', `#boost-seg [data-v="${k}"]`, `Renfort pour l’impression : ${PRINT_BOOST_LABELS[k]!.toLowerCase()}`, ['pâle', 'contraste', 'délavé', 'imprimante', 'papier glacé', 'foncer', 'impression maison'])),
    ...LINE_CAPS.map(k => o(`look.trace.cap.${k}`, 'look.trace', `#trace-cap [data-v="${k}"]`, `Bout du trait ${LINE_CAP_LABELS[k]}`, ['extrémité', 'rues', 'arrondi'], MAP)),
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
