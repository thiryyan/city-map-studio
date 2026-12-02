/* City Map Studio — Histoires (Horizon 4, lot 3, #151) : données pures.
 * Une histoire réunit un modèle de texte (dédicace, noms d'exemple) et une ambiance (clé de AMBIANCES : thème, polices, gabarit, repère,
 * papier, effets) pour une occasion. C'est un raccourci appliqué une fois (aucun champ du document, aucune migration) : voir
 * `applyStory` (src/features/presets.ts). Source unique : les textes sont ici, les réglages visuels restent dans l'ambiance référencée ;
 * le catalogue est vérifié sous Node (tests/node/stories.test.ts). `kind` est le type d'affiche conseillé : jamais imposé. */
export type StoryKind = 'map' | 'illustration' | 'map-illustration';
/** Noms des types d'affiche, pour le message d'une histoire */
export const KIND_LABELS: Record<StoryKind, string> = {map: 'Carte', illustration: 'Illustration', 'map-illustration': 'Carte + illustration'};
/** Une histoire : [clé, nom affiché, dédicace, noms d'exemple (posés seulement si le champ est vide ou porte encore un nom d'exemple),
 *  clé de l'ambiance appliquée avec l'histoire (AMBIANCES), type d'affiche conseillé (la carte si absent),
 *  chronologie (#152) : l'histoire active la numérotation des lieux et le trait qui les relie] */
export type Story = readonly [key: string, name: string, dedication: string, names: string, ambiance: string, kind?: StoryKind, chrono?: boolean];

export const STORIES: readonly Story[] = [
  ['rencontre', 'Une rencontre', 'Là où tout a commencé', 'Alice & Mathias', 'souvenir'],
  ['mariage', 'Un mariage', 'Le plus beau jour de notre vie', 'Alice & Mathias', 'mariage'],
  ['naissance', 'Une naissance', 'Bienvenue, petit trésor', 'Léa', 'naissance'],
  ['maison', 'Une maison', 'Bienvenue à la maison', 'Famille Martin', 'lettres'],
  ['voyage', 'Un voyage', 'Le voyage d\'une vie', 'Alice & Mathias', 'voyage'],
  ['anniversaire', 'Un anniversaire', 'Dix ans, et toujours ici', 'Alice & Mathias', 'gala'],
  ['reussite', 'Une réussite', 'Fiers du chemin parcouru', 'Camille', 'plan'],
  ['hommage', 'Un hommage', 'Pour ne jamais oublier', 'Jeanne', 'encre', 'map-illustration'],
  ['parcours', 'Notre parcours', 'De lieu en lieu, notre histoire', 'Alice & Mathias', 'ancienne', 'map', true]
];
