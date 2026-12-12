# Inventaire de l'interface

Référence de **chaque** commande de l'interface (`index.html`, `src/ui/`, `src/features/`), avec sa place dans le parcours en quatre étapes et l'identifiant de son élément. Une commande de l'interface absente de cette liste est un oubli à corriger ; une commande listée absente de l'interface est une régression.

Légende : **E** = essentiel (visible) · **P** = « Plus de réglages » (replié, mémorisé par appareil en `cms:more:<étape>`) · **H** = hors étapes (menu « À propos et dépannage », barre d'actions, aperçu, fenêtres).
Étapes : 1 L'histoire · 2 Le lieu · 3 L'allure · 4 L'objet.

Les identifiants sont en kebab-case anglais ; les sélecteurs de test passent par le rôle et le libellé. Les sections 1 à 7 sont tenues à la main ; la section 8 est produite depuis le registre des réglages.

## 1. Coquille, aperçu et barre d'actions (H)

- [x] Aperçu de l'affiche (canevas sous-jacent, carte, canevas de dessus) — `poster`, `cv-under`, `ml-map`, `vec-canvas`, `cv-over`
- [x] Carte focalisable au clavier : flèches (Maj : plus loin), + / − pour zoomer, Entrée pour placer le repère — `vec-canvas`
- [x] Verrou de lecture : toucher l'affiche ouvre la Modification — `shield`
- [x] Bascule « Modifier le lieu 2 » (gabarit Deux lieux) sur l'affiche — `place-switch`
- [x] Glisser les textes : zone du titre et zone des lignes du bas (souris, toucher, clavier : flèches, Maj, Origine, Échap) — `hit-title`, `hit-foot`
- [x] Glisser, pincer et recadrer l'illustration sur l'aperçu — `illustration-hit`, `illustration-frame`
- [x] Guide de la zone de sécurité sur l'aperçu — `safe-guide`
- [x] Mention des sources de la carte sous l'affiche — `map-credit`, `mc-omt`
- [x] Zoom avant — `btn-zoom-in`
- [x] Zoom arrière — `btn-zoom-out`
- [x] Modification : + et − zooment l'affiche entière ; « Déplacer la vue » fait glisser l'affiche agrandie — `btn-pan`, `pan-layer`
- [x] Centrer sur le repère — `btn-to-marker`
- [x] Barre d'état : indication « Touchez la carte pour placer le repère » — `place-hint`
- [x] Indication de la Modification (élément choisi et geste : « Carte · Glissez · pincez pour zoomer »), en message bref de quelques secondes à chaque changement de choix — `toast` (`edit-intent.ts`)
- [x] Vue « affiche seule » : entrée (bouton Aperçu), sortie (toucher, Échap, Revenir aux réglages), pincer / double toucher / molette / + − / 0 pour zoomer, flèches pour déplacer — `btn-clean`, `clean-exit`, `btn-zoom-exit`
- [x] Vue « affiche seule » : Ajuster à l'écran et badge « Mise au net… » — `btn-zoom-fit`, `zoom-sharp-badge`
- [x] Barre d'actions : Aperçu — `btn-clean`
- [x] Barre d'actions : Modifier / Lecture (bascule, `aria-pressed`) — `btn-edit`, `btn-edit-text`
- [x] Barre d'actions : groupe « Historique » — Annuler (Ctrl+Z) `btn-undo`
- [x] Barre d'actions : Rétablir (Ctrl+Maj+Z) — `btn-redo`
- [x] Barre d'actions : Comparer (maintenir le bouton, ou, au toucher, maintenir l'affiche ; Espace / Entrée au clavier) — `btn-compare`
- [x] Barre d'actions : « Étape suivante » (devient « Exporter » à la dernière étape) — `btn-next`
- [x] Enregistrer l'affiche en cours : Ctrl+S (⌘+S) — raccourci (`saves.ts`)
- [x] Sélection contextuelle en Modification (remplace « Que déplacer ? », #182) : toucher un élément le choisit, l'indication brève le nomme ; le repère et le tracé sont des commandes (`btn-place2`, `btn-route-draw`) — `edit-intent.ts` (`pick`)
- [x] Panneau coulissant : poignée (peek / half / full ; flèches haut et bas) — `grab`
- [x] Marque « City Map Studio » en tête de panneau — `brand`
- [x] Barre des étapes (onglets ARIA, flèches, Début, Fin) — `tabs`
- [x] Bandeau d'état unique et persistant (hors ligne, moteur, erreur, attente, mise à jour : Mettre à jour, Plus tard) — `banner`, `btn-banner`, `btn-banner-later`
- [x] Proposition d'ambiance au premier lancement (non bloquante, fermable) : ambiances, Fermer — `wel-strip`, `wel-amb`, `wel-close`
- [x] Alerte d'environnement (réseau bloqué, WebGL perdu) — `env-warn`
- [x] Taille du texte de l'interface : bouton A−, bouton A+, valeur — `btn-ui-smaller`, `btn-ui-larger`, `ui-scale-text` (→ Préférences)
- [x] Loupe « Rechercher un réglage » au bout de la barre des étapes, Ctrl / ⌘ + K, « / » hors d'un champ — `btn-cmdk`
- [x] Palette de commandes : champ, résultats (chemin, état, raison si sans objet), récents, Fermer — `cmdk`, `cmdk-q`, `cmdk-list`, `cmdk-close`
- [x] Badges « ⚠ n » d'un réglage activé mais sans effet (ou peu visible) : résumé de « Plus de réglages » replié, onglet d'étape — `.cbadge`
- [x] Texte choisi sur l'affiche, en Modifier : contour, mini-barre « Écrire · Régler » — `text-sel`, `text-minibar`, `btn-write`, `btn-tune`
- [x] Barre d'écriture : nom du texte, champ, ‹ ›, ✕, ✓ ; double-clic sur ordinateur — `writer`, `writer-in`, `writer-prev`, `writer-next`, `writer-cancel`, `writer-ok`
- [x] Guides magnétiques pendant le glissement d'un texte ou du code QR — `snap-guides`

## 2. Fenêtres et messages (H)

- [x] Message bref (toast, `role="status"`) — `toast`
- [x] Indicateur d'occupation (génération, import) — `busy`, `busy-text`
- [x] Aperçu au mur : couleur du mur, cadre, passe-partout, Télécharger l'aperçu, Fermer — `mockup`, `mock-walls`, `mock-frames`, `mock-mat`, `mock-dl`, `mock-close`

## 3. Étape 1 · L'histoire — « Que célébrez-vous ? »

### Essentiel (E)

- [x] Type d'affiche : Carte, Illustration, Carte + illustration — `mode-seg` (étape 1) ; rappel `btn-kind-change` (étape 3)
- [x] Histoires (une occasion : dédicace, noms d'exemple, ambiance) — `stories`, dans le groupe « Histoires » replié par défaut (`fold-stories`)
- [x] Groupe « Vos textes », replié par défaut — `fold-texts`
- [x] Groupe « Réglages de l'allure » (ambiances, thème, gabarit, polices), replié par défaut — `fold-look-core`
- [x] Titre (ville) : texte et case « Afficher » — `texts.title`, `show.title`
- [x] Sous-titre / région : texte et case « Afficher » — `texts.subtitle`, `show.subtitle`
- [x] Date : texte et case « Afficher » — `texts.date`, `show.date`
- [x] Date : choisir dans le calendrier — `date-in`
- [x] Noms : texte et case « Afficher » — `texts.names`, `show.names`
- [x] Dédicace : texte et case « Afficher » — `texts.dedication`, `show.dedication`
- [x] Avertissement d'ajustement du texte (« trop long, réduit ») — `fit-note`

### Plus de réglages (P)

- [x] Taille de tous les textes — `slider-ts-all`
- [x] Tailles par défaut — `btn-ts-reset`
- [x] Taille de chaque ligne : titre, sous-titre, dédicace, noms, date, coordonnées (6 curseurs) — `textScale.*`
- [x] Ordre des lignes (liste réordonnable) et « Ordre du gabarit » — `line-order-list`, `btn-order-reset`
- [x] Dédicace sur une ou deux lignes : Auto, Une ligne, Deux lignes — `ded-wrap-seg`
- [x] Coordonnées : case « Afficher » et saisie (vide : celles du repère) — `show.coords`, `coordsManual`
- [x] Coordonnées : format Décimal / Degrés ° ′ ″ — `coord-seg`
- [x] Légendes du lieu 1 et du lieu 2 (gabarit Deux lieux) — `label1-in`, `label2-in`, `labels-box`

## 4. Étape 2 · Le lieu — « Où cela s'est-il passé ? »

### Essentiel (E)

- [x] Recherche d'une adresse ou d'une ville (champ, Chercher), liste de résultats navigable, Échap pour fermer, annonce du nombre de résultats — `search-form`, `q`, `results`, `results-status`
- [x] Ma position actuelle (géolocalisation) — `btn-geo`
- [x] Villes préréglées (puces) et ville courante — `presets`, `city-text`
- [x] Cadrage par gestes (glisser, pincer) : zoom 10 à 18 — `zoom`, `oZoom`
- [x] Lieu de rencontre : texte du repère courant — `marker-text`
- [x] Placer le repère sur la carte (puis toucher la carte) — `btn-place2`
- [x] Au centre — `btn-marker-center`
- [x] Coordonnées du repère : saisie et Placer (décimal, DMS, lien Google Maps / OpenStreetMap) — `marker-form`, `marker-in`
- [x] Mention « Affiche illustrée : le lieu donne le titre… » (mode Illustration) — `pureillus`
- [x] Repère : style (10 styles) — `marks`
- [x] Repère : Plein / Contour — `fill-seg`
- [x] Repère : taille — `slider-msize`
- [x] Repère : opacité — `slider-mop`
- [x] Repère : couleur (puces de la palette + couleur personnalisée) — `m-colors`, `m-color`
- [x] Lieu édité : Lieu 1 / Lieu 2 (gabarit Deux lieux) — `place-box`, `place-seg`

### Plus de réglages (P)

- [x] Lieux multiples : liste, ajouter un lieu, retirer, renommer — `m-list`, `btn-add-place`, `places-hint`
- [x] Groupes de 1ᵉʳ niveau de l'étape Le lieu : Plusieurs lieux, Itinéraire, Ciel du jour J — `fold-places`, `fold-route`, `fold-sky`
- [x] Groupes de 1ᵉʳ niveau de L'allure : Titre et sous-titre, Lignes du bas — `fold-title-pos`, `fold-foot-pos`
- [x] Gabarit « Frise » : conseil sous « Plusieurs lieux », case « Numéroter » masquée — `frieze-hint`
- [x] Modification › Repère : choix du lieu à placer (1 à 6) — `mark-bar`, `mark-seg`
- [x] Numéroter les lieux (légende sous la carte) — `places.numbered`
- [x] Relier les lieux par un trait — `places.linkMarkers`
- [x] Style du trait : forme (droit, en arc), pointillés ou plein, couleur, épaisseur — `link-style`, `linkShape`, `linkDash`, `linkColor`, `link-w`
- [x] Chronologie : date de chaque lieu, monter / descendre, « Cadrer tous les lieux » — `btn-fit-places`, `.prow`
- [x] Deux lieux : légendes et lieu édité (voir étape 1 et ci-dessus)
- [x] Itinéraire : importer un tracé GPX (fichier) — `gpx-in`
- [x] Itinéraire : Coller le GPX (presse-papiers) et zone de texte — `btn-gpx-paste`, `gpx-text`
- [x] Itinéraire : Importer le GPX collé — `btn-gpx-import`
- [x] Itinéraire : avertissement d'import — `route-warn`
- [x] Itinéraire : afficher l'itinéraire — `route-show`, `route-info`
- [x] Itinéraire : couleur (repère, rues, filets) — `routeColor`
- [x] Itinéraire : épaisseur — `route-w`
- [x] Itinéraire : pointillés — `route-dash`
- [x] Itinéraire : Cadrer sur l'itinéraire — `btn-fit-route`
- [x] Itinéraire : Retirer — `btn-del-route`
- [x] Préparer l'itinéraire avec une IA : type de parcours — `rp-kind`
- [x] Préparer l'itinéraire avec une IA : étapes (lieux de l'affiche) et autres étapes — `rp-places`, `rp-extra`
- [x] Préparer l'itinéraire avec une IA : aller simple / boucle — `rp-loop`
- [x] Préparer l'itinéraire avec une IA : langue du prompt — `rp-lang`
- [x] Préparer l'itinéraire avec une IA : prompt et Copier le prompt — `route-prompt-out`, `btn-copy-route`
- [x] Ciel du jour J : date et heure locales — `sky-when`
- [x] Ciel du jour J : fuseau horaire — `sky-tz`
- [x] Ciel du jour J : constellations, grille, lune, planètes, Voie lactée — `style.sky.*`
- [x] Crédits des données (OpenStreetMap, OpenFreeMap, MapLibre, Nominatim) — `credit` (→ À propos)

## 5. Étape 3 · L'allure — « À quoi doit-elle ressembler ? »

### Essentiel (E)

- [x] Ambiances (thème, polices, gabarit, repère, papier assortis) — `ambiances`
- [x] Thème : catégories et cartes de thèmes — `theme-cats`, `themes`, `theme-cur`
- [x] Alerte de contraste du thème — `contrast-warn`
- [x] Gabarit (cartes de gabarits ; mode Carte) — `layouts`
- [x] Polices : duos titre + texte (radiogroupe) et titre automatique — `duos`, `title-auto`
- [x] Illustration · Pistes à proposer à l'IA (puces, ajout libre) — `lead-chips`, `lead-form`, `lead-in`
- [x] Illustration · Trouver des pistes dans la carte — `btn-scan-leads`, `lead-sugg`
- [x] Illustration · Wikipédia : case, Lieux remarquables, mention de confidentialité — `wiki-on`, `btn-wiki-leads`, `wiki-hint`, `wiki-priv`
- [x] Illustration · Moment de la journée, Saison, Palette (IA, thème, photo), Langue du prompt — `moment-seg`, `season-seg`, `palette-seg`, `lang-seg`
- [x] Illustration · Prompt (lecture), Copier le prompt, infos — `prompt-out`, `btn-copy-prompt`, `prompt-info`
- [x] Illustration · Importer l'image : glisser, coller (Ctrl+V / bouton), choisir un fichier — `illustration-drop`, `btn-illustration-paste`, `illustration-in`
- [x] Illustration · Fichier importé : miniature, nom, Remplacer, Retirer — `illustration-file`, `illustration-thumb`, `illustration-in2`, `btn-illustration-del`
- [x] Illustration · Messages (image absente, erreur) — `illustration-missing`, `illustration-err`
- [x] Illustration · Cadrage : Remplir l'affiche / Image entière, zoom, Recentrer — `illustration-fit-seg`, `slider-illustration-zoom`, `btn-illustration-center`
- [x] Illustration · Qualité d'impression par format — `illustration-quality`
- [x] Inspirez-moi : section à trois onglets (Variantes, Mes recettes, Décrire en mots ; flèches, Début, Fin ; onglet mémorisé), un seul panneau monté — `fold-inspire`, `inspire-tabs`, `insp-tb-variants`, `insp-tb-recipes`, `insp-tb-describe`, `inspire-panel`
- [x] Inspirez-moi › Variantes : grille de neuf propositions, Autres variantes, adoption d'un toucher — `variants-grid`

### Plus de réglages (P)

- [x] Couleurs d'après une image : l'illustration — `btn-pal-illustration`
- [x] Couleurs d'après une image : une photo, palette Claire / Sombre, aperçu — `photo-in`, `photo-pal`, `photo-sw`, `photo-seg`, `photo-note`
- [x] Personnaliser les 12 teintes — `colors`, `colors-box`
- [x] Papier : textures — `textures`
- [x] Papier jauni sur l'illustration — `illustration.paper`
- [x] Plis d'une carte dépliée — `style.folds`
- [x] Dorure (reflets métalliques) — `style.effects.foil`
- [x] Touche d'or : Fleuve, Grands axes, Repère, Filets — `data-gold`
- [x] Tracé : épaisseur des rues, mise en valeur des cours d'eau — `slider-stroke`, `slider-water`
- [x] Effets de tracé : eau hachurée, bâtiments en contour, trait crayon, lueur, lignes d'eau, bâtiments pointillés, parcs hachurés, riso (8 cases) — `style.effects.*`
- [x] Autour du repère : halo, quartier en relief, rayon — `halo`, `quarter`, `slider-focus`
- [x] Ornements : échelle, rose des vents, graduations — `style.ornaments.*`
- [x] Calques : parcs, bâtiments, voies ferrées — `style.layers.*`
- [x] Mise en page : marge (passe-partout) et contour de la forme, avec leur note (Carte + illustration) — `slider-margin`, `ring`, `mix-form-hint`
- [x] Mention complète des sources sur l'affiche — `style.attribution`
- [x] Compteur de réglages modifiés (pastille) sur « Plus de réglages » — `chg-*`
- [x] Titre et sous-titre : mises en page prêtes (en tête du groupe) — `text-presets`
- [x] Titre et sous-titre : zone (Sur l'illustration / Sur la carte / Toute l'affiche), « Dans le gabarit », position (grille), présentation — `t-zone-seg`, `tLayBtn`, `t-pos-seg`, `t-deco-seg`, `t-deco-note`
- [x] Lignes du bas : zone, Auto, position (grille), mise en forme, présentation — `f-zone-seg`, `fAutoBtn`, `f-pos-seg`, `f-template-seg`, `f-deco-seg`
- [x] Polices : catégories, police du titre, police du texte — `font-cats`, `font-title-seg`, `font-seg`
- [x] Lettres : couleur (pastilles, en bas du groupe Lignes du bas) — `sw-text`
- [x] Ombre : couleur, contour : couleur, décalage — `sw-shadow`, `sw-outline`, `slider-shadow-off`
- [x] Plaques : fond, opacité, style du trait, épaisseur, éloignement, couleur — `sw-plate-fill`, `slider-plate-alpha`, `plate-line-seg`, `slider-plate-w`, `slider-plate-gap`, `sw-plate`
- [x] Fond, transparence et trait des plaques… (raccourci) — `btn-plate-opts`
- [x] Retouches de l'illustration : luminosité, contraste, saturation — `slider-illustration-bright`, `slider-illustration-contrast`, `slider-illustration-satur`
- [x] Filtre de l'illustration : vintage (Aucun, Léger, Marqué), grain, aplats, agrandir ×2 — `illustration-vintage-seg`, `illustration.grain`, `illustration.flat`, `illustration.upscale`
- [x] Composition carte + illustration : Médaillon, Vignette, Haut / bas, Côte à côte, Fondu — `compo-seg`
- [x] Composition : partage de l'affiche, forme et position de la carte — `mix-split-seg`, `mix-shape-seg`, `mix-pos-seg`
- [x] Composition : « Transmis au prompt » — `compo-prompt`

## 6. Étape 4 · L'objet — « Que voulez-vous en faire ? »

### Essentiel (E)

- [x] Format : A4, A3, 50 × 70 cm, 10 × 15 cm et indication de taille — `format-seg`, `format-hint`
- [x] Orientation : Portrait / Paysage — `orient-seg`
- [x] Aperçu : Voir l'affiche au mur, Lumière sur l'affiche — `btn-mockup`, `btn-light`
- [x] Vidéo en boucle — `fold-video`
- [x] Relecture : ce qui a changé (liste, Voir, Réinitialiser une partie) — `changes-list`, `changes-empty`
- [x] Tout réinitialiser — `btn-reset`
- [x] Fichier exporté : PNG / PDF — `file-seg`
- [x] Exporter l'affiche HD (dimensions, DPI) — `btn-export`, `export-dims`, `export-dpi`
- [x] Résultat de l'export : aperçu, informations, Télécharger, Partager, Masquer — `result`, `result-img`, `result-info`, `result-dl`, `result-share`, `result-close`
- [x] Mes affiches : nom, Enregistrer, liste (ouvrir, renommer, copier, supprimer), liste vide, confirmation avant de remplacer une autre affiche, avertissement à l'approche de la limite — `save-form`, `save-name`, `saves-list`, `saves-empty`, `replace-ask`, `saves-limit`

### Plus de réglages (P)

- [x] Zone de sécurité : case et avertissement — `safe-tog`, `safe-warn`
- [x] Partager par lien : Copier le lien, mention « Ce lien contient le lieu et les textes » et champ du lien — `btn-share`, `share-note`, `share-box`, `share-out`
- [x] Fichier de configuration : Télécharger l'affiche en cours, Ouvrir un fichier — `btn-cfg-export`, `cfg-in`
- [x] Sauvegarder toutes mes affiches dans un fichier — `btn-saves-backup`
- [x] Inclure les illustrations dans les fichiers — `cfg-img`
- [x] Séries : créer, ajouter un lieu, ordonner, exporter, enregistrer, quitter — `fold-series`

## 7. « Préférences » et « À propos et dépannage » (H, menus hors des étapes)

**Préférences** (`prefs`, #182) : moteur cartographique — `engine-seg`, `engine-hint` ; import d'un fichier de données — `file-block`, `file-in` ; accord préalable (état, retrait) — `consent-info` ; apparence de l'interface (Sombre, Clair, Papier, Minuit ; radiogroupe, choix gardé par appareil en `cms:uiTheme`, #184) — `ui-theme-seg`, `ui-theme-sombre`, `ui-theme-clair`, `ui-theme-papier`, `ui-theme-minuit` ; taille du texte de l'interface — `btn-ui-smaller`, `btn-ui-larger`, `ui-scale-text` ; Fermer — `prefs-close`. Ouverte par `btn-prefs` (bas du panneau) ou par `lnk-prefs` depuis « À propos ».

**À propos et dépannage** :

- [x] En tête : version (numéro et empreinte) — `app-version` ; appareil — `about-device` ; écran — `about-screen` ; « Mettre à jour » quand une version est disponible — `about-update`
- [x] Deux groupes repliés par défaut (état gardé par appareil en `cms:fold:<id>`) : Connexion et diagnostic — `fold-about-diag` ; Mesures de performance — `fold-about-perf`
- [x] Diagnostiquer la connexion et résultat — `btn-diag`, `diag`
- [x] Mesures de performance : affichage, Copier les mesures — `perf-out`, `btn-perf-copy`
- [x] Lancer les essais (confirmation avec durée annoncée, progression, Annuler), rapport Markdown et copie, historique local des 5 derniers rapports (comparer, copier, effacer) — `btn-perf-run`, `perf-confirm`, `btn-perf-go`, `btn-perf-nogo`, `perf-running`, `btn-perf-cancel`, `perf-report`, `btn-perf-report-copy`, `perf-history`, `btn-perf-clear`
- [x] À faire à la main : cartes repliées (ouverture, geste ; les autres sous « Recouper un essai automatique à la main » — `perf-recoup`), une carte par test avec raccourci « Aller à… » et dernier état ✓/✗ — `perf-guide`, `perf-card-<test>`
- [x] Liste de contrôle d'un relevé complet (repliée) : cases gardée par appareil (`cms:perf:parcours`), Tout décocher — `perf-course`, `perf-course-reset`
- [x] Pourquoi tout n'est pas automatisé — `perf-limits`
- [x] Crédits (OpenStreetMap ODbL, OpenFreeMap, OpenMapTiles, MapLibre GL, Nominatim, polices OFL) — `credit`

## 8. Registre des réglages

Chaque réglage et chaque commande du panneau a une entrée dans le registre `src/content/settings.ts`. La palette de commandes, les badges d'incompatibilité, l'inspecteur et l'ouverture d'office de « Plus de réglages » en sont déduits. Le tableau ci-dessous est **produit** depuis le registre par `npm run registre` : ne pas le modifier à la main. `tests/node/registre.test.ts` échoue s'il n'est pas à jour, et le parcours 24 (`tests/e2e/24-registre-des-reglages.spec.ts`) échoue si une entrée n'a pas d'élément dans le panneau ou si un champ `data-k` du panneau n'a pas d'entrée.

Types : **case** (bascule), **option** (une valeur d'un choix), **curseur**, **champ** (texte), **commande**, **accès** (mène au contrôle du panneau). Contexte : `kind:` type d'affiche où le réglage a un objet, `layout:` gabarit.

<!-- registre:début (npm run registre) -->

264 entrées, dont 103 options produites depuis les catalogues (ambiances, thèmes, gabarits, polices, papiers, repères).

#### L’histoire (33)

| Réglage | Chemin | Type | Champ ou élément | Contexte | Identifiant |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Titre | L’histoire › Vos textes | champ | `texts.title` |  | `story.text.title` |
| Afficher le titre | L’histoire › Vos textes | case | `style.typography.show.title` |  | `story.show.title` |
| Sous-titre | L’histoire › Vos textes | champ | `texts.subtitle` |  | `story.text.subtitle` |
| Afficher le sous-titre | L’histoire › Vos textes | case | `style.typography.show.subtitle` |  | `story.show.subtitle` |
| Dédicace | L’histoire › Vos textes | champ | `texts.dedication` |  | `story.text.dedication` |
| Afficher la dédicace | L’histoire › Vos textes | case | `style.typography.show.dedication` |  | `story.show.dedication` |
| Noms | L’histoire › Vos textes | champ | `texts.names` |  | `story.text.names` |
| Afficher les noms | L’histoire › Vos textes | case | `style.typography.show.names` |  | `story.show.names` |
| Date | L’histoire › Vos textes | champ | `texts.date` |  | `story.text.date` |
| Afficher la date | L’histoire › Vos textes | case | `style.typography.show.date` |  | `story.show.date` |
| Choisir la date dans le calendrier | L’histoire › Vos textes | accès | `#date-in` |  | `story.date-picker` |
| Mes textes seuls : histoire vide avec seulement mes textes | L’histoire › Histoires | commande | `#story-own` |  | `story.own` |
| Enregistrer mes textes pour une autre affiche (jeux de textes, fichier .txt) | L’histoire › Vos textes | commande | `#textset-save` |  | `story.textsets` |
| Créer en cinq gestes | L’histoire › Type d’affiche | commande | `#btn-express-story` |  | `story.express` |
| Taille de tous les textes | L’histoire › Plus de réglages › Tailles des textes | curseur | `style.typography.textScaleAll` |  | `story.size.all` |
| Taille du titre | L’histoire › Plus de réglages › Tailles des textes | curseur | `style.typography.textScale.title` |  | `story.size.title` |
| Taille du sous-titre | L’histoire › Plus de réglages › Tailles des textes | curseur | `style.typography.textScale.subtitle` |  | `story.size.subtitle` |
| Taille de la dédicace | L’histoire › Plus de réglages › Tailles des textes | curseur | `style.typography.textScale.dedication` |  | `story.size.dedication` |
| Taille des noms | L’histoire › Plus de réglages › Tailles des textes | curseur | `style.typography.textScale.names` |  | `story.size.names` |
| Taille de la date | L’histoire › Plus de réglages › Tailles des textes | curseur | `style.typography.textScale.date` |  | `story.size.date` |
| Taille des coordonnées | L’histoire › Plus de réglages › Tailles des textes | curseur | `style.typography.textScale.coords` |  | `story.size.coords` |
| Tailles par défaut des textes | L’histoire › Plus de réglages › Tailles des textes | commande | `#btn-ts-reset` |  | `story.size.reset` |
| Ordre des lignes du gabarit | L’histoire › Plus de réglages › Ordre des lignes | commande | `#btn-order-reset` |  | `story.order.reset` |
| Coupure de la dédicace | L’histoire › Plus de réglages › Ordre des lignes | accès | `style.typography.dedWrap` |  | `story.dedwrap` |
| Afficher les coordonnées | L’histoire › Plus de réglages › Coordonnées | case | `style.typography.show.coords` |  | `story.show.coords` |
| Coordonnées affichées | L’histoire › Plus de réglages › Coordonnées | champ | `texts.coordsManual` |  | `story.coords.manual` |
| Son et souvenir (code QR) | L’histoire › Son et souvenir | champ | `qr.content` |  | `story.sound` |
| Légende du code QR | L’histoire › Son et souvenir | champ | `qr.caption` |  | `story.sound.caption` |
| Taille du code QR | L’histoire › Son et souvenir | curseur | `qr.size` |  | `story.sound.size` |
| Onde sonore (extrait d’un MP3) | L’histoire › Son et souvenir | accès | `#sound summary` |  | `story.wave` |
| Format des coordonnées | L’histoire › Plus de réglages › Coordonnées | accès | `style.typography.coordFormat` |  | `story.coords.format` |
| Légende du lieu 1 | L’histoire › Légendes des deux lieux | champ | `texts.label1` | layout:diptych | `story.label1` |
| Légende du lieu 2 | L’histoire › Légendes des deux lieux | champ | `texts.label2` | layout:diptych | `story.label2` |

#### Le lieu (40)

| Réglage | Chemin | Type | Champ ou élément | Contexte | Identifiant |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Chercher une adresse ou une ville | Le lieu › Villes et cadrage | accès | `#q` |  | `place.search` |
| Ma position actuelle | Le lieu › Villes et cadrage | commande | `#btn-geo` |  | `place.geo` |
| Cadrage de la carte (zoom) | Le lieu › Villes et cadrage | curseur | `#zoom` | kind:map\|map-illustration | `place.zoom` |
| Placer le repère sur la carte | Le lieu › Lieu de rencontre | commande | `#btn-place2` | kind:map\|map-illustration | `place.marker.place` |
| Repère au centre | Le lieu › Lieu de rencontre | commande | `#btn-marker-center` | kind:map\|map-illustration | `place.marker.center` |
| Coordonnées du lieu de rencontre | Le lieu › Lieu de rencontre | accès | `#marker-in` | kind:map\|map-illustration | `place.marker.coords` |
| Style du repère | Le lieu › Style du repère | accès | `#marks .card.on, #marks .card` | kind:map\|map-illustration | `place.marker.style` |
| Taille du repère | Le lieu › Style du repère | curseur | `style.markerSize` | kind:map\|map-illustration | `place.marker.size` |
| Opacité du repère | Le lieu › Style du repère | curseur | `style.markerOpacity` | kind:map\|map-illustration | `place.marker.opacity` |
| Remplissage du repère | Le lieu › Style du repère | accès | `#fill-seg` | kind:map\|map-illustration | `place.marker.fill` |
| Couleur du repère | Le lieu › Style du repère | accès | `#m-color` | kind:map\|map-illustration | `place.marker.color` |
| Ondes de distance autour du repère | Le lieu › Style du repère | case | `style.rings.on` | kind:map\|map-illustration | `place.rings` |
| Loupe : médaillon agrandi autour du lieu | Le lieu › Style du repère | case | `style.loupe.on` | kind:map\|map-illustration | `place.loupe` |
| Ajouter un lieu | Le lieu › Plusieurs lieux | commande | `#btn-add-place` | kind:map\|map-illustration | `place.places.add` |
| Cadrer tous les lieux | Le lieu › Plusieurs lieux | commande | `#btn-fit-places` | kind:map\|map-illustration | `place.places.fit` |
| Importer un tracé GPX | Le lieu › Itinéraire | accès | `#gpx-in` | kind:map\|map-illustration | `place.route.gpx` |
| Coller un GPX | Le lieu › Itinéraire | commande | `#btn-gpx-paste` | kind:map\|map-illustration | `place.route.paste` |
| Afficher l’itinéraire | Le lieu › Itinéraire | case | `#route-show` | kind:map\|map-illustration | `place.route.show` |
| Itinéraire en pointillés | Le lieu › Itinéraire | case | `#route-dash` | kind:map\|map-illustration | `place.route.dash` |
| Épaisseur de l’itinéraire | Le lieu › Itinéraire | curseur | `#route-w` | kind:map\|map-illustration | `place.route.width` |
| Cadrer sur l’itinéraire | Le lieu › Itinéraire | commande | `#btn-fit-route` | kind:map\|map-illustration | `place.route.fit` |
| Retirer l’itinéraire | Le lieu › Itinéraire | commande | `#btn-del-route` | kind:map\|map-illustration | `place.route.remove` |
| Copier le prompt d’itinéraire | Le lieu › Itinéraire | commande | `#btn-copy-route` | kind:map\|map-illustration | `place.route.prompt` |
| Date et heure du ciel | Le lieu › Ciel du jour J | accès | `#sky-when` |  | `place.sky.when` |
| Fuseau horaire du ciel | Le lieu › Ciel du jour J | accès | `#sky-tz` |  | `place.sky.tz` |
| Constellations | Le lieu › Ciel du jour J | case | `style.sky.lines` |  | `place.sky.lines` |
| Grille de repérage du ciel | Le lieu › Ciel du jour J | case | `style.sky.grid` |  | `place.sky.grid` |
| Lune et sa phase | Le lieu › Ciel du jour J | case | `style.sky.moon` |  | `place.sky.moon` |
| Planètes visibles | Le lieu › Ciel du jour J | case | `style.sky.planets` |  | `place.sky.planets` |
| Voie lactée | Le lieu › Ciel du jour J | case | `style.sky.milky` |  | `place.sky.milky` |
| Repère Cœur géo. | Le lieu › Style du repère | option | `#marks [data-v="heart-geo"]` | kind:map\|map-illustration | `place.marker.style.heart-geo` |
| Repère Point | Le lieu › Style du repère | option | `#marks [data-v="dot"]` | kind:map\|map-illustration | `place.marker.style.dot` |
| Repère Cœur | Le lieu › Style du repère | option | `#marks [data-v="heart"]` | kind:map\|map-illustration | `place.marker.style.heart` |
| Repère Anneau | Le lieu › Style du repère | option | `#marks [data-v="ring"]` | kind:map\|map-illustration | `place.marker.style.ring` |
| Repère Épingle | Le lieu › Style du repère | option | `#marks [data-v="pin"]` | kind:map\|map-illustration | `place.marker.style.pin` |
| Repère Étoile | Le lieu › Style du repère | option | `#marks [data-v="star"]` | kind:map\|map-illustration | `place.marker.style.star` |
| Repère Maison | Le lieu › Style du repère | option | `#marks [data-v="house"]` | kind:map\|map-illustration | `place.marker.style.house` |
| Repère Alliances | Le lieu › Style du repère | option | `#marks [data-v="rings"]` | kind:map\|map-illustration | `place.marker.style.rings` |
| Repère Ancre | Le lieu › Style du repère | option | `#marks [data-v="anchor"]` | kind:map\|map-illustration | `place.marker.style.anchor` |
| Repère Petits pieds | Le lieu › Style du repère | option | `#marks [data-v="feet"]` | kind:map\|map-illustration | `place.marker.style.feet` |

#### L’allure (170)

| Réglage | Chemin | Type | Champ ou élément | Contexte | Identifiant |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Papier jauni sur l’illustration | L’allure › Éléments de l’illustration › Illustration | case | `illustration.paper` | kind:illustration\|map-illustration | `look.paper.illus` |
| Plis d’une carte dépliée | L’allure › Plus de réglages › Papier | case | `style.folds` |  | `look.paper.folds` |
| Dorure | L’allure › Plus de réglages › Papier | case | `style.effects.foil` |  | `look.effects.foil` |
| Marge (passe-partout) | L’allure › Éléments de la carte › Mise en page | curseur | `style.margin` | kind:map\|map-illustration | `look.form.margin` |
| Contour de la forme | L’allure › Éléments de la carte › Mise en page | case | `style.ring` | kind:map\|map-illustration | `look.form.ring` |
| Épaisseur des rues | L’allure › Éléments de la carte › Tracé | curseur | `style.stroke` | kind:map\|map-illustration | `look.trace.stroke` |
| Mise en valeur des cours d’eau | L’allure › Éléments de la carte › Tracé | curseur | `style.waterScale` | kind:map\|map-illustration | `look.trace.water` |
| Orientation de la carte | L’allure › Éléments de la carte › Orientation | curseur | `places.bearing` | kind:map\|map-illustration | `look.orient.bearing` |
| Nord en haut | L’allure › Éléments de la carte › Orientation | commande | `#btn-north-up` | kind:map\|map-illustration | `look.orient.north` |
| Perspective de la carte | L’allure › Éléments de la carte › Orientation | curseur | `places.pitch` | kind:map\|map-illustration | `look.orient.pitch` |
| Épaisseur des grands axes | L’allure › Éléments de la carte › Tracé | curseur | `style.trace.major` | kind:map\|map-illustration | `look.trace.major` |
| Épaisseur des rues de quartier | L’allure › Éléments de la carte › Tracé | curseur | `style.trace.minor` | kind:map\|map-illustration | `look.trace.minor` |
| Épaisseur des chemins | L’allure › Éléments de la carte › Tracé | curseur | `style.trace.path` | kind:map\|map-illustration | `look.trace.path` |
| Ligne de côte | L’allure › Éléments de la carte › Tracé | curseur | `style.coast.width` | kind:map\|map-illustration | `look.trace.coast` |
| Noms des quartiers sur la carte | L’allure › Éléments de la carte › Tracé | case | `style.mapLabels.quarters` | kind:map\|map-illustration | `look.labels.places` |
| Noms de l’eau sur la carte | L’allure › Éléments de la carte › Tracé | case | `style.mapLabels.water` | kind:map\|map-illustration | `look.labels.water` |
| L’eau déborde sur le passe-partout | L’allure › Éléments de la carte › Tracé | case | `style.overflow.water` | kind:map\|map-illustration | `look.overflow.water` |
| Le repère dépasse de la carte | L’allure › Éléments de la carte › Tracé | case | `style.overflow.marker` | kind:map\|map-illustration | `look.overflow.marker` |
| Noms des rues sur la carte | L’allure › Éléments de la carte › Tracé | case | `style.mapLabels.streets` | kind:map\|map-illustration | `look.labels.streets` |
| Ponts soulignés | L’allure › Éléments de la carte › Tracé | case | `style.trace.bridges` | kind:map\|map-illustration | `look.trace.bridges` |
| Eau hachurée | L’allure › Plus de réglages › Effets | case | `style.effects.hatch` | kind:map\|map-illustration | `look.effects.hatch` |
| Bâtiments en contour | L’allure › Plus de réglages › Effets | case | `style.effects.outline` | kind:map\|map-illustration | `look.effects.outline` |
| Trait crayon | L’allure › Plus de réglages › Effets | case | `style.effects.pencil` | kind:map\|map-illustration | `look.effects.pencil` |
| Lueur | L’allure › Plus de réglages › Effets | case | `style.effects.glow` | kind:map\|map-illustration | `look.effects.glow` |
| Ville la nuit (rues allumées selon leur classe) | L’allure › Plus de réglages › Effets | case | `style.effects.night` | kind:map\|map-illustration | `look.effects.night` |
| Lignes d’eau gravées | L’allure › Plus de réglages › Effets | case | `style.effects.waterlines` | kind:map\|map-illustration | `look.effects.waterlines` |
| Bâtiments pointillés | L’allure › Plus de réglages › Effets | case | `style.effects.dots` | kind:map\|map-illustration | `look.effects.dots` |
| Parcs hachurés | L’allure › Plus de réglages › Effets | case | `style.effects.parkHatch` | kind:map\|map-illustration | `look.effects.parkHatch` |
| Surimpression riso | L’allure › Plus de réglages › Effets | case | `style.effects.riso` | kind:map\|map-illustration | `look.effects.riso` |
| Eau en contour | L’allure › Plus de réglages › Effets | case | `style.effects.waterOutline` | kind:map\|map-illustration | `look.effects.waterOutline` |
| Parcs en contour | L’allure › Plus de réglages › Effets | case | `style.effects.parkOutline` | kind:map\|map-illustration | `look.effects.parkOutline` |
| Halo du souvenir | L’allure › Plus de réglages › Autour du repère | case | `style.effects.halo` | kind:map\|map-illustration | `look.focus.halo` |
| Quartier en relief | L’allure › Plus de réglages › Autour du repère | case | `style.effects.quarter` | kind:map\|map-illustration | `look.focus.quarter` |
| Couleur en dégradé, du lieu vers le gris neutre | L’allure › Plus de réglages › Autour du repère | case | `style.effects.gradient` | kind:map\|map-illustration | `look.focus.gradient` |
| Dessiner une zone teintée | L’allure › Calques | commande | `#btn-zone-draw` | kind:map\|map-illustration | `look.layers.zoneDraw` |
| Choisir un quartier à teinter | L’allure › Calques | accès | `#btn-zone-open` | kind:map\|map-illustration | `look.layers.zoneFind` |
| Ajouter une flèche sur la carte | L’allure › Calques | commande | `#btn-note-arrow` | kind:map\|map-illustration | `look.layers.noteArrow` |
| Écrire un mot sur la carte | L’allure › Calques | accès | `#btn-note-open` | kind:map\|map-illustration | `look.layers.noteWord` |
| Échelle graphique | L’allure › Plus de réglages › Ornements | case | `style.ornaments.scale` | kind:map\|map-illustration | `look.ornaments.scale` |
| Rose des vents | L’allure › Plus de réglages › Ornements | case | `style.ornaments.compass` | kind:map\|map-illustration | `look.ornaments.compass` |
| Graduations (latitude et longitude) | L’allure › Plus de réglages › Ornements | case | `style.ornaments.grid` | kind:map\|map-illustration | `look.ornaments.grid` |
| Bordure graduée (minutes de latitude et longitude) | L’allure › Plus de réglages › Ornements | case | `style.ornaments.neatline` | kind:map\|map-illustration | `look.ornaments.neatline` |
| Cartouche ancien (titre et coordonnées) | L’allure › Plus de réglages › Ornements | case | `style.ornaments.cartouche` | kind:map\|map-illustration | `look.ornaments.cartouche` |
| Légende des calques affichés | L’allure › Plus de réglages › Ornements | case | `style.ornaments.legend` | kind:map\|map-illustration | `look.ornaments.legend` |
| Ombres portées des bâtiments | L’allure › Plus de réglages › Effets | case | `style.effects.shadows` | kind:map\|map-illustration | `look.effects.shadows` |
| Aquarelle | L’allure › Plus de réglages › Effets | case | `style.effects.watercolor` | kind:map\|map-illustration | `look.effects.watercolor` |
| Trame en demi-teinte | L’allure › Plus de réglages › Effets | case | `style.effects.halftone` | kind:map\|map-illustration | `look.effects.halftone` |
| Calque Parcs et espaces verts | L’allure › Calques | case | `style.layers.parks` | kind:map\|map-illustration | `look.layers.parks` |
| Calque Bâtiments | L’allure › Calques | case | `style.layers.buildings` | kind:map\|map-illustration | `look.layers.buildings` |
| Intensité de l’eau | L’allure › Calques | curseur | `style.layerTone.water` | kind:map\|map-illustration | `look.layers.tone.water` |
| Intensité des parcs | L’allure › Calques | curseur | `style.layerTone.parks` | kind:map\|map-illustration | `look.layers.tone.parks` |
| Ordre des calques | L’allure › Calques | accès | `#layer-order` | kind:map\|map-illustration | `look.layers.order` |
| Intensité des bâtiments | L’allure › Calques | curseur | `style.layerTone.buildings` | kind:map\|map-illustration | `look.layers.tone.buildings` |
| Intensité des voies ferrées | L’allure › Calques | curseur | `style.layerTone.rail` | kind:map\|map-illustration | `look.layers.tone.rail` |
| Calque Voies ferrées | L’allure › Calques | case | `style.layers.rail` | kind:map\|map-illustration | `look.layers.rail` |
| Calque Métro et tramway | L’allure › Calques | case | `style.layers.transit` | kind:map\|map-illustration | `look.layers.transit` |
| Calque Nature | L’allure › Calques | case | `style.layers.nature` | kind:map\|map-illustration | `look.layers.nature` |
| Calque Ferries | L’allure › Calques | case | `style.layers.ferry` | kind:map\|map-illustration | `look.layers.ferry` |
| Personnaliser les couleurs | L’allure › Plus de réglages › Couleurs | accès | `#colors-box` | kind:map\|map-illustration | `look.colors` |
| Mention complète des sources | L’allure › Éléments de la carte › Mention des sources | case | `style.attribution` | kind:map\|map-illustration | `look.sources` |
| Illustration (image, prompt, cadrage) | L’allure › Éléments de l’illustration › Illustration | accès | `#illustration-section button, #illustration-section input` | kind:illustration\|map-illustration | `look.illustration` |
| Zoom de l’illustration | L’allure › Éléments de l’illustration › Illustration | curseur | `illustration.zoom` | kind:illustration\|map-illustration | `look.illus.zoom` |
| Luminosité de l’illustration | L’allure › Éléments de l’illustration › Illustration | curseur | `illustration.bright` | kind:illustration\|map-illustration | `look.illus.bright` |
| Contraste de l’illustration | L’allure › Éléments de l’illustration › Illustration | curseur | `illustration.contrast` | kind:illustration\|map-illustration | `look.illus.contrast` |
| Saturation de l’illustration | L’allure › Éléments de l’illustration › Illustration | curseur | `illustration.satur` | kind:illustration\|map-illustration | `look.illus.satur` |
| Grain de l’illustration | L’allure › Éléments de l’illustration › Illustration | curseur | `illustration.grain` | kind:illustration\|map-illustration | `look.illus.grain` |
| Aplats (couleurs réduites) | L’allure › Éléments de l’illustration › Illustration | case | `illustration.flat` | kind:illustration\|map-illustration | `look.illus.flat` |
| Agrandir l’illustration ×2 | L’allure › Éléments de l’illustration › Illustration | case | `illustration.upscale` | kind:illustration\|map-illustration | `look.illus.upscale` |
| Police du titre | L’allure › Plus de réglages › Textes | accès | `#font-title-seg` |  | `look.font.title` |
| Bordure de la carte : simple, double, pointillée, tirets, points… | L’allure › Éléments de la carte › Mise en page | accès | `#card-line` | kind:map\|map-illustration | `look.cardframe.line` |
| Épaisseur de la bordure de la carte | L’allure › Éléments de la carte › Mise en page | curseur | `style.cardFrame.width` | kind:map\|map-illustration | `look.cardframe.width` |
| Éloignement de la bordure de la carte | L’allure › Éléments de la carte › Mise en page | curseur | `style.cardFrame.gap` | kind:map\|map-illustration | `look.cardframe.gap` |
| Ombre portée de la carte | L’allure › Éléments de la carte › Mise en page | case | `style.cardFrame.shadow` | kind:map\|map-illustration | `look.cardframe.shadow` |
| Fondu des bords de la carte vers le papier | L’allure › Éléments de la carte › Mise en page | curseur | `style.cardFrame.fade` | kind:map\|map-illustration | `look.cardframe.fade` |
| Réglage détaillé de chaque texte (graisse, couleur, ombre, contour) | L’allure › Plus de réglages › Textes | accès | `#ts-keys` |  | `look.typo.lines` |
| Police du texte | L’allure › Plus de réglages › Textes | accès | `#font-seg` |  | `look.font.text` |
| Plaques des textes | L’allure › Titre et sous-titre | accès | `#t-deco-seg .chip.on, #t-deco-seg .chip` |  | `look.plates.deco` |
| Décalage de l’ombre du texte | L’allure › Plus de réglages › Plaques | curseur | `style.typography.illusText.off` | kind:illustration\|map-illustration | `look.plates.off` |
| Transparence des plaques | L’allure › Plus de réglages › Plaques | curseur | `style.typography.illusText.plate.alpha` | kind:illustration\|map-illustration | `look.plates.alpha` |
| Espace autour des plaques | L’allure › Plus de réglages › Plaques | curseur | `style.typography.illusText.plate.gap` | kind:illustration\|map-illustration | `look.plates.gap` |
| Trait des plaques | L’allure › Plus de réglages › Plaques | curseur | `style.typography.illusText.plate.w` | kind:illustration\|map-illustration | `look.plates.w` |
| Ambiance Mariage doré | L’allure › Ambiances | option | `#ambiances [data-v="mariage"]` |  | `look.ambiance.mariage` |
| Ambiance Naissance sauge | L’allure › Ambiances | option | `#ambiances [data-v="naissance"]` |  | `look.ambiance.naissance` |
| Ambiance Carnet de voyage | L’allure › Ambiances | option | `#ambiances [data-v="voyage"]` |  | `look.ambiance.voyage` |
| Ambiance Plan d'architecte | L’allure › Ambiances | option | `#ambiances [data-v="plan"]` |  | `look.ambiance.plan` |
| Ambiance Nuit en ville | L’allure › Ambiances | option | `#ambiances [data-v="nuit"]` |  | `look.ambiance.nuit` |
| Ambiance Bord de mer | L’allure › Ambiances | option | `#ambiances [data-v="mer"]` |  | `look.ambiance.mer` |
| Ambiance Encre de Chine | L’allure › Ambiances | option | `#ambiances [data-v="encre"]` |  | `look.ambiance.encre` |
| Ambiance Carte ancienne | L’allure › Ambiances | option | `#ambiances [data-v="ancienne"]` |  | `look.ambiance.ancienne` |
| Ambiance Soirée de gala | L’allure › Ambiances | option | `#ambiances [data-v="gala"]` |  | `look.ambiance.gala` |
| Ambiance Risographie | L’allure › Ambiances | option | `#ambiances [data-v="riso"]` |  | `look.ambiance.riso` |
| Ambiance Lettres de ville | L’allure › Ambiances | option | `#ambiances [data-v="lettres"]` |  | `look.ambiance.lettres` |
| Ambiance Notre quartier | L’allure › Ambiances | option | `#ambiances [data-v="quartier"]` |  | `look.ambiance.quartier` |
| Ambiance Souvenir | L’allure › Ambiances | option | `#ambiances [data-v="souvenir"]` |  | `look.ambiance.souvenir` |
| Thème Souvenir | L’allure › Réglages de l’allure › Thème | option | `#themes [data-v="souvenir"]` |  | `look.theme.souvenir` |
| Thème Galerie Or & Noir | L’allure › Réglages de l’allure › Thème | option | `#themes [data-v="gallery"]` |  | `look.theme.gallery` |
| Thème Prestige Onyx & Or | L’allure › Réglages de l’allure › Thème | option | `#themes [data-v="onyx"]` |  | `look.theme.onyx` |
| Thème Blanc minimaliste | L’allure › Réglages de l’allure › Thème | option | `#themes [data-v="white"]` |  | `look.theme.white` |
| Thème Crème & Encre | L’allure › Réglages de l’allure › Thème | option | `#themes [data-v="cream"]` |  | `look.theme.cream` |
| Thème Nuit boréale | L’allure › Réglages de l’allure › Thème | option | `#themes [data-v="night"]` |  | `look.theme.night` |
| Thème Sépia vintage | L’allure › Réglages de l’allure › Thème | option | `#themes [data-v="sepia"]` |  | `look.theme.sepia` |
| Thème Sauge | L’allure › Réglages de l’allure › Thème | option | `#themes [data-v="sage"]` |  | `look.theme.sage` |
| Thème Terracotta | L’allure › Réglages de l’allure › Thème | option | `#themes [data-v="terracotta"]` |  | `look.theme.terracotta` |
| Thème Rose poudré | L’allure › Réglages de l’allure › Thème | option | `#themes [data-v="blush"]` |  | `look.theme.blush` |
| Thème Automne | L’allure › Réglages de l’allure › Thème | option | `#themes [data-v="autumn"]` |  | `look.theme.autumn` |
| Thème Marine | L’allure › Réglages de l’allure › Thème | option | `#themes [data-v="navy"]` |  | `look.theme.navy` |
| Thème Encre de Chine | L’allure › Réglages de l’allure › Thème | option | `#themes [data-v="ink"]` |  | `look.theme.ink` |
| Thème Plan d'architecte | L’allure › Réglages de l’allure › Thème | option | `#themes [data-v="blueprint"]` |  | `look.theme.blueprint` |
| Thème Risographie | L’allure › Réglages de l’allure › Thème | option | `#themes [data-v="riso"]` |  | `look.theme.riso` |
| Thème Néon | L’allure › Réglages de l’allure › Thème | option | `#themes [data-v="neon"]` |  | `look.theme.neon` |
| Gabarit Souvenir | L’allure › Réglages de l’allure › Gabarit | option | `#layouts [data-v="souvenir"]` | kind:map | `look.layout.souvenir` |
| Gabarit Cadre | L’allure › Réglages de l’allure › Gabarit | option | `#layouts [data-v="classic"]` | kind:map | `look.layout.classic` |
| Gabarit Fondu | L’allure › Réglages de l’allure › Gabarit | option | `#layouts [data-v="fade"]` | kind:map | `look.layout.fade` |
| Gabarit Médaillon | L’allure › Réglages de l’allure › Gabarit | option | `#layouts [data-v="medallion"]` | kind:map | `look.layout.medallion` |
| Gabarit Cœur | L’allure › Réglages de l’allure › Gabarit | option | `#layouts [data-v="heart"]` | kind:map | `look.layout.heart` |
| Gabarit Arche | L’allure › Réglages de l’allure › Gabarit | option | `#layouts [data-v="arch"]` | kind:map | `look.layout.arch` |
| Gabarit Voyage | L’allure › Réglages de l’allure › Gabarit | option | `#layouts [data-v="travel"]` | kind:map | `look.layout.travel` |
| Gabarit Polaroid | L’allure › Réglages de l’allure › Gabarit | option | `#layouts [data-v="polaroid"]` | kind:map | `look.layout.polaroid` |
| Gabarit Deux lieux | L’allure › Réglages de l’allure › Gabarit | option | `#layouts [data-v="diptych"]` | kind:map | `look.layout.diptych` |
| Gabarit Ciel | L’allure › Réglages de l’allure › Gabarit | option | `#layouts [data-v="sky"]` | kind:map | `look.layout.sky` |
| Gabarit Lettres | L’allure › Réglages de l’allure › Gabarit | option | `#layouts [data-v="typo"]` | kind:map | `look.layout.typo` |
| Gabarit Carte postale | L’allure › Réglages de l’allure › Gabarit | option | `#layouts [data-v="postcard"]` | kind:map | `look.layout.postcard` |
| Gabarit Frise | L’allure › Réglages de l’allure › Gabarit | option | `#layouts [data-v="frieze"]` | kind:map | `look.layout.frieze` |
| Polices Origine | L’allure › Réglages de l’allure › Polices | option | `#duos [data-v="origine"]` |  | `look.duo.origine` |
| Polices Mariage | L’allure › Réglages de l’allure › Polices | option | `#duos [data-v="mariage"]` |  | `look.duo.mariage` |
| Polices Voyage | L’allure › Réglages de l’allure › Polices | option | `#duos [data-v="voyage"]` |  | `look.duo.voyage` |
| Polices Classique | L’allure › Réglages de l’allure › Polices | option | `#duos [data-v="classique"]` |  | `look.duo.classique` |
| Polices Moderne | L’allure › Réglages de l’allure › Polices | option | `#duos [data-v="moderne"]` |  | `look.duo.moderne` |
| Polices Chaleureux | L’allure › Réglages de l’allure › Polices | option | `#duos [data-v="chaleureux"]` |  | `look.duo.chaleureux` |
| Polices Cartographe | L’allure › Réglages de l’allure › Polices | option | `#duos [data-v="cartographe"]` |  | `look.duo.cartographe` |
| Polices Élégant | L’allure › Réglages de l’allure › Polices | option | `#duos [data-v="elegant"]` |  | `look.duo.elegant` |
| Polices Livre | L’allure › Réglages de l’allure › Polices | option | `#duos [data-v="livre"]` |  | `look.duo.livre` |
| Polices Géométrique | L’allure › Réglages de l’allure › Polices | option | `#duos [data-v="geometrique"]` |  | `look.duo.geometrique` |
| Polices Rétro | L’allure › Réglages de l’allure › Polices | option | `#duos [data-v="retro"]` |  | `look.duo.retro` |
| Polices Néon | L’allure › Réglages de l’allure › Polices | option | `#duos [data-v="neon"]` |  | `look.duo.neon` |
| Polices Manuscrit | L’allure › Réglages de l’allure › Polices | option | `#duos [data-v="manuscrit"]` |  | `look.duo.manuscrit` |
| Polices Affiche | L’allure › Réglages de l’allure › Polices | option | `#duos [data-v="affiche"]` |  | `look.duo.affiche` |
| Polices Gravure | L’allure › Réglages de l’allure › Polices | option | `#duos [data-v="gravure"]` |  | `look.duo.gravure` |
| Polices Machine à écrire | L’allure › Réglages de l’allure › Polices | option | `#duos [data-v="machine"]` |  | `look.duo.machine` |
| Polices Bande dessinée | L’allure › Réglages de l’allure › Polices | option | `#duos [data-v="bd"]` |  | `look.duo.bd` |
| Papier Lisse | L’allure › Réglages de l’allure › Thème | option | `#textures [data-v="none"]` |  | `look.texture.none` |
| Papier Grain | L’allure › Réglages de l’allure › Thème | option | `#textures [data-v="grain"]` |  | `look.texture.grain` |
| Papier Aquarelle | L’allure › Réglages de l’allure › Thème | option | `#textures [data-v="watercolor"]` |  | `look.texture.watercolor` |
| Papier Kraft | L’allure › Réglages de l’allure › Thème | option | `#textures [data-v="kraft"]` |  | `look.texture.kraft` |
| Papier Toile | L’allure › Réglages de l’allure › Thème | option | `#textures [data-v="canvas"]` |  | `look.texture.canvas` |
| Papier Ancien | L’allure › Réglages de l’allure › Thème | option | `#textures [data-v="aged"]` |  | `look.texture.aged` |
| Densité du tracé Complète | L’allure › Éléments de la carte › Tracé | option | `#trace-density [data-v="full"]` | kind:map\|map-illustration | `look.trace.density.full` |
| Densité du tracé Sans chemins | L’allure › Éléments de la carte › Tracé | option | `#trace-density [data-v="streets"]` | kind:map\|map-illustration | `look.trace.density.streets` |
| Densité du tracé Allégée | L’allure › Éléments de la carte › Tracé | option | `#trace-density [data-v="main"]` | kind:map\|map-illustration | `look.trace.density.main` |
| Densité du tracé Essentielle | L’allure › Éléments de la carte › Tracé | option | `#trace-density [data-v="essential"]` | kind:map\|map-illustration | `look.trace.density.essential` |
| Eau : Aplat | L’allure › Calques | option | `#tr-water [data-v="solid"]` | kind:map\|map-illustration | `look.layers.treatment.water.solid` |
| Eau : Hachures | L’allure › Calques | option | `#tr-water [data-v="hatch"]` | kind:map\|map-illustration | `look.layers.treatment.water.hatch` |
| Eau : Contour | L’allure › Calques | option | `#tr-water [data-v="outline"]` | kind:map\|map-illustration | `look.layers.treatment.water.outline` |
| Parcs : Aplat | L’allure › Calques | option | `#tr-parks [data-v="solid"]` | kind:map\|map-illustration | `look.layers.treatment.parks.solid` |
| Parcs : Hachures | L’allure › Calques | option | `#tr-parks [data-v="hatch"]` | kind:map\|map-illustration | `look.layers.treatment.parks.hatch` |
| Parcs : Contour | L’allure › Calques | option | `#tr-parks [data-v="outline"]` | kind:map\|map-illustration | `look.layers.treatment.parks.outline` |
| Bâtiments : Aplat | L’allure › Calques | option | `#tr-buildings [data-v="solid"]` | kind:map\|map-illustration | `look.layers.treatment.buildings.solid` |
| Bâtiments : Pointillés | L’allure › Calques | option | `#tr-buildings [data-v="dots"]` | kind:map\|map-illustration | `look.layers.treatment.buildings.dots` |
| Bâtiments : Contour | L’allure › Calques | option | `#tr-buildings [data-v="outline"]` | kind:map\|map-illustration | `look.layers.treatment.buildings.outline` |
| Tunnels estompés | L’allure › Éléments de la carte › Tracé | option | `#trace-tunnels [data-v="faded"]` | kind:map\|map-illustration | `look.trace.tunnels.faded` |
| Tunnels pointillés | L’allure › Éléments de la carte › Tracé | option | `#trace-tunnels [data-v="dashed"]` | kind:map\|map-illustration | `look.trace.tunnels.dashed` |
| Tunnels masqués | L’allure › Éléments de la carte › Tracé | option | `#trace-tunnels [data-v="hidden"]` | kind:map\|map-illustration | `look.trace.tunnels.hidden` |
| Tirage Aucun | L’allure › Plus de réglages › Effets | option | `#print-tone [data-v="none"]` | kind:map\|map-illustration | `look.effects.print.none` |
| Tirage Cyanotype | L’allure › Plus de réglages › Effets | option | `#print-tone [data-v="cyanotype"]` | kind:map\|map-illustration | `look.effects.print.cyanotype` |
| Tirage Néon | L’allure › Plus de réglages › Effets | option | `#print-tone [data-v="neon"]` | kind:map\|map-illustration | `look.effects.print.neon` |
| Tirage Linogravure | L’allure › Plus de réglages › Effets | option | `#print-tone [data-v="lino"]` | kind:map\|map-illustration | `look.effects.print.lino` |
| Tirage Taille-douce | L’allure › Plus de réglages › Effets | option | `#print-tone [data-v="intaglio"]` | kind:map\|map-illustration | `look.effects.print.intaglio` |
| Bout du trait Arrondi | L’allure › Éléments de la carte › Tracé | option | `#trace-cap [data-v="round"]` | kind:map\|map-illustration | `look.trace.cap.round` |
| Bout du trait Carré | L’allure › Éléments de la carte › Tracé | option | `#trace-cap [data-v="square"]` | kind:map\|map-illustration | `look.trace.cap.square` |
| Bout du trait Net | L’allure › Éléments de la carte › Tracé | option | `#trace-cap [data-v="butt"]` | kind:map\|map-illustration | `look.trace.cap.butt` |

#### L’objet (17)

| Réglage | Chemin | Type | Champ ou élément | Contexte | Identifiant |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Exporter l’affiche | L’objet › Exporter | commande | `#btn-export` |  | `object.export` |
| Exporter en PDF | L’objet › Exporter | commande | commande `export:pdf` |  | `object.export.pdf` |
| Exporter en PNG | L’objet › Exporter | commande | commande `export:png` |  | `object.export.png` |
| Voir l’affiche au mur | L’objet › Exporter | commande | `#btn-mockup` |  | `object.mockup` |
| Lumière sur l’affiche | L’objet › Exporter | commande | `#btn-light` |  | `object.light` |
| Créer la vidéo en boucle | L’objet › Exporter | commande | `#btn-video` |  | `object.video` |
| Copier le lien de l’affiche | L’objet › Plus de réglages › Partager | commande | `#btn-share` |  | `object.share` |
| Copier le lien Présentoir | L’objet › Exporter | commande | `#btn-gift` |  | `object.gift` |
| Afficher la zone de sécurité | L’objet › Exporter | case | `#safe-tog` |  | `object.safe` |
| Exporter l’affiche ouverte (fichier d’affiche) | L’objet › Mes affiches | commande | `#btn-cfg-export` |  | `object.cfg` |
| Importer un fichier d’affiche | L’objet › Mes affiches | accès | `#cfg-in` |  | `object.open` |
| Tout exporter (fichier de toutes mes affiches) | L’objet › Mes affiches | commande | `#btn-saves-backup` |  | `object.backup` |
| Enregistrer dans Mes affiches | L’objet › Mes affiches | accès | `#open-state` |  | `object.saves` |
| Renfort pour l’impression : aucun | L’objet › Exporter | option | `#boost-seg [data-v="none"]` |  | `object.boost.none` |
| Renfort pour l’impression : léger | L’objet › Exporter | option | `#boost-seg [data-v="light"]` |  | `object.boost.light` |
| Renfort pour l’impression : marqué | L’objet › Exporter | option | `#boost-seg [data-v="medium"]` |  | `object.boost.medium` |
| Renfort pour l’impression : fort | L’objet › Exporter | option | `#boost-seg [data-v="strong"]` |  | `object.boost.strong` |

#### Barre d’actions et commandes (4)

| Réglage | Chemin | Type | Champ ou élément | Contexte | Identifiant |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Annuler | Barre d’actions | commande | `#btn-undo` |  | `bar.undo` |
| Rétablir | Barre d’actions | commande | `#btn-redo` |  | `bar.redo` |
| Aperçu de l’affiche seule | Barre d’actions | commande | `#btn-clean` |  | `bar.clean` |
| Modifier sur l’affiche | Barre d’actions | commande | `#btn-edit` |  | `bar.edit` |

<!-- registre:fin -->
