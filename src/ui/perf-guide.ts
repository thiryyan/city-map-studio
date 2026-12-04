/* City Map Studio — Procédure guidée des essais de performance (#135) : une carte par test (but, budget, étapes numérotées, raccourci
 * « Aller à… », mesure dont l'état ✓/✗ est rappelé) et la liste de contrôle d'un relevé complet sur téléphone.
 * Données seules (sans DOM) : l'affichage est dans src/ui/about.tsx. Ce que le scénario « Lancer les essais » rejoue par le code
 * (src/features/perf-scenario.ts) est signalé sur la carte ; le reste exige un geste réel. */
import type {StepId} from './state.js';

/** Raccourci : ferme la fenêtre, puis affiche l'étape, déplie et fait défiler jusqu'à la section (`target`), active le mode Modifier, ou recharge la page */
export interface Shortcut { label: string; step?: StepId; target?: string; edit?: boolean; reload?: boolean; tab?: 'variants' | 'recipes' | 'describe' }
export interface Card {
  id: string; title: string; goal: string;
  /** Mesures de perf.ts dont le dernier état est rappelé sur la carte */
  keys: string[];
  /** Budget en clair */
  budget: string;
  steps: string[];
  go: Shortcut;
  /** Vrai : seul un geste réel peut le mesurer (le scénario ne le rejoue pas) ; faux : le scénario le mesure, la carte sert à recouper */
  manual: boolean;
  /** Ce que fait « Lancer les essais » pour ce test, ou pourquoi il ne le peut pas */
  auto: string;
}

