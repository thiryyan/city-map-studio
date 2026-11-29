# Inventaire de non-régression de l'interface (Horizon 2, lot 2, #126)

Liste de **chaque** commande de l'interface de la version 2.0.1 (`index.html`, `src/ui/`, `src/features/`), avec sa place dans le parcours en quatre étapes. Une case est cochée quand la commande existe dans la nouvelle interface (même libellé, même effet, accessible au pouce et au clavier). **Critère de fusion : 100 % cochées, ou retrait justifié et validé dans la PR.**

Légende : **E** = essentiel (visible) · **P** = « Plus de réglages » (replié, mémorisé par appareil en `cms:more:<étape>`) · **H** = hors étapes (menu « À propos et dépannage », barre d'actions, aperçu, fenêtres).
Étapes : 1 L'histoire · 2 Le lieu · 3 L'allure · 4 L'objet.

Les anciens identifiants (colonne « Ancien ») servent seulement à retrouver la commande dans `index.html` de la 2.0.1 ; la nouvelle interface n'en conserve aucun (ids et classes en kebab-case anglais, sélecteurs de test par rôle et par libellé).

## 1. Coquille, aperçu et barre d'actions (H)

- [ ] Aperçu de l'affiche (canevas sous-jacent, carte, canevas de dessus) — `poster`, `cvUnder`, `mlMap`, `vecCanvas`, `cvOver`
- [ ] Carte focalisable au clavier : flèches (Maj : plus loin), + / − pour zoomer, Entrée pour placer le repère — `vecCanvas`
- [ ] Verrou de lecture : toucher l'affiche ouvre la Modification, indice « Toucher pour modifier » — `shield`, `shieldHint`
- [ ] Bascule « Modifier le lieu 2 » (gabarit Deux lieux) sur l'affiche — `placeSwitch`
- [ ] Glisser les textes : zone du titre et zone des lignes du bas (souris, toucher, clavier : flèches, Maj, Origine, Échap) — `hitTitle`, `hitFoot`
- [ ] Glisser, pincer et recadrer l'illustration sur l'aperçu — `illusHit`, `illusFrame`
- [ ] Badge de comparaison « avant / après » sur l'aperçu — `cmpBadge`
- [ ] Guide de la zone de sécurité sur l'aperçu — `safeGuide`
- [ ] Mention des sources de la carte sous l'affiche — `mapCredit`, `mcOmt`
- [ ] Pastille d'état (Prêt, chargement, erreur) — `stPill`
- [ ] Zoom avant — `bZoomIn`
- [ ] Zoom arrière — `bZoomOut`
- [ ] Centrer sur le repère — `bToMarker`
- [ ] Barre d'état : indication « Touchez la carte pour placer le repère » — `placeHint`
- [ ] Barre d'état : cadrage (« Glissez · pincez pour zoomer ») et badge de zoom — `frameBar`, `zoomBadge`
- [ ] Vue « affiche seule » : entrée (bouton Aperçu), sortie (toucher, Échap, Revenir aux réglages), pincer / double toucher / molette / + − / 0 pour zoomer, flèches pour déplacer — `bClean`, `cleanExit`, `bZoomExit`
- [ ] Vue « affiche seule » : Ajuster à l'écran et badge « Mise au net… » — `bZoomFit`, `zoomSharpBadge`
- [ ] Barre d'actions : Aperçu — `bClean`
- [ ] Barre d'actions : Modifier / Lecture (bascule, `aria-pressed`) — `bEdit`, `bEditTxt`
- [ ] Barre d'actions : Annuler (Ctrl+Z) — `bUndo`
- [ ] Barre d'actions : Rétablir (Ctrl+Maj+Z) — `bRedo`
- [ ] Barre d'actions : Comparer (maintenir pour comparer ; Espace / Entrée au clavier) — `bCompare`
- [ ] Barre d'actions : « Étape suivante » (devient « Exporter » à la dernière étape) — `bNext`
- [ ] Enregistrer l'affiche en cours : Ctrl+S (⌘+S) — raccourci (`saves.ts`)
- [ ] « Que déplacer ? » (mobile, mode Cadrer) : Carte, Repère, Illustration, Textes ; radiogroupe au clavier (flèches, Début, Fin) — `intentBar`, `intentSeg`
- [ ] Panneau coulissant : poignée (peek / half / full ; flèches haut et bas) — `grab`
- [ ] Marque « City Map Studio » en tête de panneau — `brand`
- [ ] Barre des étapes (onglets ARIA, flèches, Début, Fin) : remplacée par les quatre étapes — `tabs`
- [ ] Bandeau d'état avec action (hors ligne, moteur, erreur) — `banner`, `bBanner`
- [ ] Bandeau « Nouvelle version disponible » : Mettre à jour, Plus tard — `updBanner`, `bUpdate`, `bUpdLater`
- [ ] Proposition d'ambiance au premier lancement (non bloquante, fermable) : ambiances, Fermer — `welStrip`, `welAmb`, `welClose`
- [ ] Alerte d'environnement (réseau bloqué, WebGL perdu) — `envWarn`
- [ ] Taille du texte de l'interface : bouton A−, bouton A+, valeur — `bUiSmaller`, `bUiLarger`, `uiScaleTxt` (→ À propos)

## 2. Fenêtres et messages (H)

- [ ] Accord préalable : Afficher la carte / Travailler hors ligne, « En savoir plus » — `consent`, `bConsentYes`, `bConsentFile`
- [ ] Message bref (toast, `role="status"`) — `toast`
- [ ] Indicateur d'occupation (génération, import) — `busy`, `busyTxt`
- [ ] Aperçu au mur : couleur du mur, cadre, passe-partout, Télécharger l'aperçu, Fermer — `mockup`, `mockWalls`, `mockFrames`, `mockMat`, `mockDl`, `mockClose`

## 3. Étape 1 · L'histoire — « Que célébrez-vous ? »

### Essentiel (E)

- [ ] Type d'affiche : Carte, Illustration, Carte + illustration — `modeSeg`
- [ ] Partir d'un modèle (occasions) — `occasions`
- [ ] Titre (ville) : texte et case « Afficher » — `texts.title`, `show.title`
- [ ] Sous-titre / région : texte et case « Afficher » — `texts.subtitle`, `show.subtitle`
- [ ] Date : texte et case « Afficher » — `texts.date`, `show.date`
- [ ] Date : choisir dans le calendrier — `dateIn`
- [ ] Noms : texte et case « Afficher » — `texts.names`, `show.names`
- [ ] Dédicace : texte et case « Afficher » — `texts.dedication`, `show.dedication`
- [ ] Avertissement d'ajustement du texte (« trop long, réduit ») — `fitNote`

### Plus de réglages (P)

- [ ] Taille de tous les textes — `sTsAll`
- [ ] Tailles par défaut — `bTsReset`
- [ ] Taille de chaque ligne : titre, sous-titre, dédicace, noms, date, coordonnées (6 curseurs) — `textScale.*`
- [ ] Ordre des lignes (liste réordonnable) et « Ordre du gabarit » — `lineOrderList`, `bOrderReset`
- [ ] Dédicace sur une ou deux lignes : Auto, Une ligne, Deux lignes — `dedWrapSeg`
- [ ] Coordonnées : case « Afficher » et saisie (vide : celles du repère) — `show.coords`, `coordsManual`
- [ ] Coordonnées : format Décimal / Degrés ° ′ ″ — `coordSeg`
- [ ] Légendes du lieu 1 et du lieu 2 (gabarit Deux lieux) — `label1In`, `label2In`, `labelsBox`

## 4. Étape 2 · Le lieu — « Où cela s'est-il passé ? »

### Essentiel (E)

- [ ] Recherche d'une adresse ou d'une ville (champ, Chercher), liste de résultats navigable, Échap pour fermer, annonce du nombre de résultats — `searchForm`, `q`, `results`, `resultsStatus`
- [ ] Ma position actuelle (géolocalisation) — `bGeo`
- [ ] Villes préréglées (puces) et ville courante — `presets`, `cityTxt`
- [ ] Cadrage par gestes (glisser, pincer) : zoom 10 à 18 — `zoom`, `oZoom`
- [ ] Lieu de rencontre : texte du repère courant — `markerTxt`
- [ ] Placer le repère sur la carte (puis toucher la carte) — `bPlace2`
- [ ] Au centre — `bMarkerCenter`
- [ ] Coordonnées du repère : saisie et Placer (décimal, DMS, lien Google Maps / OpenStreetMap) — `markerForm`, `markerIn`
- [ ] Mention « Affiche illustrée : le lieu donne le titre… » (mode Illustration) — `pureillus`
- [ ] Repère : style (10 styles) — `marks`
- [ ] Repère : Plein / Contour — `fillSeg`
- [ ] Repère : taille — `sMSize`
- [ ] Repère : opacité — `sMOp`
- [ ] Repère : couleur (puces de la palette + couleur personnalisée) — `mColors`, `mColor`
- [ ] Lieu édité : Lieu 1 / Lieu 2 (gabarit Deux lieux) — `placeBox`, `placeSeg`

### Plus de réglages (P)

- [ ] Lieux multiples : liste, ajouter un lieu, retirer, renommer (jusqu'à trois) — `mList`, `bAddPlace`, `placesHint`
- [ ] Numéroter les lieux (légende sous la carte) — `places.numbered`
- [ ] Relier les lieux par un trait — `places.linkMarkers`
- [ ] Deux lieux : légendes et lieu édité (voir étape 1 et ci-dessus)
- [ ] Itinéraire : importer un tracé GPX (fichier) — `gpxIn`
- [ ] Itinéraire : Coller le GPX (presse-papiers) et zone de texte — `bGpxPaste`, `gpxText`
- [ ] Itinéraire : Importer le GPX collé — `bGpxImport`
- [ ] Itinéraire : avertissement d'import — `routeWarn`
- [ ] Itinéraire : afficher l'itinéraire — `routeShow`, `routeInfo`
- [ ] Itinéraire : couleur (repère, rues, filets) — `routeColor`
- [ ] Itinéraire : épaisseur — `routeW`
- [ ] Itinéraire : pointillés — `routeDash`
- [ ] Itinéraire : Cadrer sur l'itinéraire — `bFitRoute`
- [ ] Itinéraire : Retirer — `bDelRoute`
- [ ] Préparer l'itinéraire avec une IA : type de parcours — `rpKind`
- [ ] Préparer l'itinéraire avec une IA : étapes (lieux de l'affiche) et autres étapes — `rpPlaces`, `rpExtra`
- [ ] Préparer l'itinéraire avec une IA : aller simple / boucle — `rpLoop`
- [ ] Préparer l'itinéraire avec une IA : langue du prompt — `rpLang`
- [ ] Préparer l'itinéraire avec une IA : prompt et Copier le prompt — `routePromptOut`, `bCopyRoute`
- [ ] Ciel du jour J : date et heure locales — `skyWhen`
- [ ] Ciel du jour J : fuseau horaire — `skyTz`
- [ ] Ciel du jour J : constellations, grille, lune, planètes, Voie lactée — `style.sky.*`
- [ ] Crédits des données (OpenStreetMap, OpenFreeMap, MapLibre, Nominatim) — `credit` (→ À propos)

## 5. Étape 3 · L'allure — « À quoi doit-elle ressembler ? »

### Essentiel (E)

- [ ] Ambiances (thème, polices, gabarit, repère, papier assortis) — `ambiances`
- [ ] Thème : catégories et cartes de thèmes — `themeCats`, `themes`, `themeCur`
- [ ] Alerte de contraste du thème — `contrastWarn`
- [ ] Gabarit (cartes de gabarits ; mode Carte) — `layouts`
- [ ] Polices : duos titre + texte (radiogroupe) et titre automatique — `duos`, `titleAuto`
- [ ] Illustration · Pistes à proposer à l'IA (puces, ajout libre) — `pisteChips`, `pisteForm`, `pisteIn`
- [ ] Illustration · Trouver des pistes dans la carte — `bScanPistes`, `pisteSugg`
- [ ] Illustration · Wikipédia : case, Lieux remarquables, mention de confidentialité — `wikiOn`, `bWikiPistes`, `wikiHint`, `wikiPriv`
- [ ] Illustration · Moment de la journée, Saison, Palette (IA, thème, photo), Langue du prompt — `momentSeg`, `saisonSeg`, `paletteSeg`, `langSeg`
- [ ] Illustration · Prompt (lecture), Copier le prompt, infos — `promptOut`, `bCopyPrompt`, `promptInfo`
- [ ] Illustration · Importer l'image : glisser, coller (Ctrl+V / bouton), choisir un fichier — `illusDrop`, `bIllusPaste`, `illusIn`
- [ ] Illustration · Fichier importé : miniature, nom, Remplacer, Retirer — `illusFile`, `illusThumb`, `illusIn2`, `bIllusDel`
- [ ] Illustration · Messages (image absente, erreur) — `illusMissing`, `illusErr`
- [ ] Illustration · Cadrage : Remplir l'affiche / Image entière, zoom, Recentrer — `illusFitSeg`, `sIllusZoom`, `bIllusCenter`
- [ ] Illustration · Qualité d'impression par format — `illusQuality`
- [ ] Emplacement réservé aux Variantes (lot 3) — nouveau

### Plus de réglages (P)

- [ ] Couleurs d'après une image : l'illustration — `bPalIllus`
- [ ] Couleurs d'après une image : une photo, palette Claire / Sombre, aperçu — `photoIn`, `photoPal`, `photoSw`, `photoSeg`, `photoNote`
- [ ] Personnaliser les 12 teintes — `colors`, `colorsBox`
- [ ] Papier : textures — `textures`
- [ ] Papier jauni sur l'illustration — `illustration.paper`
- [ ] Plis d'une carte dépliée — `style.folds`
- [ ] Dorure (reflets métalliques) — `style.effects.foil`
- [ ] Touche d'or : Fleuve, Grands axes, Repère, Filets — `data-gold`
- [ ] Tracé : épaisseur des rues, mise en valeur des cours d'eau — `sStroke`, `sWater`
- [ ] Effets de tracé : eau hachurée, bâtiments en contour, trait crayon, lueur, lignes d'eau, bâtiments pointillés, parcs hachurés, riso (8 cases) — `style.effects.*`
- [ ] Autour du repère : halo, quartier en relief, rayon — `halo`, `quarter`, `sFocus`
- [ ] Ornements : échelle, rose des vents, graduations — `style.ornaments.*`
- [ ] Calques : parcs, bâtiments, voies ferrées — `style.layers.*`
- [ ] Mise en page : marge (passe-partout) et contour de la forme, avec leur note (Carte + illustration) — `sMargin`, `ring`, `mixFormHint`
- [ ] Mention complète des sources sur l'affiche — `style.attribution`
- [ ] Compteur de réglages modifiés (pastille) sur « Plus de réglages » — `chg-*`
- [ ] Mise en page des textes : mises en page prêtes — `textPresets`
- [ ] Titre et sous-titre : zone (Sur l'illustration / Sur la carte / Toute l'affiche), « Dans le gabarit », position (grille), présentation — `tZoneSeg`, `tLayBtn`, `tPosSeg`, `tDecoSeg`, `tDecoNote`
- [ ] Lignes du bas : zone, Auto, position (grille), mise en forme, présentation — `fZoneSeg`, `fAutoBtn`, `fPosSeg`, `fTplSeg`, `fDecoSeg`
- [ ] Polices : catégories, police du titre, police du texte — `fontCats`, `fontTitleSeg`, `fontSeg`
- [ ] Lettres : couleur (pastilles) — `swText`
- [ ] Ombre : couleur, contour : couleur, décalage — `swShadow`, `swOutline`, `sShadowOff`
- [ ] Plaques : fond, opacité, style du trait, épaisseur, éloignement, couleur — `swPlateFill`, `sPlateAlpha`, `plateLineSeg`, `sPlateW`, `sPlateGap`, `swPlate`
- [ ] Fond, transparence et trait des plaques… (raccourci) — `bPlateOpts`
- [ ] Retouches de l'illustration : luminosité, contraste, saturation — `sIllusBright`, `sIllusContrast`, `sIllusSatur`
- [ ] Filtre de l'illustration : vintage (Aucun, Léger, Marqué), grain, aplats, agrandir ×2 — `illusVintageSeg`, `illustration.grain`, `illustration.flat`, `illustration.upscale`
- [ ] Composition carte + illustration : Médaillon, Vignette, Haut / bas, Côte à côte, Fondu — `compoSeg`
- [ ] Composition : partage de l'affiche, forme et position de la carte — `mixSplitSeg`, `mixShapeSeg`, `mixPosSeg`
- [ ] Composition : « Transmis au prompt » — `compoPrompt`

## 6. Étape 4 · L'objet — « Que voulez-vous en faire ? »

### Essentiel (E)

- [ ] Format : A4, 10 × 15 cm et indication de taille — `formatSeg`, `formatHint`
- [ ] Orientation : Portrait / Paysage — `orientSeg`
- [ ] Relecture : ce qui a changé (liste, Voir, Réinitialiser une partie) — `changesList`, `changesEmpty`
- [ ] Tout réinitialiser — `bReset`
- [ ] Fichier exporté : PNG / PDF — `fileSeg`
- [ ] Exporter l'affiche HD (dimensions, DPI) — `bExport`, `exportDims`, `exportDpi`
- [ ] Résultat de l'export : aperçu, informations, Télécharger, Partager, Masquer — `result`, `resImg`, `resInfo`, `resDl`, `resShare`, `resClose`
- [ ] Mes affiches : nom, Enregistrer, liste (ouvrir, renommer, copier, supprimer), liste vide — `saveForm`, `saveName`, `savesList`, `savesEmpty`

### Plus de réglages (P)

- [ ] Autres formats : A3, 50 × 70 cm — `formatSeg`
- [ ] Zone de sécurité : case et avertissement — `safeTog`, `safeWarn`
- [ ] Voir l'affiche au mur — `bMockup`
- [ ] Partager par lien : Copier le lien et champ du lien — `bShare`, `shareBox`, `shareOut`
- [ ] Fichier de configuration : Télécharger l'affiche en cours, Ouvrir un fichier — `bCfgExport`, `cfgIn`
- [ ] Sauvegarder toutes mes affiches dans un fichier — `bSavesBackup`
- [ ] Inclure les illustrations dans les fichiers — `cfgImg`
- [ ] Emplacement réservé aux Séries (lot 3) — nouveau

## 7. « À propos et dépannage » (H, menu hors des étapes)

- [ ] Moteur cartographique : Vectoriel GPU / Fichier (hors ligne) et aide — `engineSeg`, `engineHint`
- [ ] Importer un fichier de données (OSM, JSON OSM, GeoJSON) et mode d'emploi — `fileBlock`, `fileIn`
- [ ] Diagnostiquer la connexion et résultat — `bDiag`, `diag`
- [ ] Accord préalable : état et retrait — `consentInfo`
- [ ] Taille du texte de l'interface (A−, A+, valeur) — `bUiSmaller`, `bUiLarger`, `uiScaleTxt`
- [ ] Mesures de performance : affichage, Copier les mesures — `perfOut`, `bPerfCopy`
- [ ] Essayer les Variantes (9 vignettes, deux fois) — `bPerfVariants`
- [ ] Version — `appVersion`
- [ ] Crédits (OpenStreetMap ODbL, OpenFreeMap, OpenMapTiles, MapLibre GL, Nominatim, polices OFL) — `credit`

## 8. Retraits proposés

Aucun à ce stade. Toute commande retirée est inscrite ici avec sa justification, puis validée par le propriétaire dans la PR.
