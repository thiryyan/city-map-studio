/* City Map Studio — Sections du panneau (Horizon 5, lot 1, #166) : socle du registre des réglages (src/content/settings.ts) chargé au
 * démarrage, lu par les badges d'incompatibilité (libellé de la section, étape, « Plus de réglages ») et par la palette (chemin affiché).
 * Données pures (couche content). */
export type StepId = 'story' | 'place' | 'look' | 'object';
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
  'look.colors': {label: 'Couleurs', step: 'look', more: true},
  'look.paper': {label: 'Papier', step: 'look', more: true},
  'look.form': {label: 'Mise en page', step: 'look', group: 'Éléments de la carte'},
  'look.trace': {label: 'Tracé', step: 'look', group: 'Éléments de la carte'},
  'look.orient': {label: 'Orientation', step: 'look', group: 'Éléments de la carte'},
  'look.effects': {label: 'Effets', step: 'look', more: true},
  'look.focus': {label: 'Autour du repère', step: 'look', more: true},
  'look.ornaments': {label: 'Ornements', step: 'look', more: true},
  'look.layers': {label: 'Calques', step: 'look', group: 'Calques'},
  'look.sources': {label: 'Mention des sources', step: 'look', group: 'Éléments de la carte'},
  'look.textfonts': {label: 'Textes', step: 'look', more: true},
  'look.plates': {label: 'Plaques', step: 'look', more: true},
  'look.illustration': {label: 'Illustration', step: 'look', group: 'Éléments de l’illustration'},
  'look.titlePos': {label: 'Titre et sous-titre', step: 'look', group: 'Titre et sous-titre'},
  'object.export': {label: 'Exporter', step: 'object'},
  'object.share': {label: 'Partager', step: 'object', more: true},
  'object.files': {label: 'Mes affiches', step: 'object', group: 'Mes affiches'},
};

