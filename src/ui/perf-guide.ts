/* City Map Studio — Procédure guidée des essais de performance (#135) : une carte par test (but, budget, étapes numérotées, raccourci
 * « Aller à… », mesure dont l'état ✓/✗ est rappelé) et le parcours complet sur téléphone (porte 3 de l'Horizon 2), en liste à cocher.
 * Données seules (sans DOM) : l'affichage est dans src/ui/about.tsx. Ce que le scénario « Lancer les essais » rejoue par le code
 * (src/features/perf-scenario.ts) est signalé sur la carte ; le reste exige un geste réel. */
import type {StepId} from './state.js';

/** Raccourci : ferme la fenêtre, puis affiche l'étape, déplie et fait défiler jusqu'à la section (`target`), active le mode Modifier, ou recharge la page */
export interface Shortcut { label: string; step?: StepId; target?: string; edit?: boolean; reload?: boolean }
export interface Card {
  id: string; title: string; goal: string;
  /** Mesures de perf.ts dont le dernier état est rappelé sur la carte */
  keys: string[];
  /** Budget en clair */
  budget: string;
  steps: string[];
  go: Shortcut;
  /** Ce que fait « Lancer les essais » pour ce test, ou pourquoi il ne le peut pas */
  auto: string;
}

export const CARDS: Card[] = [
  {id: 'ouverture', title: 'Ouverture jusqu\'à l\'aperçu', goal: 'Temps entre le début du chargement de la page et l\'aperçu de l\'affiche.', keys: ['ouverture'], budget: '≤ 3 s',
    steps: ['Fermez complètement l\'application (retirez-la de la liste des applications récentes).', 'Rouvrez-la depuis l\'icône et attendez l\'aperçu de l\'affiche.', 'Rouvrez « À propos et dépannage » : la mesure « Ouverture » est en tête des mesures.', 'Recommencez 3 fois ; notez le pire.'],
    go: {label: 'Recharger la page', reload: true}, auto: 'Non rejouable sans recharger la page : à relever ici, à la main.'},
  {id: 'reglage', title: 'Réglage visible', goal: 'Temps entre le changement d\'un réglage et l\'aperçu (ou la carte) redessiné.', keys: ['reglage'], budget: '≤ 400 ms',
    steps: ['Ouvrez « Thème » dans l\'étape L\'allure.', 'Choisissez un thème différent de l\'actuel, trois fois de suite, en attendant l\'aperçu à chaque fois.', 'Rouvrez « À propos et dépannage » : lisez « Réglage visible » (dernier réglage).'],
    go: {label: 'Aller à Thème', step: 'look', target: '#theme-box'}, auto: 'Rejoué sur l\'affiche de démonstration : changement de thème, 3 passages.'},
  {id: 'geste', title: 'Geste sur la carte', goal: 'Fluidité du glisser et du pincer : intervalle entre deux images (95e centile).', keys: ['geste'], budget: '≤ 20 ms entre deux images',
    steps: ['Touchez « Modifier » pour déplacer la carte.', 'Faites glisser la carte au doigt pendant 5 secondes sans lever le doigt, puis pincez pour zoomer.', 'Rouvrez « À propos et dépannage » : lisez « Geste sur la carte ».'],
    go: {label: 'Aller à la carte (mode Modifier)', step: 'place', edit: true}, auto: 'Simulé par des événements de pointeur (sans doigt) : la mesure au doigt reste à relever ici pour recouper.'},
  {id: 'variantes', title: 'Variantes : grille de 9 vignettes', goal: 'Temps de la grille complète et de la première vignette.', keys: ['variantes-grille', 'variantes-premiere'], budget: 'grille ≤ 2,5 s · première ≤ 0,5 s',
    steps: ['Ouvrez l\'étape L\'allure : la grille des Variantes se calcule.', 'Attendez que les 9 vignettes soient affichées.', 'Touchez « Autres variantes » une fois, puis rouvrez « À propos et dépannage ».'],
    go: {label: 'Aller aux Variantes', step: 'look', target: '#fold-variants'}, auto: 'Rejoué sur l\'affiche de démonstration : vraie grille, 3 passages, cartes créées / réutilisées.'},
  {id: 'serie', title: 'Série de 6 vignettes', goal: 'Temps pour afficher les vignettes d\'une Série de 6 affiches (une carte par affiche).', keys: ['serie-vignettes'], budget: '≤ 3 s',
    steps: ['Dans l\'étape L\'objet, créez une Série à partir de cette affiche.', 'Ajoutez 5 lieux (6 affiches en tout) et attendez les vignettes.', 'Rouvrez « À propos et dépannage » : lisez « Série de 6 vignettes ».', 'Quittez la Série quand vous avez fini.'],
    go: {label: 'Aller aux Séries', step: 'object', target: '#fold-series'}, auto: 'Rejoué sur une Série de démonstration de 6 villes, en mémoire : vos Séries ne sont pas touchées.'},
  {id: 'export-a4', title: 'Export A4', goal: 'Temps de l\'export, du toucher sur « Exporter » au fichier prêt.', keys: ['export-a4'], budget: '≤ 6 s',
    steps: ['Dans l\'étape L\'objet, section Rendu : format A4, PNG.', 'Touchez « Exporter » et attendez le fichier.', 'Rouvrez « À propos et dépannage » : lisez « Export A4 ».'],
    go: {label: 'Aller au Rendu', step: 'object', target: '#fold-render'}, auto: 'Rejoué sur l\'affiche de démonstration : même chemin que « Exporter », 3 passages, aucun fichier téléchargé.'},
  {id: 'export-10x15', title: 'Export 10 × 15', goal: 'Temps de l\'export au format carte postale.', keys: ['export-10x15'], budget: '≤ 3 s',
    steps: ['Dans l\'étape L\'objet, section Rendu : format 10 × 15 cm, PNG.', 'Touchez « Exporter » et attendez le fichier.', 'Rouvrez « À propos et dépannage » : lisez « Export 10 × 15 ».'],
    go: {label: 'Aller au Rendu', step: 'object', target: '#fold-render'}, auto: 'Rejoué sur l\'affiche de démonstration, comme l\'export A4.'},
];

