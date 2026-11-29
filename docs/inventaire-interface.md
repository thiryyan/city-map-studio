# Inventaire de non-régression de l'interface (Horizon 2, lot 2, #126)

Liste de **chaque** commande de l'interface de la version 2.0.1 (`index.html`, `src/ui/`, `src/features/`), avec sa place dans le parcours en quatre étapes. Une case est cochée quand la commande existe dans la nouvelle interface (même libellé, même effet, accessible au pouce et au clavier). **Critère de fusion : 100 % cochées, ou retrait justifié et validé dans la PR.**

Légende : **E** = essentiel (visible) · **P** = « Plus de réglages » (replié, mémorisé par appareil en `cms:more:<étape>`) · **H** = hors étapes (menu « À propos et dépannage », barre d'actions, aperçu, fenêtres).
Étapes : 1 L'histoire · 2 Le lieu · 3 L'allure · 4 L'objet.

Les anciens identifiants (colonne « Ancien ») servent seulement à retrouver la commande dans `index.html` de la 2.0.1 ; la nouvelle interface n'en conserve aucun (ids et classes en kebab-case anglais, sélecteurs de test par rôle et par libellé).

## 1. Coquille, aperçu et barre d'actions (H)

- [x] Aperçu de l'affiche (canevas sous-jacent, carte, canevas de dessus) — `poster`, `cvUnder`, `mlMap`, `vecCanvas`, `cvOver`
- [x] Carte focalisable au clavier : flèches (Maj : plus loin), + / − pour zoomer, Entrée pour placer le repère — `vecCanvas`
- [x] Verrou de lecture : toucher l'affiche ouvre la Modification, indice « Toucher pour modifier » — `shield`, `shieldHint`
- [x] Bascule « Modifier le lieu 2 » (gabarit Deux lieux) sur l'affiche — `placeSwitch`
- [x] Glisser les textes : zone du titre et zone des lignes du bas (souris, toucher, clavier : flèches, Maj, Origine, Échap) — `hitTitle`, `hitFoot`
- [x] Glisser, pincer et recadrer l'illustration sur l'aperçu — `illusHit`, `illusFrame`
- [x] Badge de comparaison « avant / après » sur l'aperçu — `cmpBadge`
- [x] Guide de la zone de sécurité sur l'aperçu — `safeGuide`
- [x] Mention des sources de la carte sous l'affiche — `mapCredit`, `mcOmt`
- [x] Pastille d'état (Prêt, chargement, erreur) — `stPill`
- [x] Zoom avant — `bZoomIn`
- [x] Zoom arrière — `bZoomOut`
- [x] Centrer sur le repère — `bToMarker`
- [x] Barre d'état : indication « Touchez la carte pour placer le repère » — `placeHint`
- [x] Barre d'état : cadrage (« Glissez · pincez pour zoomer ») et badge de zoom — `frameBar`, `zoomBadge`
- [x] Vue « affiche seule » : entrée (bouton Aperçu), sortie (toucher, Échap, Revenir aux réglages), pincer / double toucher / molette / + − / 0 pour zoomer, flèches pour déplacer — `bClean`, `cleanExit`, `bZoomExit`
- [x] Vue « affiche seule » : Ajuster à l'écran et badge « Mise au net… » — `bZoomFit`, `zoomSharpBadge`
- [x] Barre d'actions : Aperçu — `bClean`
- [x] Barre d'actions : Modifier / Lecture (bascule, `aria-pressed`) — `bEdit`, `bEditTxt`
- [x] Barre d'actions : Annuler (Ctrl+Z) — `bUndo`
- [x] Barre d'actions : Rétablir (Ctrl+Maj+Z) — `bRedo`
- [x] Barre d'actions : Comparer (maintenir pour comparer ; Espace / Entrée au clavier) — `bCompare`
- [x] Barre d'actions : « Étape suivante » (devient « Exporter » à la dernière étape) — `bNext`
- [x] Enregistrer l'affiche en cours : Ctrl+S (⌘+S) — raccourci (`saves.ts`)
- [x] « Que déplacer ? » (mobile, mode Cadrer) : Carte, Repère, Illustration, Textes ; radiogroupe au clavier (flèches, Début, Fin) — `intentBar`, `intentSeg`
- [x] Panneau coulissant : poignée (peek / half / full ; flèches haut et bas) — `grab`
- [x] Marque « City Map Studio » en tête de panneau — `brand`
- [x] Barre des étapes (onglets ARIA, flèches, Début, Fin) : remplacée par les quatre étapes — `tabs`
- [x] Bandeau d'état avec action (hors ligne, moteur, erreur) — `banner`, `bBanner`
- [x] Bandeau « Nouvelle version disponible » : Mettre à jour, Plus tard — `updBanner`, `bUpdate`, `bUpdLater`
- [x] Proposition d'ambiance au premier lancement (non bloquante, fermable) : ambiances, Fermer — `welStrip`, `welAmb`, `welClose`
- [x] Alerte d'environnement (réseau bloqué, WebGL perdu) — `envWarn`
- [x] Taille du texte de l'interface : bouton A−, bouton A+, valeur — `bUiSmaller`, `bUiLarger`, `uiScaleTxt` (→ À propos)

## 2. Fenêtres et messages (H)

- [x] Accord préalable : Afficher la carte / Travailler hors ligne, « En savoir plus » — `consent`, `bConsentYes`, `bConsentFile`
- [x] Message bref (toast, `role="status"`) — `toast`
- [x] Indicateur d'occupation (génération, import) — `busy`, `busyTxt`
- [x] Aperçu au mur : couleur du mur, cadre, passe-partout, Télécharger l'aperçu, Fermer — `mockup`, `mockWalls`, `mockFrames`, `mockMat`, `mockDl`, `mockClose`

## 3. Étape 1 · L'histoire — « Que célébrez-vous ? »

### Essentiel (E)

- [x] Type d'affiche : Carte, Illustration, Carte + illustration — `modeSeg` (étape 1) ; rappel `bKindChange` (étape 3)
- [x] Partir d'un modèle (occasions) — `occasions`
- [x] Titre (ville) : texte et case « Afficher » — `texts.title`, `show.title`
- [x] Sous-titre / région : texte et case « Afficher » — `texts.subtitle`, `show.subtitle`
- [x] Date : texte et case « Afficher » — `texts.date`, `show.date`
- [x] Date : choisir dans le calendrier — `dateIn`
- [x] Noms : texte et case « Afficher » — `texts.names`, `show.names`
- [x] Dédicace : texte et case « Afficher » — `texts.dedication`, `show.dedication`
- [x] Avertissement d'ajustement du texte (« trop long, réduit ») — `fitNote`

### Plus de réglages (P)

- [x] Taille de tous les textes — `sTsAll`
- [x] Tailles par défaut — `bTsReset`
- [x] Taille de chaque ligne : titre, sous-titre, dédicace, noms, date, coordonnées (6 curseurs) — `textScale.*`
- [x] Ordre des lignes (liste réordonnable) et « Ordre du gabarit » — `lineOrderList`, `bOrderReset`
- [x] Dédicace sur une ou deux lignes : Auto, Une ligne, Deux lignes — `dedWrapSeg`
- [x] Coordonnées : case « Afficher » et saisie (vide : celles du repère) — `show.coords`, `coordsManual`
- [x] Coordonnées : format Décimal / Degrés ° ′ ″ — `coordSeg`
- [x] Légendes du lieu 1 et du lieu 2 (gabarit Deux lieux) — `label1In`, `label2In`, `labelsBox`

## 4. Étape 2 · Le lieu — « Où cela s'est-il passé ? »

### Essentiel (E)

- [x] Recherche d'une adresse ou d'une ville (champ, Chercher), liste de résultats navigable, Échap pour fermer, annonce du nombre de résultats — `searchForm`, `q`, `results`, `resultsStatus`
- [x] Ma position actuelle (géolocalisation) — `bGeo`
- [x] Villes préréglées (puces) et ville courante — `presets`, `cityTxt`
- [x] Cadrage par gestes (glisser, pincer) : zoom 10 à 18 — `zoom`, `oZoom`
- [x] Lieu de rencontre : texte du repère courant — `markerTxt`
- [x] Placer le repère sur la carte (puis toucher la carte) — `bPlace2`
- [x] Au centre — `bMarkerCenter`
- [x] Coordonnées du repère : saisie et Placer (décimal, DMS, lien Google Maps / OpenStreetMap) — `markerForm`, `markerIn`
- [x] Mention « Affiche illustrée : le lieu donne le titre… » (mode Illustration) — `pureillus`
- [x] Repère : style (10 styles) — `marks`
- [x] Repère : Plein / Contour — `fillSeg`
- [x] Repère : taille — `sMSize`
- [x] Repère : opacité — `sMOp`
- [x] Repère : couleur (puces de la palette + couleur personnalisée) — `mColors`, `mColor`
- [x] Lieu édité : Lieu 1 / Lieu 2 (gabarit Deux lieux) — `placeBox`, `placeSeg`

### Plus de réglages (P)

- [x] Lieux multiples : liste, ajouter un lieu, retirer, renommer (jusqu'à trois) — `mList`, `bAddPlace`, `placesHint`
- [x] Numéroter les lieux (légende sous la carte) — `places.numbered`
- [x] Relier les lieux par un trait — `places.linkMarkers`
- [x] Deux lieux : légendes et lieu édité (voir étape 1 et ci-dessus)
- [x] Itinéraire : importer un tracé GPX (fichier) — `gpxIn`
- [x] Itinéraire : Coller le GPX (presse-papiers) et zone de texte — `bGpxPaste`, `gpxText`
- [x] Itinéraire : Importer le GPX collé — `bGpxImport`
- [x] Itinéraire : avertissement d'import — `routeWarn`
- [x] Itinéraire : afficher l'itinéraire — `routeShow`, `routeInfo`
- [x] Itinéraire : couleur (repère, rues, filets) — `routeColor`
- [x] Itinéraire : épaisseur — `routeW`
- [x] Itinéraire : pointillés — `routeDash`
- [x] Itinéraire : Cadrer sur l'itinéraire — `bFitRoute`
- [x] Itinéraire : Retirer — `bDelRoute`
- [x] Préparer l'itinéraire avec une IA : type de parcours — `rpKind`
- [x] Préparer l'itinéraire avec une IA : étapes (lieux de l'affiche) et autres étapes — `rpPlaces`, `rpExtra`
- [x] Préparer l'itinéraire avec une IA : aller simple / boucle — `rpLoop`
- [x] Préparer l'itinéraire avec une IA : langue du prompt — `rpLang`
- [x] Préparer l'itinéraire avec une IA : prompt et Copier le prompt — `routePromptOut`, `bCopyRoute`
- [x] Ciel du jour J : date et heure locales — `skyWhen`
- [x] Ciel du jour J : fuseau horaire — `skyTz`
- [x] Ciel du jour J : constellations, grille, lune, planètes, Voie lactée — `style.sky.*`
- [x] Crédits des données (OpenStreetMap, OpenFreeMap, MapLibre, Nominatim) — `credit` (→ À propos)

## 5. Étape 3 · L'allure — « À quoi doit-elle ressembler ? »

### Essentiel (E)

- [x] Ambiances (thème, polices, gabarit, repère, papier assortis) — `ambiances`
- [x] Thème : catégories et cartes de thèmes — `themeCats`, `themes`, `themeCur`
- [x] Alerte de contraste du thème — `contrastWarn`
- [x] Gabarit (cartes de gabarits ; mode Carte) — `layouts`
- [x] Polices : duos titre + texte (radiogroupe) et titre automatique — `duos`, `titleAuto`
- [x] Illustration · Pistes à proposer à l'IA (puces, ajout libre) — `pisteChips`, `pisteForm`, `pisteIn`
- [x] Illustration · Trouver des pistes dans la carte — `bScanPistes`, `pisteSugg`
- [x] Illustration · Wikipédia : case, Lieux remarquables, mention de confidentialité — `wikiOn`, `bWikiPistes`, `wikiHint`, `wikiPriv`
- [x] Illustration · Moment de la journée, Saison, Palette (IA, thème, photo), Langue du prompt — `momentSeg`, `saisonSeg`, `paletteSeg`, `langSeg`
- [x] Illustration · Prompt (lecture), Copier le prompt, infos — `promptOut`, `bCopyPrompt`, `promptInfo`
- [x] Illustration · Importer l'image : glisser, coller (Ctrl+V / bouton), choisir un fichier — `illusDrop`, `bIllusPaste`, `illusIn`
- [x] Illustration · Fichier importé : miniature, nom, Remplacer, Retirer — `illusFile`, `illusThumb`, `illusIn2`, `bIllusDel`
- [x] Illustration · Messages (image absente, erreur) — `illusMissing`, `illusErr`
- [x] Illustration · Cadrage : Remplir l'affiche / Image entière, zoom, Recentrer — `illusFitSeg`, `sIllusZoom`, `bIllusCenter`
- [x] Illustration · Qualité d'impression par format — `illusQuality`
- [x] Emplacement réservé aux Variantes (lot 3) — nouveau

### Plus de réglages (P)

- [x] Couleurs d'après une image : l'illustration — `bPalIllus`
- [x] Couleurs d'après une image : une photo, palette Claire / Sombre, aperçu — `photoIn`, `photoPal`, `photoSw`, `photoSeg`, `photoNote`
- [x] Personnaliser les 12 teintes — `colors`, `colorsBox`
- [x] Papier : textures — `textures`
- [x] Papier jauni sur l'illustration — `illustration.paper`
- [x] Plis d'une carte dépliée — `style.folds`
- [x] Dorure (reflets métalliques) — `style.effects.foil`
- [x] Touche d'or : Fleuve, Grands axes, Repère, Filets — `data-gold`
- [x] Tracé : épaisseur des rues, mise en valeur des cours d'eau — `sStroke`, `sWater`
- [x] Effets de tracé : eau hachurée, bâtiments en contour, trait crayon, lueur, lignes d'eau, bâtiments pointillés, parcs hachurés, riso (8 cases) — `style.effects.*`
- [x] Autour du repère : halo, quartier en relief, rayon — `halo`, `quarter`, `sFocus`
- [x] Ornements : échelle, rose des vents, graduations — `style.ornaments.*`
- [x] Calques : parcs, bâtiments, voies ferrées — `style.layers.*`
- [x] Mise en page : marge (passe-partout) et contour de la forme, avec leur note (Carte + illustration) — `sMargin`, `ring`, `mixFormHint`
- [x] Mention complète des sources sur l'affiche — `style.attribution`
- [x] Compteur de réglages modifiés (pastille) sur « Plus de réglages » — `chg-*`
- [x] Mise en page des textes : mises en page prêtes — `textPresets`
- [x] Titre et sous-titre : zone (Sur l'illustration / Sur la carte / Toute l'affiche), « Dans le gabarit », position (grille), présentation — `tZoneSeg`, `tLayBtn`, `tPosSeg`, `tDecoSeg`, `tDecoNote`
- [x] Lignes du bas : zone, Auto, position (grille), mise en forme, présentation — `fZoneSeg`, `fAutoBtn`, `fPosSeg`, `fTplSeg`, `fDecoSeg`
- [x] Polices : catégories, police du titre, police du texte — `fontCats`, `fontTitleSeg`, `fontSeg`
- [x] Lettres : couleur (pastilles) — `swText`
- [x] Ombre : couleur, contour : couleur, décalage — `swShadow`, `swOutline`, `sShadowOff`
- [x] Plaques : fond, opacité, style du trait, épaisseur, éloignement, couleur — `swPlateFill`, `sPlateAlpha`, `plateLineSeg`, `sPlateW`, `sPlateGap`, `swPlate`
- [x] Fond, transparence et trait des plaques… (raccourci) — `bPlateOpts`
- [x] Retouches de l'illustration : luminosité, contraste, saturation — `sIllusBright`, `sIllusContrast`, `sIllusSatur`
- [x] Filtre de l'illustration : vintage (Aucun, Léger, Marqué), grain, aplats, agrandir ×2 — `illusVintageSeg`, `illustration.grain`, `illustration.flat`, `illustration.upscale`
- [x] Composition carte + illustration : Médaillon, Vignette, Haut / bas, Côte à côte, Fondu — `compoSeg`
- [x] Composition : partage de l'affiche, forme et position de la carte — `mixSplitSeg`, `mixShapeSeg`, `mixPosSeg`
- [x] Composition : « Transmis au prompt » — `compoPrompt`

## 6. Étape 4 · L'objet — « Que voulez-vous en faire ? »

### Essentiel (E)

- [x] Format : A4, 10 × 15 cm et indication de taille — `formatSeg`, `formatHint`
- [x] Orientation : Portrait / Paysage — `orientSeg`
- [x] Relecture : ce qui a changé (liste, Voir, Réinitialiser une partie) — `changesList`, `changesEmpty`
- [x] Tout réinitialiser — `bReset`
- [x] Fichier exporté : PNG / PDF — `fileSeg`
- [x] Exporter l'affiche HD (dimensions, DPI) — `bExport`, `exportDims`, `exportDpi`
- [x] Résultat de l'export : aperçu, informations, Télécharger, Partager, Masquer — `result`, `resImg`, `resInfo`, `resDl`, `resShare`, `resClose`
- [x] Mes affiches : nom, Enregistrer, liste (ouvrir, renommer, copier, supprimer), liste vide, confirmation avant de remplacer une autre affiche, avertissement à l'approche de la limite de 40 — `saveForm`, `saveName`, `savesList`, `savesEmpty`, `replaceAsk`, `savesLimit`

### Plus de réglages (P)

- [x] Autres formats : A3, 50 × 70 cm — `formatSeg`
- [x] Zone de sécurité : case et avertissement — `safeTog`, `safeWarn`
- [x] Voir l'affiche au mur — `bMockup`
- [x] Partager par lien : Copier le lien et champ du lien — `bShare`, `shareBox`, `shareOut`
- [x] Fichier de configuration : Télécharger l'affiche en cours, Ouvrir un fichier — `bCfgExport`, `cfgIn`
- [x] Sauvegarder toutes mes affiches dans un fichier — `bSavesBackup`
- [x] Inclure les illustrations dans les fichiers — `cfgImg`
- [x] Emplacement réservé aux Séries (lot 3) — nouveau

## 7. « À propos et dépannage » (H, menu hors des étapes)

- [x] Moteur cartographique : Vectoriel GPU / Fichier (hors ligne) et aide — `engineSeg`, `engineHint`
- [x] Importer un fichier de données (OSM, JSON OSM, GeoJSON) et mode d'emploi — `fileBlock`, `fileIn`
- [x] Diagnostiquer la connexion et résultat — `bDiag`, `diag`
- [x] Accord préalable : état et retrait — `consentInfo`
- [x] Taille du texte de l'interface (A−, A+, valeur) — `bUiSmaller`, `bUiLarger`, `uiScaleTxt`
- [x] Mesures de performance : affichage, Copier les mesures — `perfOut`, `bPerfCopy`
- [x] Essayer les Variantes (9 vignettes, deux fois) — `bPerfVariants`
- [x] Version — `appVersion`
- [x] Crédits (OpenStreetMap ODbL, OpenFreeMap, OpenMapTiles, MapLibre GL, Nominatim, polices OFL) — `credit`

## 8. Retraits proposés

Aucun. Toute commande retirée est inscrite ici avec sa justification, puis validée par le propriétaire dans la PR.

## 9. Écarts de place restant à résorber

Les commandes existent toutes ; ces écarts de **place** par rapport au tableau de l'issue (#126) sont connus, à valider ou à corriger avant la fusion :

- Étape 3 : les sections « Gabarit » et « Typographie » sont repliables (ouvertes par défaut, état replié mémorisé).
- Type d'affiche (Carte, Illustration, Carte + illustration) : en tête de l'étape 1, avec rappel et « Changer » en tête de l'étape 3 (#130, option C choisie par le propriétaire).
- Format : les quatre formats (A4, A3, 50 × 70 cm, 10 × 15 cm) et l'aperçu au mur sont visibles à l'étape 4 (décision du propriétaire), au lieu de « Plus de réglages ». Sous « Plus de réglages » : zone de sécurité affichée à l'écran, fichier de configuration, sauvegarde de toutes les affiches, illustrations dans les fichiers, partage par lien.
- Illustration : retouches, filtre et qualité d'impression restent dans la section Illustration de l'étape 3 (essentiel), au lieu de « Plus de réglages ».
- Composition carte + illustration : reste à l'étape « Composition » de la section Illustration.
- Les composants communs (`src/ui/components/`) sont écrits et testés. Les étapes 1 et 2 sont des composants (`src/ui/step-story.tsx` ; `src/ui/step-place.tsx`, qui héberge encore, en balisage posé une fois, la recherche, les villes, le repère à placer, ses cartes et couleurs, la liste des lieux et l'import de l'itinéraire) ; l'étape 3 est en composants pour les réglages de la carte (`src/ui/step-look.tsx`, deux emplacements) ; l'étape 4 est un composant (`src/ui/step-object.tsx` : format, orientation et fichier réactifs ; relecture, zone de sécurité, résultat de l'export et Mes affiches hébergés), qui passera en composants une étape à la fois.
