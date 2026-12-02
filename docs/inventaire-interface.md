# Inventaire de non-régression de l'interface (Horizon 2, lot 2, #126)

Liste de **chaque** commande de l'interface de la version 2.0.1 (`index.html`, `src/ui/`, `src/features/`), avec sa place dans le parcours en quatre étapes. Une case est cochée quand la commande existe dans la nouvelle interface (même libellé, même effet, accessible au pouce et au clavier). **Critère de fusion : 100 % cochées, ou retrait justifié et validé dans la PR.**

Légende : **E** = essentiel (visible) · **P** = « Plus de réglages » (replié, mémorisé par appareil en `cms:more:<étape>`) · **H** = hors étapes (menu « À propos et dépannage », barre d'actions, aperçu, fenêtres).
Étapes : 1 L'histoire · 2 Le lieu · 3 L'allure · 4 L'objet.

Les anciens identifiants (colonne « Ancien ») servent seulement à retrouver la commande dans `index.html` de la 2.0.1 ; la nouvelle interface n'en conserve aucun (ids et classes en kebab-case anglais, sélecteurs de test par rôle et par libellé).

## 1. Coquille, aperçu et barre d'actions (H)

- [x] Aperçu de l'affiche (canevas sous-jacent, carte, canevas de dessus) — `poster`, `cv-under`, `ml-map`, `vec-canvas`, `cv-over`
- [x] Carte focalisable au clavier : flèches (Maj : plus loin), + / − pour zoomer, Entrée pour placer le repère — `vec-canvas`
- [x] Verrou de lecture : toucher l'affiche ouvre la Modification (l’indice « Toucher pour modifier » a été retiré : le bouton Modifier suffit) — `shield`
- [x] Bascule « Modifier le lieu 2 » (gabarit Deux lieux) sur l'affiche — `place-switch`
- [x] Glisser les textes : zone du titre et zone des lignes du bas (souris, toucher, clavier : flèches, Maj, Origine, Échap) — `hit-title`, `hit-foot`
- [x] Glisser, pincer et recadrer l'illustration sur l'aperçu — `illustration-hit`, `illustration-frame`
- [x] Badge de comparaison « avant / après » sur l'aperçu — `cmp-badge`
- [x] Guide de la zone de sécurité sur l'aperçu — `safe-guide`
- [x] Mention des sources de la carte sous l'affiche — `map-credit`, `mc-omt`
- [x] Pastille d'état (Prêt, chargement, erreur) — `st-pill`
- [x] Zoom avant — `btn-zoom-in`
- [x] Zoom arrière — `btn-zoom-out`
- [x] Centrer sur le repère — `btn-to-marker`
- [x] Barre d'état : indication « Touchez la carte pour placer le repère » — `place-hint`
- [x] Barre d'état : cadrage (« Glissez · pincez pour zoomer ») et badge de zoom — `frame-bar`, `zoom-badge`
- [x] Vue « affiche seule » : entrée (bouton Aperçu), sortie (toucher, Échap, Revenir aux réglages), pincer / double toucher / molette / + − / 0 pour zoomer, flèches pour déplacer — `btn-clean`, `clean-exit`, `btn-zoom-exit`
- [x] Vue « affiche seule » : Ajuster à l'écran et badge « Mise au net… » — `btn-zoom-fit`, `zoom-sharp-badge`
- [x] Barre d'actions : Aperçu — `btn-clean`
- [x] Barre d'actions : Modifier / Lecture (bascule, `aria-pressed`) — `btn-edit`, `btn-edit-text`
- [x] Barre d'actions : Annuler (Ctrl+Z) — `btn-undo`
- [x] Barre d'actions : Rétablir (Ctrl+Maj+Z) — `btn-redo`
- [x] Barre d'actions : Comparer (maintenir pour comparer ; Espace / Entrée au clavier) — `btn-compare`
- [x] Barre d'actions : « Étape suivante » (devient « Exporter » à la dernière étape) — `btn-next`
- [x] Enregistrer l'affiche en cours : Ctrl+S (⌘+S) — raccourci (`saves.ts`)
- [x] « Que déplacer ? » (mobile, mode Cadrer) : Carte, Repère, Illustration, Textes ; radiogroupe au clavier (flèches, Début, Fin) — `intent-bar`, `intent-seg`
- [x] Panneau coulissant : poignée (peek / half / full ; flèches haut et bas) — `grab`
- [x] Marque « City Map Studio » en tête de panneau — `brand`
- [x] Barre des étapes (onglets ARIA, flèches, Début, Fin) : remplacée par les quatre étapes — `tabs`
- [x] Bandeau d'état avec action (hors ligne, moteur, erreur) — `banner`, `btn-banner`
- [x] Bandeau « Nouvelle version disponible » : Mettre à jour, Plus tard — `upd-banner`, `btn-update`, `btn-upd-later`
- [x] Proposition d'ambiance au premier lancement (non bloquante, fermable) : ambiances, Fermer — `wel-strip`, `wel-amb`, `wel-close`
- [x] Alerte d'environnement (réseau bloqué, WebGL perdu) — `env-warn`
- [x] Taille du texte de l'interface : bouton A−, bouton A+, valeur — `btn-ui-smaller`, `btn-ui-larger`, `ui-scale-text` (→ À propos)

## 2. Fenêtres et messages (H)

- [x] Accord préalable : Afficher la carte / Travailler hors ligne, « En savoir plus » — `consent`, `btn-consent-yes`, `btn-consent-file`
- [x] Message bref (toast, `role="status"`) — `toast`
- [x] Indicateur d'occupation (génération, import) — `busy`, `busy-text`
- [x] Aperçu au mur : couleur du mur, cadre, passe-partout, Télécharger l'aperçu, Fermer — `mockup`, `mock-walls`, `mock-frames`, `mock-mat`, `mock-dl`, `mock-close`

## 3. Étape 1 · L'histoire — « Que célébrez-vous ? »

### Essentiel (E)

- [x] Type d'affiche : Carte, Illustration, Carte + illustration — `mode-seg` (étape 1) ; rappel `btn-kind-change` (étape 3)
- [x] Histoires (une occasion : dédicace, noms d'exemple, ambiance ; #151) — `stories`, dans le groupe « Histoires » replié par défaut (`fold-stories`)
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

- [x] Lieux multiples : liste, ajouter un lieu, retirer, renommer (jusqu'à trois) — `m-list`, `btn-add-place`, `places-hint`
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
- [x] Emplacement réservé aux Variantes (lot 3) — nouveau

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

- [x] Format : A4, 10 × 15 cm et indication de taille — `format-seg`, `format-hint`
- [x] Orientation : Portrait / Paysage — `orient-seg`
- [x] Relecture : ce qui a changé (liste, Voir, Réinitialiser une partie) — `changes-list`, `changes-empty`
- [x] Tout réinitialiser — `btn-reset`
- [x] Fichier exporté : PNG / PDF — `file-seg`
- [x] Exporter l'affiche HD (dimensions, DPI) — `btn-export`, `export-dims`, `export-dpi`
- [x] Résultat de l'export : aperçu, informations, Télécharger, Partager, Masquer — `result`, `result-img`, `result-info`, `result-dl`, `result-share`, `result-close`
- [x] Mes affiches : nom, Enregistrer, liste (ouvrir, renommer, copier, supprimer), liste vide, confirmation avant de remplacer une autre affiche, avertissement à l'approche de la limite de 40 — `save-form`, `save-name`, `saves-list`, `saves-empty`, `replace-ask`, `saves-limit`

### Plus de réglages (P)

- [x] Autres formats : A3, 50 × 70 cm — `format-seg`
- [x] Zone de sécurité : case et avertissement — `safe-tog`, `safe-warn`
- [x] Voir l'affiche au mur — `btn-mockup`
- [x] Partager par lien : Copier le lien et champ du lien — `btn-share`, `share-box`, `share-out`
- [x] Fichier de configuration : Télécharger l'affiche en cours, Ouvrir un fichier — `btn-cfg-export`, `cfg-in`
- [x] Sauvegarder toutes mes affiches dans un fichier — `btn-saves-backup`
- [x] Inclure les illustrations dans les fichiers — `cfg-img`
- [x] Emplacement réservé aux Séries (lot 3) — nouveau

## 7. « À propos et dépannage » (H, menu hors des étapes)

- [x] En tête : version (numéro et empreinte) — `app-version` ; appareil — `about-device` ; écran — `about-screen` ; « Mettre à jour » quand une version est disponible — `about-update`
- [x] Trois groupes repliés par défaut (état gardé par appareil en `cms:fold:<id>`) : Moteur cartographique — `fold-about-engine` ; Mesures de performance — `fold-about-perf` ; Taille de l'interface graphique — `fold-about-size`
- [x] Moteur cartographique : Vectoriel GPU / Fichier (hors ligne) et aide — `engine-seg`, `engine-hint`
- [x] Importer un fichier de données (OSM, JSON OSM, GeoJSON) et mode d'emploi — `file-block`, `file-in`
- [x] Diagnostiquer la connexion et résultat — `btn-diag`, `diag`
- [x] Accord préalable : état et retrait — `consent-info`
- [x] Taille du texte de l'interface (A−, A+, valeur) — `btn-ui-smaller`, `btn-ui-larger`, `ui-scale-text`
- [x] Mesures de performance : affichage, Copier les mesures — `perf-out`, `btn-perf-copy`
- [x] Lancer les essais (confirmation avec durée annoncée, progression, Annuler), rapport Markdown et copie, historique local des 5 derniers rapports (comparer, copier, effacer) — `btn-perf-run`, `perf-confirm`, `btn-perf-go`, `btn-perf-nogo`, `perf-running`, `btn-perf-cancel`, `perf-report`, `btn-perf-report-copy`, `perf-history`, `btn-perf-clear`
- [x] À faire à la main : cartes repliées (ouverture, geste ; les autres sous « Recouper un essai automatique à la main » — `perf-recoup`), une carte par test avec raccourci « Aller à… » et dernier état ✓/✗ — `perf-guide`, `perf-card-<test>`
- [x] Liste de contrôle d'un relevé complet (repliée) : cases gardée par appareil (`cms:perf:parcours`), Tout décocher — `perf-course`, `perf-course-reset`
- [x] Pourquoi tout n'est pas automatisé — `perf-limits`
- [x] Crédits (OpenStreetMap ODbL, OpenFreeMap, OpenMapTiles, MapLibre GL, Nominatim, polices OFL) — `credit`

## 8. Retraits proposés

Aucun. Toute commande retirée est inscrite ici avec sa justification, puis validée par le propriétaire dans la PR.

## 9. Écarts de place restant à résorber

Les commandes existent toutes ; ces écarts de **place** par rapport au tableau de l'issue (#126) sont connus, à valider ou à corriger avant la fusion :

- Sections repliables, comme « Thème » (repliées par défaut, choix courant rappelé sur la ligne, état déplié mémorisé) : Gabarit et Typographie (étape 3), Style du repère (étape 2), Rendu, Relecture et Mes affiches (étape 4).
- Type d'affiche (Carte, Illustration, Carte + illustration) : en tête de l'étape 1, avec rappel et « Changer » en tête de l'étape 3 (#130, option C choisie par le propriétaire).
- Format : les quatre formats (A4, A3, 50 × 70 cm, 10 × 15 cm) et l'aperçu au mur sont visibles à l'étape 4 (décision du propriétaire), au lieu de « Plus de réglages ». Sous « Plus de réglages » : zone de sécurité affichée à l'écran, fichier de configuration, sauvegarde de toutes les affiches, illustrations dans les fichiers, partage par lien.
- Illustration : retouches, filtre et qualité d'impression restent dans la section Illustration de l'étape 3 (essentiel), au lieu de « Plus de réglages ».
- Composition carte + illustration : reste à l'étape « Composition » de la section Illustration.
- Les composants communs (`src/ui/components/`) sont écrits et testés. Les étapes 1 et 2 sont des composants (`src/ui/step-story.tsx` ; `src/ui/step-place.tsx`, qui héberge encore, en balisage posé une fois, la recherche, les villes, le repère à placer, ses cartes et couleurs, la liste des lieux et l'import de l'itinéraire) ; l'étape 3 est en composants pour les réglages de la carte (`src/ui/step-look.tsx`, deux emplacements) ; l'étape 4 est un composant (`src/ui/step-object.tsx` : format, orientation et fichier réactifs ; relecture, zone de sécurité, résultat de l'export et Mes affiches hébergés), qui passera en composants une étape à la fois.