/** Parcours complet sur téléphone (porte 3 de l'Horizon 2, relevés sur l'Appareil S2x) : cases gardées sur l'appareil */
export interface CheckItem { id: string; text: string }
export const COURSE: CheckItem[] = [
  {id: 'etat', text: 'Appareil prêt : Chrome à jour, économiseur de batterie désactivé, batterie au-dessus de 50 %, appareil à température ambiante, autres applications fermées.'},
  {id: 'entete', text: 'Version, appareil et écran relevés (en-tête de cette fenêtre) ; ce sont ceux de l\'Appareil S2x (412 × 892, densité 3,5).'},
  {id: 'accord', text: 'Services de carte autorisés (groupe « Moteur cartographique »), moteur Vectoriel GPU choisi, connexion diagnostiquée ✓.'},
  {id: 'ouverture', text: 'Ouverture : 3 ouvertures à froid, mesure relevée (carte « Ouverture »).'},
  {id: 'geste', text: 'Geste au doigt : glisser et pincer la carte (carte « Geste sur la carte »), puis comparer au geste simulé du rapport.'},
  {id: 'reglage', text: 'Réglage visible : 3 changements de thème (carte « Réglage visible »).'},
  {id: 'variantes', text: 'Variantes : grille de 9 vignettes, une fois à froid et une fois après « Autres variantes ».'},
  {id: 'serie', text: 'Série de 6 vignettes : créée, 6 affiches, vignettes affichées ; Série quittée ensuite.'},
  {id: 'exports', text: 'Exports A4 et 10 × 15 en PNG, fichiers ouverts pour vérifier qu\'ils sont complets.'},
  {id: 'scenario', text: '« Lancer les essais » joué en entier (3 passages), rapport copié.'},
  {id: 'pause', text: 'Appareil au repos 2 minutes, puis « Lancer les essais » rejoué : le second rapport est comparé au premier (chaleur, mémoire).'},
  {id: 'issue', text: 'Rapports et relevés collés dans l\'issue de la porte 3 (#124) ; version et empreinte indiquées.'},
];

/** Pourquoi tout n'est pas automatisé (résumé affiché dans l'application ; le détail est dans docs/analyse-automatisation-essais.md) */
export const LIMITS: string[] = [
  'L\'ouverture et le premier réglage se mesurent depuis le chargement de la page : ils ne se rejouent pas sans la recharger, donc sans perdre le scénario en cours.',
  'La carte GPU et ses tuiles exigent votre accord et le réseau ; hors ligne ou sans accord, seul le moteur Fichier peut être essayé.',
  'Un geste simulé envoie des événements au code, sans doigt : il ne mesure ni la gestion du toucher ni la rétroaction de l\'écran.',
  'La mémoire et la chaleur de l\'appareil évoluent entre deux passages : d\'où 3 passages, la médiane et le pire cas, et un historique pour comparer deux relevés.',
  'Piloter à distance le Chrome du téléphone (USB, Playwright) donnerait des mesures encore plus reproductibles, mais demande un poste, un câble et un réglage : non retenu pour l\'instant (voir l\'analyse).',
];