export const CARDS: Card[] = [
  {id: 'ouverture', manual: true, title: 'Ouverture jusqu\'à l\'aperçu', goal: 'Temps entre le début du chargement de la page et l\'aperçu de l\'affiche.', keys: ['ouverture'], budget: '≤ 3 s',
    steps: ['Fermez complètement l\'application (retirez-la de la liste des applications récentes).', 'Rouvrez-la depuis l\'icône et attendez l\'aperçu de l\'affiche.', 'Rouvrez « À propos et dépannage » : la mesure « Ouverture » est en tête des mesures.', 'Recommencez 3 fois ; notez le pire.'],
    go: {label: 'Recharger la page', reload: true}, auto: 'Aucun : l\'ouverture ne se rejoue pas sans recharger la page, donc à relever à la main.'},
  {id: 'reglage', manual: false, title: 'Réglage visible', goal: 'Temps entre le changement d\'un réglage et l\'aperçu (ou la carte) redessiné.', keys: ['reglage'], budget: '≤ 400 ms',
    steps: ['Ouvrez « Thème » dans l\'étape L\'allure.', 'Choisissez un thème différent de l\'actuel, trois fois de suite, en attendant l\'aperçu à chaque fois.', 'Rouvrez « À propos et dépannage » : lisez « Réglage visible » (dernier réglage).'],
    go: {label: 'Aller à Thème', step: 'look', target: '#theme-box'}, auto: 'Rejoué sur l\'affiche de démonstration : changement de thème, 3 passages.'},
  {id: 'geste', manual: true, title: 'Geste sur la carte', goal: 'Fluidité du glisser et du pincer : intervalle entre deux images (95e centile).', keys: ['geste'], budget: '≤ 20 ms entre deux images',
    steps: ['Touchez « Modifier » pour déplacer la carte.', 'Faites glisser la carte au doigt pendant 5 secondes sans lever le doigt, puis pincez pour zoomer.', 'Rouvrez « À propos et dépannage » : lisez « Geste sur la carte ».'],
    go: {label: 'Aller à la carte (mode Modifier)', step: 'place', edit: true}, auto: 'Un geste est simulé, mais seule la mesure au doigt est fiable : à relever à la main.'},
  {id: 'variantes', manual: false, title: 'Variantes : grille de 9 vignettes', goal: 'Temps de la grille complète et de la première vignette.', keys: ['variantes-grille', 'variantes-premiere'], budget: 'grille ≤ 2,5 s · première ≤ 0,5 s',
    steps: ['Ouvrez l\'étape L\'allure : la grille des Variantes se calcule.', 'Attendez que les 9 vignettes soient affichées.', 'Touchez « Autres variantes » une fois, puis rouvrez « À propos et dépannage ».'],
    go: {label: 'Aller aux Variantes', step: 'look', target: '#fold-inspire'}, auto: 'Rejoué sur l\'affiche de démonstration : vraie grille, 3 passages, cartes créées / réutilisées.'},
  {id: 'serie', manual: false, title: 'Série de 6 vignettes', goal: 'Temps pour afficher les vignettes d\'une Série de 6 affiches (une carte par affiche).', keys: ['serie-vignettes'], budget: '≤ 3 s',
    steps: ['Dans l\'étape L\'objet, créez une Série à partir de cette affiche.', 'Ajoutez 5 lieux (6 affiches en tout) et attendez les vignettes.', 'Rouvrez « À propos et dépannage » : lisez « Série de 6 vignettes ».', 'Quittez la Série quand vous avez fini.'],
    go: {label: 'Aller aux Séries', step: 'object', target: '#fold-series'}, auto: 'Rejoué sur une Série de démonstration de 6 villes, en mémoire : vos Séries ne sont pas touchées.'},
  {id: 'export-a4', manual: false, title: 'Export A4', goal: 'Temps de l\'export, du toucher sur « Exporter » au fichier prêt.', keys: ['export-a4'], budget: '≤ 6 s',
    steps: ['Dans l\'étape L\'objet, section Rendu : format A4, PNG.', 'Touchez « Exporter » et attendez le fichier.', 'Rouvrez « À propos et dépannage » : lisez « Export A4 ».'],
    go: {label: 'Aller au Rendu', step: 'object', target: '#fold-render'}, auto: 'Rejoué sur l\'affiche de démonstration : même chemin que « Exporter », 3 passages, aucun fichier téléchargé.'},
  {id: 'export-10x15', manual: false, title: 'Export 10 × 15', goal: 'Temps de l\'export au format carte postale.', keys: ['export-10x15'], budget: '≤ 3 s',
    steps: ['Dans l\'étape L\'objet, section Rendu : format 10 × 15 cm, PNG.', 'Touchez « Exporter » et attendez le fichier.', 'Rouvrez « À propos et dépannage » : lisez « Export 10 × 15 ».'],
    go: {label: 'Aller au Rendu', step: 'object', target: '#fold-render'}, auto: 'Rejoué sur l\'affiche de démonstration, comme l\'export A4.'},
  {id: 'qr-visible', manual: false, title: 'Code QR visible après la saisie', goal: 'Temps entre la saisie qui rend le lien (ou le message) valide et le code dessiné sur l\'aperçu, le module du code étant déjà chargé.', keys: ['qr-visible'], budget: '≤ 400 ms',
    steps: ['Dans l\'étape L\'histoire, ouvrez « Son et souvenir ».', 'Collez un lien https:// (ou saisissez-le d\'un coup), attendez le code sur l\'aperçu ; recommencez avec un autre lien, trois fois (la première saisie charge le module : elle n\'est pas jugée).', 'Rouvrez « À propos et dépannage » : lisez « Code QR visible après la saisie ».'],
    go: {label: 'Aller à Son et souvenir', step: 'story', target: '#sound'}, auto: 'Rejoué sur l\'affiche de démonstration : lien saisi, code dessiné, 3 passages (module chargé avant). Le relevé à la main recoupe sur le téléphone.'},
  {id: 'onde-prete', manual: false, title: 'Onde prête après le choix du fichier', goal: 'Temps entre le choix d\'un MP3 de 3 minutes (décodage, extrait, réduction en barres) et l\'onde dessinée sur l\'aperçu.', keys: ['onde-prete'], budget: '≤ 2 s',
    steps: ['Dans l\'étape L\'histoire, ouvrez « Son et souvenir », section Onde sonore.', 'Choisissez un MP3 de 3 minutes environ et chronométrez jusqu\'à l\'onde sur l\'aperçu ; recommencez trois fois.', 'Rouvrez « À propos et dépannage » : lisez « Onde prête après le choix du fichier ».'],
    go: {label: 'Aller à Son et souvenir', step: 'story', target: '#sound'}, auto: 'Rejoué sur un signal de démonstration de 3 minutes (réduction et dessin de la même chaîne ; le décodage du MP3 par le navigateur se relève à la main sur le téléphone).'},
  {id: 'video-prete', manual: true, title: 'Vidéo prête après le clic', goal: 'Temps entre le clic sur « Créer la vidéo » et le fichier MP4 prêt (4 s, 30 images/s, 1080 × 1350).', keys: ['video-prete'], budget: '≤ 15 s',
    steps: ['Dans l\'étape L\'objet, section Vidéo en boucle : format 4:5, fond au choix.', 'Touchez « Créer la vidéo » et attendez la lecture ; recommencez trois fois.', 'Rouvrez « À propos et dépannage » : lisez « Vidéo prête après le clic ».'],
    go: {label: 'Aller à la vidéo', step: 'object', target: '#fold-video'}, auto: 'Aucun : le codeur vidéo de l\'appareil ne se rejoue pas sans geste, donc à relever à la main sur l\'Appareil S2x (WebCodecs requis).'},
  {id: 'decrire', manual: false, title: 'Décrire en mots : réponse collée appliquée', goal: 'Temps pour appliquer une proposition de « Décrire en mots » à l\'affiche, du toucher sur « Adopter » à l\'aperçu mis à jour.', keys: ['decrire-adoption'], budget: '≤ 400 ms',
    steps: ['Dans l\'étape L\'allure, ouvrez « Décrire en mots » et écrivez une demande.', 'Copiez le prompt, collez-le dans votre IA, puis touchez « Coller la réponse ».', 'Touchez « Adopter » sur une proposition, puis « Annuler » ; recommencez trois fois.', 'Rouvrez « À propos et dépannage » : lisez « Décrire en mots, proposition adoptée ».'],
    go: {label: 'Aller à Décrire en mots', step: 'look', target: '#fold-inspire', tab: 'describe'}, auto: 'Rejoué avec une réponse fixe sur l\'affiche de démonstration (même adoption que le bouton), 3 passages ; la vraie réponse d\'une IA se relève à la main.'},
];

/** Liste de contrôle d'un relevé complet sur téléphone : cases gardées sur l'appareil */
export interface CheckItem { id: string; text: string }
export const COURSE: CheckItem[] = [
  {id: 'etat', text: 'Préparer le téléphone : Chrome à jour, économiseur de batterie désactivé, batterie au-dessus de 50 %, autres applications fermées.'},
  {id: 'accord', text: 'Autoriser la carte (groupe « Moteur cartographique »), choisir « Vectoriel GPU », lancer « Diagnostiquer la connexion » : tout doit être ✓.'},
  {id: 'ouverture', text: 'Relever l\'ouverture 3 fois (carte « Ouverture jusqu\'à l\'aperçu » ci-dessus).'},
  {id: 'scenario', text: 'Lancer les essais automatiques et copier le rapport.'},
  {id: 'geste', text: 'Relever le geste au doigt (carte « Geste sur la carte »).'},
  {id: 'qr', text: 'Relever le code QR visible après la saisie (carte « Code QR visible après la saisie »), puis la réponse collée appliquée (carte « Décrire en mots »), 3 fois chacun.'},
  {id: 'pause', text: 'Laisser le téléphone au repos 2 minutes, puis relancer les essais automatiques : comparer les deux rapports (effet de la chaleur).'},
  {id: 'envoi', text: 'Transmettre les rapports copiés et les valeurs relevées à la main à la personne qui suit le projet, avec la version indiquée en haut de cette fenêtre.'},
];

/** Pourquoi tout n'est pas automatisé (résumé affiché dans l'application ; le détail est dans docs/strategie-tests-ivv.md, § 10) */
export const LIMITS: string[] = [
  'L\'ouverture et le premier réglage se mesurent depuis le chargement de la page : ils ne se rejouent pas sans la recharger, donc sans perdre le scénario en cours.',
  'La carte GPU et ses tuiles exigent votre accord et le réseau ; hors ligne ou sans accord, seul le moteur Fichier peut être essayé.',
  'Un geste simulé envoie des événements au code, sans doigt : il ne mesure ni la gestion du toucher ni la rétroaction de l\'écran.',
  'La mémoire et la chaleur de l\'appareil évoluent entre deux passages : d\'où 3 passages, la médiane et le pire cas, et un historique pour comparer deux relevés.',
  'Piloter à distance le Chrome du téléphone (USB, Playwright) donnerait des mesures encore plus reproductibles, mais demande un poste, un câble et un réglage : non retenu pour l\'instant (voir l\'analyse).',
];
