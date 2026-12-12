# City Map Studio — Dossier technique de référence

> **Baseline** : version `2.5.0` (branche `main`), état au 05/12/2026.
> **Objet** : atelier web, sans serveur, de création d'affiches souvenir : une carte minimaliste d'une ville avec un repère sur le lieu d'une rencontre, une illustration de voyage, ou les deux ; export d'impression en PNG ou PDF.
> **Règle de ce document** : il décrit l'application **telle qu'elle est**. L'historique est dans Git ; il n'est pas répété ici. Toute évolution qui change un comportement décrit ici met ce dossier à jour dans la même pull request.

| Document | Contenu |
| :--- | :--- |
| [Guide de l'utilisateur](../USER_GUIDE.md) | Usage de chaque commande, libellés de l'interface |
| [Stratégie de test et plan d'IVV](strategie-tests-ivv.md) | **Toute la partie test** : niveaux, oracles, CI, flux d'une évolution, validation sur appareil, dette de test |
| [`CONTRIBUTING.md`](../CONTRIBUTING.md) | Règles de code, conventions de nommage, commandes |
| [Inventaire de l'interface](inventaire-interface.md) | Liste de chaque commande de l'interface et de sa place dans les quatre étapes |
| [Évolution Overpass](evolution-overpass.md) | Proposition (P3) : réintroduire le moteur Overpass |

---

## 1. Périmètre fonctionnel

| Domaine | Capacité | Modules principaux |
| :--- | :--- | :--- |
| Types d'affiche | **Carte** (`map`), **Illustration** (`illustration`), **Carte + illustration** (`map-illustration`) | `src/core/doc/schema.ts` |
| Parcours | Quatre étapes : 1 L'histoire, 2 Le lieu, 3 L'allure, 4 L'objet ; **Histoires** ; parcours **Express** en cinq gestes | `src/ui/step-*.tsx`, `src/ui/express.tsx` |
| Lieu | Recherche d'adresse, position actuelle, 3 villes proposées, saisie de coordonnées, repère (10 styles), 5 lieux de plus datés (Chronologie), itinéraire GPX (importé, collé ou préparé avec une IA) | `src/features/places.ts`, `gpx.ts`, `route.ts` |
| Carte | Deux moteurs : **Vectoriel GPU** (MapLibre + OpenFreeMap, par défaut) et **Fichier** (import `.osm`, JSON OSM, GeoJSON ; hors ligne) | `src/map/` |
| Mise en page | 13 gabarits déclaratifs (dont Deux lieux, Ciel, Lettres, Carte postale, Frise), 5 compositions Carte + illustration, portrait ou paysage | `src/content/layouts/`, `src/content/compositions/` |
| Allure | 16 thèmes, 13 ambiances, 41 familles de polices, 17 styles typographiques (les 7 anciens duos y sont des styles sans effet), 6 papiers et plis, 11 effets de tracé, dorure, ornements, couleurs d'après une image ; **Variantes** (9 propositions) ; **Décrire en mots** (IA externe) | `src/content/config.ts`, `src/features/variants.ts`, `describe-*.ts` |
| Textes | 6 lignes, 9 histoires, tailles, positions libres, présentations (cartouche, bandeau, étiquette, capsule, arc, cachet…), ordre des lignes | `src/render/poster-text.ts`, `illustration-text.ts` |
| Ciel | Carte des étoiles, Lune, planètes, Voie lactée au lieu et à la date choisis | `src/render/poster-sky.ts`, `lib/sky/` |
| Illustration | Prompt pour l'IA de l'utilisateur, import de l'image, cadrage, retouches, qualité d'impression | `src/features/illustration-prompt.ts`, `src/render/illustration-*.ts` |
| Code QR et onde sonore | Lien `https:` ou court message, sur l'affiche, déplaçable ; onde d'un extrait MP3 (1 à 30 s, décodé sur l'appareil), déplaçable | `src/core/qr-model.ts`, `src/render/poster-qr.ts`, `src/core/wave.ts`, `src/render/poster-wave.ts` |
| Tracé manuel et recettes | Itinéraire dessiné à la main (Droit ou Lissé) ; **Mes recettes** (30 au plus : allure enregistrée, lien `#s=`, fichier `.cms-style.json`) | `src/features/route.ts`, `src/ui/route-draw.ts`, `src/features/recipes.ts`, `src/core/doc/recipe.ts` |
| Objet | Formats A4, A3, 50 × 70 cm, 10 × 15 cm ; PNG ou PDF ; aperçu au mur, **Lumière** sur l'affiche, vidéo MP4 en boucle, lien **Présentoir** ; zone de sécurité | `src/features/export.ts`, `src/render/encode.ts`, `src/view/light-*.ts`, `src/features/video-loop.ts`, `src/features/gift.ts` |
| Conservation | Mes affiches (IndexedDB), historique par affiche, **Séries** (jusqu'à 12 affiches au même style), fichier d'affiche, corbeille, lien partagé | `src/storage/`, `src/features/saves.ts`, `saves-files.ts`, `share.ts`, `series-*.ts` |
| Hors ligne | Application installable, cache du service worker, mises à jour proposées | `sw.js`, `src/services/pwa.ts` |
| Préférences | Moteur cartographique et accord préalable, apparence de l'interface (4 thèmes : Sombre, Clair, Papier, Minuit), taille du texte de l'interface | `src/ui/preferences.tsx`, `src/ui/panel-coords.ts` |
| Diagnostic | « À propos et dépannage » : version, diagnostic réseau, mesures de performance, scénario d'essais | `src/ui/about.tsx`, `src/features/perf-scenario.ts` |

---

## 2. Exigences

Chaque exigence est vérifiée par au moins un test ou une validation ; la matrice de traçabilité est dans la [stratégie de test, § 4](strategie-tests-ivv.md#4-matrice-de-traçabilité-exigences--vérifications).

| # | Sujet | Exigence |
| :--- | :--- | :--- |
| E1 | Licence | **100 % open source** : code MIT ; bibliothèques, polices, données et services ouverts ; aucune clé API ni service propriétaire. |
| E2 | Navigateurs | Chromium ≥ 110, Safari ≥ 16, Firefox ≥ 115. |
| E3 | Rendu | **L'export est identique à l'aperçu** (un seul chemin de composition) ; thème Souvenir = rendu par défaut ; gabarit Cadre pour une nouvelle affiche (le repli du schéma reste Souvenir). |
| E4 | Moteurs | Vectoriel GPU (par défaut) et Fichier (hors ligne), rendus identiques pour tous les effets. |
| E5 | Gabarits | 13 gabarits, un fichier de données chacun ; portrait ou paysage. |
| E6 | Coordonnées | Affichage décimal (défaut, 7 décimales) ou DMS ; saisie tolérante (§ 5.2). |
| E7 | Libellés | Aucun libellé sur la carte : tracé purement graphique. |
| E8 | Démarrage | Blois et la Loire. |
| E9 | Export | PNG A4 300 DPI (2480 × 3508 px) par défaut ; A3, 50 × 70 cm, 10 × 15 cm ; PDF à la taille d'impression. |
| E10 | Livraison | Sources TypeScript strict en modules ES ; site construit (`dist/`) servi en http(s) ; chemins relatifs (site sous `/city-map-studio/`). |
| E11 | Écrans | Mobile d'abord (appareil de référence 412 × 892, densité 3,5), puis ordinateur. Interface en français. |
| E12 | Hébergement | GitHub Pages, branche `gh-pages` écrite par la CI ; aucun serveur applicatif. |
| E13 | Attribution | « © OpenStreetMap » (et « © OpenMapTiles » avec le moteur GPU) toujours inscrit ; mention complète par défaut ; rappel des sources sous l'aperçu. |
| E14 | Vie privée | Aucune ressource tierce de présentation ; **aucune requête vers un tiers avant l'accord explicite** ; rien n'est envoyé à un serveur de l'application (il n'y en a pas). |
| E15 | Sécurité | CSP stricte sans `unsafe-*` ; aucun script ni style en ligne ; toute donnée venue de l'extérieur validée champ par champ et bornée. |
| E16 | Accessibilité | WCAG 2.2 AA visé, dans chacun des 4 thèmes de l'interface : fenêtres `<dialog>` modales, clavier complet, cibles de 44 px (48 px pour les commandes de l'affiche et de la barre d'actions), contrastes 4,5:1 (texte) et 3:1 (composants), `prefers-reduced-motion`. |
| E17 | Hors ligne | Installable ; démarrage et export du moteur Fichier sans réseau ; mise à jour jamais imposée. |
| E18 | Performance | Budgets de temps sur l'appareil de référence (§ 12.1). |
| E19 | Poids | Budgets de poids du site (§ 12.2) ; ce qui ne sert pas au premier affichage se charge à la demande. |
| E20 | IA | L'IA reste **externe** : l'application rédige un prompt, l'utilisateur colle la réponse ; aucune clé, aucun appel. Une réponse ne s'applique qu'après validation stricte et accord. |

---

## 3. Architecture

### 3.1. Briques techniques

| Brique | Choix | Licence |
| :--- | :--- | :--- |
| Langage | TypeScript 5.9 strict, modules ES ; HTML5, CSS3 | — |
| Interface | Preact 11 et `@preact/signals` (autour de l'affiche seulement) | MIT |
| Schéma et validation | Valibot 1.5 | MIT |
| Construction | esbuild 0.28 (`scripts/build.mjs`) | MIT |
| Carte GPU | MapLibre GL JS **4.7.1**, embarqué dans `lib/` (aucun CDN) | BSD-3-Clause |
| Tuiles | OpenFreeMap (`tiles.openfreemap.org/planet`, schéma OpenMapTiles, sans clé) | ODbL, CC-BY 4.0 |
| Géocodage | Nominatim (`nominatim.openstreetmap.org`) | ODbL |
| Pistes d'illustration | Wikipédia (`fr.wikipedia.org`, option désactivée par défaut) | CC BY-SA |
| Polices | 41 familles woff2 auto-hébergées (`lib/fonts/`) : les 14 d'origine en latin et latin-ext, les 26 autres en latin seul (les accents du français y sont) ; chargées à l'usage | SIL OFL 1.1 (Satisfy, Special Elite : Apache 2.0) |
| Ciel | Données d3-celestial (`lib/sky/`, chargées à la demande) | BSD-3-Clause |
| Code QR | *QR Code generator* de Project Nayuki, copié dans `src/render/qrcodegen.ts` | MIT |
| Rendu | Canvas 2D natif, `OffscreenCanvas` dans un Worker | — |

### 3.2. Couches

Le code de `src/` est rangé en couches. **Une couche n'importe que des couches de rang inférieur** ; deux couches de même rang ne s'importent pas. Une couche basse s'adresse à une couche supérieure par un **événement typé** (`src/core/events.ts`) ou une **demande nommée** (`src/core/port.ts`, événement `ui:<nom>`).

```mermaid
flowchart BT
  content["content (0) — données pures : catalogue, gabarits, compositions"]
  core["core (1) — document, magasin, historique, géométrie, événements, mesures"]
  render["render (2) — noyau de rendu, sans DOM"]
  services["services (2) — géocodeur, Wikipédia, accord, PWA"]
  storage["storage (2) — IndexedDB"]
  map["map (3) — moteurs cartographiques"]
  view["view (4) — aperçu, vignettes, Worker d'export"]
  features["features (5) — fonctions métier"]
  ui["ui (6) — composants Preact, panneau"]
  app["app (7) — démarrage"]
  content --> core --> render & services & storage --> map --> view --> features --> ui --> app
```

Garde-fous (en CI) : `scripts/check-layers.mjs` et `tests/node/guards.test.ts` (plafonds à zéro dans `tests/node/layers.max`), aucun fichier source au-dessus de 40 Ko, aucune écriture du document hors du magasin.

### 3.3. Flux de données

```mermaid
flowchart LR
  UI["Interface (ui, features)"] -- "update(d => …)" --> Store["Magasin core/doc/store.ts<br/>document doc + signal revision"]
  Ext["Lien, fichier, IndexedDB"] -- "parseDoc (lecture indulgente)" --> Store
  Store -- "state:save / state:commit" --> Storage["storage/documents.ts<br/>IndexedDB"]
  Store -- "instantanés" --> Hist["core/doc/history.ts"]
  Store -- "scene.ts (doc, ui)" --> Render["render/compose.ts<br/>composeInto"]
  Render --> Preview["view/preview.ts<br/>aperçu (page)"]
  Render --> Worker["render/worker.ts<br/>export (OffscreenCanvas)"]
```

* **Un seul document** `doc` (PosterDoc v2, § 4.1), lisible partout, **modifiable seulement par `update(d => …)`** (`src/core/doc/store.ts`), qui incrémente le signal `revision`. En mode test, une écriture faite ailleurs lève une erreur de page.
* **Prêt d'état** (`withState`, `lendState`) : le rendu d'une vignette lit le document vivant ; un style de variante lui est donc prêté le temps du rendu, sans révision. Un prêt asynchrone (carte GPU d'une vignette des Variantes) dure assez pour qu'un geste de l'utilisateur le croise (glisser un texte, placer le titre) : `update()` rétablit alors les valeurs réelles avant d'écrire, pour que les signals, l'historique et l'enregistrement ne figent jamais l'état prêté, puis reprête ; un réglage changé pendant le prêt n'est pas écrasé à son rétablissement, et des prêts qui se chevauchent se rétablissent dans n'importe quel ordre (`tests/node/store.test.ts`). L'aperçu est redessiné si une écriture a eu lieu pendant un prêt.
* **État de session** `ui` (moteur, mode Modifier, étape, élément choisi (sélection contextuelle)) : jamais enregistré, partagé ni mis dans l'historique.
* **Enregistrement** : 300 ms après la dernière modification (`state:saved`), ou immédiatement à une étape figée (`state:commit` : ambiance, Variante, restauration, lien, réinitialisation).
* **Rendu** : le noyau lit le document par `src/core/scene.ts` (`useLive` sur la page, `withScene` dans le Worker) ; il n'importe que `core` et `content`, sans `document`, `window` ni bus.

| Événement | Émis par | Écouté par |
| :--- | :--- | :--- |
| `state:save`, `state:commit` | historique | enregistrement (différé ou immédiat) |
| `state:saved` | enregistrement | historique, comparaison, prompts |
| `state:synced` | remplacement de l'état (annuler, restaurer, lien, démarrage) | sections, réglages dépendants |
| `history:applied`, `history:changed` | historique | champs, aperçu ; boutons Annuler / Rétablir |
| `layout:changed`, `hits:placed`, `qr:placed`, `wave:placed`, `over:drawn`, `colors:changed` | rendu de l'aperçu (`src/view/preview.ts`) | zones de prise, inspecteur, tracé manuel, frise, onde, nuanciers |
| `tab:shown`, `tab:export` | panneau (`src/ui/panel.ts`) | barre d'actions, relecture des changements ; Mes affiches |
| `framing:changed` | entrée ou sortie de Modifier (`src/ui/sheet.ts`) | zoom de la vue, texte choisi, menu contextuel |
| `layer:synced` | calque cadré (`src/ui/illustration.ts`) | zoom de la vue |
| `illus:input`, `illus:loaded` | champs et image de l'illustration | `src/ui/illustration.ts` |
| `perf:mesure` | `src/core/perf.ts` | « Mesures de performance » |
| `ui:<nom>` | `src/core/port.ts` | module propriétaire de la fonction (`onUi`) |

### 3.4. Décisions d'architecture en vigueur

| Décision | Raison | Conséquence |
| :--- | :--- | :--- |
| Aucun serveur | Coût nul, vie privée, hébergement statique | Toute IA est externe (prompt et collage) ; tout état vit dans le navigateur |
| Un seul chemin de composition (`composeInto`) | Aperçu = export (E3) | Aperçu, vignettes, Variantes, export et Worker appellent la même fonction |
| Rendu en Canvas 2D par du code, pas de moteur de scène | Rendu identique au pixel près, vérifiable par images de référence | Chaque élément est dessiné par une fonction ; la scène est déclarative au niveau des entrées seulement |
| Gabarits en données | Ajouter un gabarit sans toucher au code | Le code lit des **traits**, jamais le nom d'un gabarit (vérifié sous Node) |
| Schéma Valibot unique | Types, défauts, bornes et validation au même endroit | Un champ ajouté au schéma est lu, validé et migré sans autre liste |
| Preact autour de l'affiche seulement | Interface déclarative sans toucher au rendu | `src/render` n'a aucune dépendance d'interface |
| Chargement à la demande | Budget de démarrage figé (E19) | Illustration, code QR, « Décrire en mots » sont des morceaux `import()` précachés |
| Navigateur de test figé (image Docker Playwright) | Comparaison au pixel près reproductible | Changer de version de Playwright = une PR qui régénère les références |

---

## 4. Modèle de données

### 4.1. Document d'affiche (PosterDoc v2)

Source unique : le schéma Valibot `PosterDocSchema` (`src/core/doc/schema.ts`, `SCHEMA_VERSION = 2`) porte types, valeurs par défaut, bornes et listes ; le type `PosterDoc` s'en déduit. Les valeurs enregistrées sont en **anglais kebab-case** ; les libellés affichés, en français.

| Partie | Contenu | Commun à une Série |
| :--- | :--- | :--- |
| `kind` | `map`, `illustration`, `map-illustration` | Oui |
| `places` | centre, zoom, repère, date du repère, deuxième lieu, lieux supplémentaires (5 au plus, nom, date), numérotation, liaison et son style (`linkStyle` : forme droit/arc, pointillés, couleur, épaisseur), itinéraire (`route` : `name`, `pts`, `show`, `mode` `gpx` ou `drawn`, `smooth`, `wpts`), prompt d'itinéraire, date et fuseau du ciel | Non |
| `texts` | titre, sous-titre, dédicace, noms, date, légendes des deux lieux, coordonnées saisies | Non |
| `style` | gabarit, thème, 12 couleurs, marge, épaisseurs, calques, papier, plis, effets, halo, ornements, repère, itinéraire, ciel | Oui |
| `style.typography` | polices, lignes affichées, tailles, format des coordonnées, dédicace sur deux lignes, ordre des lignes, `illusText` (style, couleurs, positions, présentations, plaques, par type d'affiche) | Oui |
| `illustration` | cadrage, retouches, image `{ref, name, w, h}` (référence seulement), prompt, composition `mix` | Image : non |
| `qr` | `content` (300 car.), `kind` (`url`, `text`), `caption` (60), `pos`, `free` (`null` ou `{x, y}`), `size` (20 à 50 mm), `color` | Non (« Appliquer à toute la Série ») |
| `wave` | `bars` (une lettre base64url par barre, niveau 0 à 63 ; vide : aucune onde), `n` (40, 60, 80 ou 120), `style` (`bars`, `line`, `circle`), `pos` (emplacements du code QR, `under-qr`, `beside-qr`), `free`, `size` (20 à 120 mm), `color`, `caption` (60) | Non (propre à l'affiche) |
| `output` | format, orientation, type de fichier, renfort pour l'impression (`boost` : `none`, `light`, `medium`, `strong`) | Oui |

* **Lecture indulgente** (`parseLenient`, `src/core/doc/lenient.ts`) : un champ invalide retrouve sa valeur par défaut ; un élément de liste invalide est écarté ; rien n'est corrigé en silence dans une réponse d'IA (§ 8.3).
* **Migrations** (`src/core/doc/migrations/`) : `MIGRATIONS[n]` passe de la version n à n + 1 (0 : état nu d'avant l'enveloppe ; 1 : v1 → v2 avec tables de correspondance exhaustives). **Ajouter un champ** avec sa valeur par défaut n'exige pas de migration ; **renommer, déplacer ou changer une valeur enregistrée** en exige une.
* **Moteur cartographique** : état de session (`ui.engine`), jamais dans le document.

**Lumière, Présentoir et vidéo : aucun champ nouveau, aucune migration.** La lumière, le Présentoir et la vidéo se déduisent du document existant : les masques et la variante nuit sont **dérivés** (`nightDoc`, `src/render/night.ts`, copie dont seules les couleurs changent), jamais enregistrés. Le **lien Présentoir** réutilise le lien `#a=` tel quel : `#view=gift&a=<données>` (paramètres dans n'importe quel ordre, `giftData` / `giftUrl`, `src/features/share.ts`) ; `a` passe par `decodeShare` puis `parseDoc`, comme pour tout lien (limites de taille, flux de décompression borné). `view=gift` ne change que l'affichage.

### 4.2. Séries

`src/core/doc/series.ts` : `Series = {id, name, shared: {kind, style, output, mix}, items: [{id, places, texts, illustration?, qr?}], order}`. `posterOf(series, itemId)` recompose une affiche ; `splitPoster` répartit l'affiche ouverte entre style commun et affiche. 12 affiches par Série, 20 Séries au plus. Export de la Série en ZIP (`src/core/zip.ts`, `src/features/series-export.ts`).

### 4.3. Stockage

Base IndexedDB **`city-map-studio`**, `DB_VERSION = 6` (`src/storage/db.ts` ; v6 : magasins `maps` et `mapblobs`, cartes hors ligne, § ci-dessous). Tout accès est protégé : sans stockage (navigation privée, quota), l'application fonctionne sans mémoire.

**Cartes hors ligne.** `src/core/offline/` (pur) : mathématique des tuiles, écriture et lecture **PMTiles v3** (identifiants de Hilbert, répertoires varint, gzip, répertoires-feuilles au-delà de 16 Ko), extraction OpenMapTiles → **GeoJSON** (propriétés de type OSM + `omt_layer` / `omt_class`, bloc `cms_map`), import GeoJSON → éléments, téléchargeur de tuiles (4 requêtes parallèles, reprises, annulation, plafonds 50 Mo / 200 Mo / 6 000 tuiles). `src/storage/offline-maps.ts` : magasins `maps` (fiche, noms de lieux compris) et `mapblobs` (`<id>:objects` / `<id>:tiles`), repli en mémoire sans IndexedDB. `src/map/offline-source.ts` (démarrage, minimal) : la source `omt` pointe vers OpenFreeMap ou, si une archive est active (`cms:offlinePack`), vers le protocole `cmsmap://<id>/{z}/{x}/{y}` (lecture : `offline-protocol.ts`, à la demande ; aucune requête réseau). `src/map/offline-extract.ts` lit les tuiles chargées (`querySourceFeatures`, fenêtres au zoom 14). Interface : `src/ui/offline-host.tsx` (démarrage) et `offline-panel.tsx` (à la demande), logique `src/features/offline-maps.ts`.

**Mode et recherche hors ligne.** `src/ui/mode.ts` : le mode (`En ligne` / `Hors ligne · carte gardée` / `Hors ligne · fichier`) se déduit de l'état (`engineView`, `packView` dans `src/core/ui-signals.ts`) ; un seul choix pour la carte et la recherche ; passer en ligne demande l'accord une fois (`needConsent`). `src/core/offline/places.ts` (pur) : noms de lieux d'une carte (300 au plus, lus dans le GeoJSON, le JSON OSM ou le .osm à l'enregistrement et à l'import), `matchLocal`. `src/features/offline-search.ts` (à la demande) : `searchLocal`, `coverageOf`. `src/ui/panel-search.ts` : hors ligne, `search` interroge les cartes gardées ou des coordonnées ; `searchOnline` = « Chercher en ligne ». `src/ui/offline-hint.ts` : bandeau « Passer en ligne » hors de la zone gardée. **Budgets de poids relevés au minimum** (démarrage 266 Ko gz, 718 Ko bruts, total 4 110 Ko) : décision à valider par le propriétaire. Tests : `tests/node/offline-maps.test.ts`, parcours 62 et 63.

**Données de l'appareil.** `src/core/device-data/backup.ts` (pur) : catégories (`posters`, `series`, `recipes`, `images`, `maps`, `prefs` ; l'historique d'une Série, clé `series:<id>`, suit les Séries) et fichier de sauvegarde `.cmsbak` : `CMSBACKUP1\n` + longueur de l'en-tête (4 octets) + en-tête JSON (`entries` {magasin, clé, valeur JSON où un fichier binaire est `{"$blob": rang}`}, `blobs` {taille, type}, `prefs`) + fichiers bout à bout ; le fichier est assemblé à partir des Blob (cartes et images jamais copiées en mémoire) ; lecture validée (signature, tailles, magasins connus, préférences `cms:` seulement). `src/storage/device-data.ts` : `measure`, `exportBackup`, `restoreBackup` (écrase les identifiants présents, ne supprime rien), `clearData` ; la page est rechargée après restauration ou effacement. Interface : `src/ui/device-host.tsx` (démarrage) et `device-data.tsx` (à la demande). Test : `tests/e2e/64-donnees-de-l-appareil.spec.ts`.

| Magasin | Clé | Valeur | Bornes |
| :--- | :--- | :--- | :--- |
| `documents` | identifiant d'affiche (`crypto.randomUUID()`) | `{id, name, savedAt, updatedAt, deletedAt?, thumbnail?, doc, savedDoc?}` : `savedDoc` = version enregistrée de référence (Enregistrer, Abandonner les modifications), `deletedAt` = affiche à la corbeille | 100 affiches nommées ; corbeille 30 jours, hors limite (`purgeExpired` au démarrage) |
| `history` | identifiant d'affiche ou `series:<id>` | `{id, cur, past, future}` (copies JSON) | 50 étapes, 2 Mo par affiche |
| `images` | empreinte SHA-256 de l'image | image ré-encodée en WebP 95 % | images orphelines nettoyées |
| `series` | identifiant de Série | `Series` | 20 Séries |
| `recipes` | identifiant de recette | `{id, name, updatedAt, thumb, recipe}` (`recipe` = `{kind, style, output}`, jamais de lieu, texte, code QR, onde ni image) | 30 recettes |
| `maps`, `mapblobs` | identifiant de carte ; `<id>:objects` ou `<id>:tiles` | fiche de la carte (noms de lieux compris) ; fichiers GeoJSON et PMTiles | plafonds de l'enregistrement (50 Mo / 200 Mo / 6 000 tuiles) |

`localStorage` ne garde que des **préférences de l'appareil**, préfixées `cms:` (`src/core/prefs.ts`) : `currentId` (affiche en cours), `consent`, `welcomed`, `wiki`, `uiScale` (taille du texte de l'interface), `uiTheme` (thème de l'interface, absent pour Sombre), `safeZone`, `places`, `more:<étape>` et `fold:<section>` (groupes dépliés), `themeOpen`, `inspire:tab` (onglet de « Inspirez-moi »), `cmdRecent` (5 dernières commandes de la palette, identifiants du registre des réglages), `hint:cmdk` et `hint:compare` (aides déjà montrées), `perf:reports` et `perf:parcours` (essais), `legacy` (empreinte de la reprise des données d'avant 2.0.0), `debug`. Aucune de ces clés n'est dans le document : les ajouter ne demande aucune migration. Les clés `cityMapStudio.*` et la base `cityMapStudio` appartiennent à la version classique publiée sur la même origine : **jamais lues ni écrites**.

### 4.4. Échanges

| Canal | Format | Bornes et contrôles |
| :--- | :--- | :--- |
| Lien partagé | `#a=` + état compressé (`deflate-raw`, base64url ; préfixe `z`, ou `j` sans compression) ; sans moteur ni image | 64 Ko dans l'adresse, 512 Ko décompressé ; itinéraire simplifié à 400 points (Douglas-Peucker) puis omis si cela ne suffit pas ; `parseDoc`, étape d'historique annulable |
| Fichier d'affiche | `{format: "city-map-studio/configuration", version: 4, app, id, name, savedAt, updatedAt, thumb?, state, images?}` ; plusieurs affiches : `{format: "city-map-studio/sauvegardes", version: 4, saves: [{id, name, savedAt, updatedAt, thumb?, state}], images?}` ; relu en versions 1 à 4 (sans identifiant : reconnu par le nom). Import : `classify` compare chaque affiche à Mes affiches (même identifiant : identique, plus récente, plus ancienne, différente ; même nom ; nouvelle) et un choix par affiche (Ajouter, Remplacer, Garder les deux, Ignorer, Ouvrir sans enregistrer) est appliqué par `applyPlan` ; un fichier d'une affiche nouvelle s'applique directement (étape annulable) | 1 Mo (16 Mo pour plusieurs affiches) ; avec images 60 Mo et 400 Mo, 50 images de 40 Mo au plus, ré-encodées ; empreinte de 64 caractères hexadécimaux ; jamais d'écrasement d'une image existante ; noms tronqués à 80 caractères |

---

## 5. Rendu de l'affiche

### 5.1. Principe

* `composeInto(ctx, {doc, W, H, maps, osm, ui})` (`src/render/compose.ts`) est le **seul chemin de composition** : cartes déjà rendues (MapLibre) ou vecteurs du moteur Fichier, puis l'affiche (`drawPoster`, passes `under` et `over`), puis le papier.
* **Aperçu en trois couches** : canevas du dessous (papier, illustration), conteneur de carte (MapLibre ou canevas vectoriel, découpé par `clip-path` selon la forme du gabarit, même tracé `shapeD` qu'à l'export), canevas du dessus (fondu, filets, repères, textes, attribution). À l'export, tout est recomposé à pleine résolution, jamais agrandi depuis l'aperçu.
* Canevas de l'aperçu à la densité de l'écran (3 au plus), réalloués seulement quand leur taille change.
* **Journal d'emprises** (`src/render/layout-journal.ts`) : pendant la passe `over`, chaque élément dessiné inscrit `{key, kind, bbox, section}` ; l'inspecteur, la zone de sécurité, l'accessibilité de l'aperçu, le choix d'un texte à écrire et les guides magnétiques le lisent. Il ne dessine rien.
* **Guides magnétiques** : `snapTargets(journal, zone)` (`src/core/snap.ts`, pur) rend les lignes d'aimantation en fractions de l'affiche (centre de l'affiche et de la zone, marges du gabarit, zone de sécurité, bords et centres des autres éléments, axe vertical du repère) ; `snapBox` accroche les bords ou le centre d'un bloc à 6 px d'écran. Une seule source, à la place des seuils écrits en dur (axes du centre à 2 %).

### 5.2. Géométrie

**Projection unique** Web Mercator, tuiles de 512 px, zoom de référence $Z$ défini pour un cadre de $W_{\text{ref}} = 800$ px. Pour un cadre de largeur $w$ :

$$S = 512 \cdot 2^{Z} \cdot \frac{w}{800} \qquad x(\lambda) = x_0 + \frac{w}{2} + S \cdot \frac{\lambda - \lambda_c}{360} \qquad y(\phi) = y_0 + \frac{h}{2} - \frac{S}{2\pi}\left[\mathcal{M}(\phi) - \mathcal{M}(\phi_c)\right]$$

avec $\mathcal{M}(\phi) = \ln\tan\left(\frac{\pi}{4} + \frac{\phi\,\pi}{360}\right)$. Côté MapLibre, zoom effectif $= Z + \log_2(w_{\text{css}}/800)$ : le cadrage est identique sur téléphone, sur ordinateur et à l'export.

**Orientation** : `places.bearing` (et `place2.bearing`), de −180 à 180°, direction de la boussole placée en haut (convention MapLibre : 90 = l'est en haut). Le décalage $(x - x_0 - w/2,\; y - y_0 - h/2)$ ci-dessus est tourné de $-\beta$ autour du centre du cadre (`rot`, inverse `unrot`, `src/core/geo/geo.ts`) : `project`, `unproject`, donc repères, liaisons, itinéraire, halo, code QR et onde suivent sans autre changement ; `viewBounds` rend l'emprise du cadre tourné (`rotExtent`). Moteur Fichier : `drawVectors` tourne le canevas autour du centre du cadre et trace nord en haut sur l'emprise tournée (élagage compris). Moteur GPU : la carte interactive reçoit `bearing` (gestes de rotation toujours désactivés : l'orientation se règle au curseur) ; un rendu hors écran (`renderMaplibreOffscreen`) trace nord en haut sur l'emprise tournée, à la même échelle (`renderUpright`, tuilage compris), puis tourne l'image dans le cadre. Les gestes de déplacement (glisser, flèches, deux doigts du tracé manuel) passent par `unrot` : la carte suit le doigt. Ornements : la rose des vents tourne vers le vrai nord, l'échelle est inchangée ; les graduations gardent leurs lignes, tournées, sans valeurs au bord (elles supposent le nord en haut). 0° : affiche d'avant au pixel près, aucune migration.

**DMS** : $d = \lfloor |D| \rfloor$, $m = \lfloor (|D|-d)\cdot 60 \rfloor$, $s$ arrondi au dixième ; retenue si $s = 60$ ou $m = 60$. Exemple (Blois) : 47° 35′ 10.0″ N, 1° 20′ 09.2″ E.

**Saisie des coordonnées** (`parseCoords`) : décimal à point ou à virgule ; DMS ou DM avec hémisphère N/S/E/W/O en préfixe ou suffixe ; liens Google Maps et OpenStreetMap. Refus explicites : aucun nombre, nombre de valeurs incohérent, hémisphère manquant ou dupliqué, minutes ou secondes ≥ 60, latitude hors ±85°, longitude hors ±180°.

**Hiérarchie des tracés** : épaisseur = base × ($w$/800) × $M_{\text{trait}}$ × $M_{\text{famille}}$ × $f(Z)$, $f(Z) = \text{clamp}(2^{0{,}5(Z-14)}, 0{,}5, 2)$, $M_{\text{trait}} \in [0{,}5 ; 2{,}5]$, $M_{\text{famille}} \in [0{,}25 ; 3]$.

**Hiérarchie des voies** : `style.trace` (`major`, `minor`, `path`, `density`, `cap`), lu par `tracedRoads` et `capJoin` (`src/render/trace.ts`, pur), partagés par les deux moteurs (`drawVectors`, `buildStyle`) : aperçu et export identiques. Familles : grands axes (`motorway`, `trunk`, `primary`, `secondary`), rues de quartier (`tertiary`, `minor`, `service`), chemins (`path`, `track`). Densités : `full` (toutes), `streets` (sans chemins), `main` (sans chemins ni desserte), `essential` (sans chemins, desserte ni rues résidentielles) ; une classe retirée n'a plus de couche MapLibre. Bout du trait : `round` (rond/rond), `square` (carré/angle vif), `butt` (plat/biseau), appliqué aux rues seulement (eau, lueur et voies ferrées gardent le leur). Valeurs par défaut (× 1, `full`, `round`) : tracé d'avant au pixel près, aucune migration.

**Réglages par calque** : `style.layerTone` (`water`, `parks`, `buildings`, `rail`, de 0,15 à 1) et deux effets de tracé, `waterOutline` et `parkOutline`. `src/render/layer-paint.ts` (pur) : `treatmentOf` lit le traitement d'un calque dans les effets (le contour l'emporte, puis hachures ou pointillés, sinon aplat) et `treatmentPatch` l'y écrit : le sélecteur « Traitement » des Calques et les interrupteurs des Effets restent d'accord sans état propre. `layerColors` mêle la couleur de chaque calque à la terre selon son intensité (`mix(land, couleur, intensité)`), pour les deux moteurs (`drawVectors`, `buildStyle`) : aperçu et export identiques. Contours : un trait le long des bords au lieu de l'aplat (eau : encre de l'eau assombrie, `WATER_OUTLINE_W` ; parcs : `PARK_OUTLINE_W`) ; côté GPU, des couches `line` remplacent les `fill`. Notes dépendantes (`conflicts.ts`) : hachures de l'eau sans effet avec l'eau en contour, parcs hachurés sans effet avec les parcs en contour, parcs en contour sans effet si les parcs sont masqués. Valeurs par défaut (100 %, sans contour) : affiche d'avant au pixel près, aucune migration. L'ordre des calques reste fixe (lot suivant).

**Ponts, tunnels et calques du lot 4** : `style.trace.bridges` (booléen) et `style.trace.tunnels` (`faded`, `dashed`, `hidden`) ; `style.layers.transit`, `nature`, `ferry` (masqués par défaut) et leur intensité dans `style.layerTone`. **Données** : `parseOsm` range `railway=subway|tram|light_rail|monorail` dans `transit` (tunnels marqués), `natural=wetland` et `landuse=farmland|orchard|vineyard|farmyard|allotments` dans `nature` (chemins et multipolygones), `route=ferry` dans `ferries`, et marque `bridge` sur les rues ; côté GPU, les classes OpenMapTiles `transit` et `ferry` de `transportation`, `farmland` et `wetland` de `landcover`, et l'attribut `brunnel`. **Tracé** (`drawVectors`, `buildStyle`, mêmes constantes de `vectors.ts`) : nature sous les parcs, à la teinte des parcs fondue dans la terre (`NATURE_MIX`) ; ferries en tirets à l'encre de l'eau, au-dessus de l'eau ; métro et tramway en trait plein à l'encre de la teinte des voies ferrées (`extraColors`) ; tunnels estompés (opacité 0,4, rendu d'avant), en tirets (`TUNNEL_DASH`) ou retirés, pour les rues, le métro et le tramway (et la lueur) ; ponts soulignés : après toutes les rues, un filet d'encre, un jour à la couleur de la terre puis la chaussée (`BRIDGE_GAP`, `BRIDGE_EDGE`), y compris en trait crayon. Côté GPU, les couches supplémentaires (`…-tunnel`, `bridge-case-…`, `bridge-gap-…`, `road-bridge-…`) n'existent qu'avec le réglage : le style par défaut est inchangé. Le masque « lumières » suit les tunnels masqués. Valeurs par défaut : affiche d'avant au pixel près, aucune migration.

**Ombres portées des bâtiments** : effet `style.effects.shadows` et réglages `style.shadow` (`dir` : direction de l'ombre, 0 = vers le nord, sens horaire, 135 par défaut ; `length` : × la hauteur, soleil à 45° pour × 1). `src/render/shadows.ts` (pur) : hauteur d'un bâtiment OSM (`height`, sinon `building:levels` × 3 m, sinon 6 m ; côté GPU, `render_height` des tuiles OpenMapTiles), cinq tranches de hauteur à hauteur représentative, mètres → pixels ($h \cdot S / (40\,075\,017 \cos \varphi)$, $S$ = `worldSize`, qui est aussi la taille du monde de MapLibre au zoom de la carte). L'ombre est l'emprise balayée vers son bout : `SHADOW_STEPS` copies décalées, à la teinte de la terre assombrie (`SHADOW_SHADE`), sous les bâtiments et les rues. Moteur Fichier : emprises regroupées par tranche dans le cache des tracés (`vecPaths`). Moteur GPU : une couche `fill` par tranche et par pas (filtre sur `render_height`), `fill-translate` en interpolation exponentielle de base 2 sur le zoom de la carte (exacte à tout zoom, carte interactive et exports), ancrée à la carte (une carte tournée garde l'ombre géographique). Note dépendante : sans effet si le calque Bâtiments est masqué. Effet coupé par défaut : aucune migration.

**Trame en demi-teinte** : effet `style.effects.halftone` et réglages `style.halftone` (`from` : `edges` ou `marker` ; `size` : × le pas de base ; `reach` : étendue, %). `src/render/halftone.ts` : `halftoneAt` (pure) donne la progression de la dissolution en un point, de 0 (carte intacte) à 1 (papier plein), adoucie (*smoothstep*) : depuis les bords, sur une bande de `reach` % du petit côté du cadre ; autour du repère, au-delà d'un disque intact de 0,8 × `reach` % de la largeur. `drawHalftone` pose une trame à 45° (pas `HT_CELL` × `size` pour un cadre de 800 px) de disques à la couleur du papier, de rayon proportionnel à la progression jusqu'à se rejoindre (`HT_FULL`), en un seul tracé rempli. Surcouche de la passe « over » (comme le halo du souvenir), sous le découpage de la carte : même dessin avec les deux moteurs, à l'aperçu et à l'export, y compris sur les affiches mixtes (carte et illustration). Effet coupé par défaut : aucune migration.

**Aquarelle** : effet `style.effects.watercolor`, sur l'eau et les parcs en aplat (traitement « Aplat » ; l'eau, pas avec le riso). Trois éléments, mêmes constantes dans les deux moteurs (`vectors.ts`) : lavis en deux passes à l'opacité `WASH_ALPHA`, la seconde décalée de `WASH_OFF` × k (le chevauchement fonce, le débord reste pâle : bords irréguliers) ; auréole, trait le long des bords à l'encre de la teinte (`AURA_INK`, `AURA_W`, `AURA_ALPHA`) ; granulation, motif `grain` de `patTile` (grain de pigment semé par un générateur pseudo-aléatoire à graine fixe, fond transparent, pas `FX_GRAIN`). Moteur GPU : quatre couches par source (`<id>`, `<id>-wash` avec `fill-translate`, `<id>-aura`, `<id>-grain` avec `fill-pattern`, motif créé à la demande par `styleimagemissing`). Masque d'eau de la lumière : opacité du lavis retirée (masque plein), couches du lavis écartées. Note dépendante : sans effet quand ni l'eau ni les parcs ne sont en aplat, correctif visant la cause (contour, hachures ou riso). Effet coupé par défaut : aucune migration.

**Ligne de côte** : `style.coast` = `{width: 0…3, double}` (0 = sans trait). Trait le long des rives de l'eau en aplat, à l'encre de la teinte de l'eau (`COAST_INK`), épaisseur `width` × `COAST_W` × k ; double trait : sous l'aplat, un filet d'encre et un jour à la couleur de la terre (`COAST_GAP`), d'où un second filet côté rive. Rien avec l'eau en contour ni le riso. Moteur GPU : couches `coast-outer` et `coast-gap` sous `water`, `coast` au-dessus, n'existant qu'avec le réglage. Défaut sans trait : affiche d'avant au pixel près, aucune migration.

**Ordre des calques** : `style.layerOrder`, liste des groupes `LAYER_ORDER` (`parks`, `water`, `buildings`, `rail`, `roads`) du dessous vers le dessus ; lue indulgemment par `fullOrder` (doublons écartés, inconnus retirés, manquants remis à leur rang d'origine). Chaque groupe garde ses calques liés : nature avec les parcs ; ligne de côte et ferries avec l'eau ; ombres avec les bâtiments ; métro et tramway avec les voies ferrées ; lueur, ponts et quartier en relief avec les rues. Le fond, les lignes d'eau et la plaque riso restent hors de l'ordre (dessous pour les premiers, dessus pour la plaque). Moteur Fichier : `drawUpright` range le dessin de chaque groupe dans une fonction et les appelle dans l'ordre. Moteur GPU : `buildStyle` note le début de chaque groupe dans la liste des couches puis recolle les tranches dans l'ordre. Panneau : liste du dessus vers le dessous, glisser-déposer à la souris, flèches « Monter » et « Descendre » au clavier et au toucher (le focus suit), lien « Ordre d'origine ». Défaut : ordre d'avant, affiche identique au pixel près, aucune migration.

**Carte GPU interactive au zoom de l'affiche** : la carte interactive est dessinée dans un cadre de largeur de référence (`REF_W` px CSS, hauteur au rapport du cadre), au zoom même du document (`places.zoom`), puis réduite par `transform: scale(largeur du cadre / REF_W)` ; sa densité de pixels est compensée (`pixelRatio` = `ui.dpr` × échelle) : le canvas WebGL garde la définition de l'écran. Elle charge ainsi les tuiles du même niveau que l'export, la vue figée du second lieu et le rendu net de la loupe de « Voir l'affiche seule » (même généralisation des tuiles : bâtiments, petites rues, contours), et reçoit le même style (`buildStyle` à l'échelle 1, motifs à la densité de la carte). Auparavant, elle était dessinée à la taille du cadre au zoom `places.zoom + log2(largeur / REF_W)` (environ 1,5 niveau plus bas sur mobile) : des tuiles moins détaillées, d'où une allure qui changeait au zoom plein écran et des tirages calculés sur une autre carte. MapLibre (≥ 2) tient compte de l'échelle CSS pour les gestes (`DOM.getScale`). `src/map/live-extras.ts` (`mlFrame`, `mlPixelRatio`).

**Tirages** : `style.print` (`none`, `cyanotype`, `neon`, `lino`, `intaglio`). Une fonction de pixels unique, `printTone` (`src/render/print-tone.ts`), appliquée à la carte déjà dessinée, avant repères, textes et ornements : même rendu avec les deux moteurs. Export et vignettes (`composeInto`) : carte rendue à part, retaillée, posée au pixel près dans la découpe (aucun rééchantillonnage) ; jamais dans les masques d'export. Aperçu du moteur Fichier : canvas de la carte retaillé après `drawVectors`. Vignettes de Mes affiches, des recettes, des gabarits et des ambiances : même chemin (`drawToned`, `src/render/compose.ts`). Carte GPU interactive : à chaque image (`render`), copie du canvas WebGL dans un canvas `.tone-live` posé dessus, retaillée par la même fonction ; masqué sans tirage. Le tirage ne change pas le style MapLibre (`setStyle` ne redessinerait rien) : `mlRestyle` demande toujours une nouvelle image (`triggerRepaint`). Mesures relatives à la largeur de la carte (`REF_W`). **Cyanotype** : luminance inversée entre bleu de Prusse et papier bleuté (palette propre). **Néon** : fond de nuit, intensité = foncé du trait, teinte du froid (rues pâles) au chaud (grands axes), lueur par flou en boîte séparable. **Linogravure** : seuil `LINO_CUT` à l'encre des textes sur le papier, traits épaissis (maximum glissant), entailles ondulées au papier dans le cœur des aplats (minimum glissant). **Taille-douce** : tailles horizontales au pas `INTAGLIO_PITCH`, d'autant plus épaisses que le ton est foncé ; chaque ligne de pixels reçoit sa part exacte de la taille (bords adoucis) : même part d'encre à toute taille, sans moiré. Défaut `none` : aucune migration.

**Noms sur la carte** : `style.mapLabels` = `{quarters, water, streets, size}` (coupés par défaut). Forme commune `MapLabel` (`src/render/map-labels.ts`) : genre, nom, points [lon, lat] (un point ou une ligne), rang. Sources : moteur Fichier, `labelsFromOsm` dans `parseOsm` (`place=*` retenus, `waterway=river|canal`, plans d'eau nommés au centre, rues nommées ; `name:fr` préféré) ; moteur GPU, `labelsFromTiles` (couches OpenMapTiles `place`, `water_name`, `transportation_name`), relus sur la carte interactive à chaque `idle` et quand le réglage change (`src/map/live-extras.ts`), et pour l'export et la vue figée du second lieu par une carte hors écran couvrant le cadre (`mlLabels`, emprise tournée comprise), transmis au Worker. Un seul tracé, `drawMapLabels`, sur la passe « over » (sous les repères), dans la police de l'affiche : lieux en capitales espacées pour les plus importants, eau en italique le long du cours (avant le centre du plan d'eau), rues le long du plus long tronçon presque droit, jamais à l'envers ; détourage à la couleur de la terre ; placement glouton par genre puis par rang, boîtes tournées sans chevauchement (axes séparateurs), repère dégagé, un nom une seule fois, plafond par genre. Avec un tirage, l'encre et le détourage des noms passent par la même fonction de pixels. Un ui.mapLabels par lieu (`UiState`).

**Débord du cadre** : `style.overflow` = `{water, reach, marker}` (coupé par défaut, portée 8 % de la largeur du cadre). `src/render/overflow.ts` : cadre agrandi de d px de chaque côté, bords entiers qui contiennent le cadre (`overflowExt`), même centre et même échelle (`overflowView` : zoom − log2(largeur agrandie / largeur du cadre)). Source de l'eau : moteur Fichier, masque d'eau des vecteurs (`overflowFromVectors`, calculé dans `composeInto` à l'aperçu comme à l'export) ; moteur GPU, carte hors écran en masque d'eau (`renderMaplibreOffscreen(..., {mask: 'water'})`, 300 ms après le dernier changement, cache par moteur, cadre, vue, portée et données), converti en alpha (`maskToAlpha`) et transmis au Worker en `ImageBitmap`. Un seul tracé, `drawOverflow`, sur la passe « over » sous les filets et les textes : couleur de l'eau passée par le tirage, alpha × smoothstep(1 − distance au cadre / d), intérieur retiré par la découpe de la carte. `overflow.marker` : repères dessinés sans `clipMap`. Affiches mixtes : même tracé dans `drawMix`, sur l'illustration ou le papier, sauf carte en fondu ou en perspective. Effacement mesuré depuis la forme réelle de la carte (`shapeDist` : transformée en distance à deux passes sur le masque de la forme, voisins à 1 et √2), et non depuis le rectangle qui l'entoure. Non traité : masques d'export.

**Perspective** : `places.pitch` (0 à 45°, 0 par défaut ; aussi sur la vue du second lieu, échangée avec elle). Caméra de MapLibre : champ vertical de 36,87° (`_fov` = 0,6435), caméra à 1,5 × la hauteur du cadre de son centre ; le plan bascule autour de l'horizontale du centre. `tilt` / `untilt` (`geo.ts`) passent d'un décalage à plat (après l'orientation) à l'écran et retour ; `project` et `unproject` les appliquent : repères, noms, itinéraires et clics suivent. `viewBounds` lit les données sur l'emprise à plat (`tiltExtent`, plus haute vers le haut). Rendu (`src/render/tilt.ts`) : carte à plat sur un canevas agrandi à la même échelle (`tiltPlan`, vue recentrée `flatView`, orientation comprise), puis bascule ligne à ligne (`tiltWarp` : chaque ligne de l'écran prend la bande de la carte à plat qui lui correspond, réduite autour de l'axe), exacte pour une caméra sans roulis. Moteur Fichier : `drawVectors` à la résolution du dessin ; export du moteur GPU : `renderMaplibreOffscreen` → `renderTilted` (rendu à plat, découpé en tuiles au-delà de la taille maximale WebGL comme avant) ; carte interactive : `pitch` natif de MapLibre (même caméra, vérifiée point à point contre `map.project`), gestes d'inclinaison toujours coupés. Non traité : débord de l'eau (coupé en perspective), graduations (tracées à plat). L'oracle de la mise en page a été régénéré : la vue gagne le champ `pitch: 0`, rien d'autre (vérifié en retirant le champ : empreintes identiques).

**Ornements** : `style.ornaments` gagne `compassStyle` (`marine` par défaut : la rose d'origine ; `old`, `minimal`, `star`), `neatline`, `cartouche` et `legend` (coupés par défaut : affiches de référence inchangées). `src/render/ornaments-more.ts`, appelé par `drawOrnaments` (sous la découpe de la carte, sous les repères ; vue principale pour la légende, le cartouche et la rose). Bordure graduée (`drawNeatline`) : cases alternées d'une subdivision du pas des graduations (pas rond en minutes d'arc ; quart ou cinquième), valeurs aux pas ronds sur plaque de papier, refusée sur une forme, une carte tournée ou en perspective ; avec les graduations, leurs repères au bord cèdent la place. Cartouche (`cartoucheBox`, `drawOldCartouche`) : titre (ou sous-titre) et coordonnées du repère. Légende (`legendRows`) : eau, parcs, nature, bâtiments, rues, voies ferrées, métro et tramway, ferries, selon `style.layers`, couleurs des calques intensité comprise. Un coin par ornement (rose en haut à droite, légende en haut à gauche, échelle en bas à gauche, cartouche en bas à droite), positions propres au cercle, au cœur et à l'arche.

**Ville la nuit** : `style.effects.night`. `src/render/night-city.ts` : palette fixe `CITY_NIGHT` (terre, eau, parcs, bâtiments, voies ferrées sombres ; grands axes `#ffc061`, rues de quartier `#d8933f`, chemins `#7a5a34` ; encre des noms claire) et `mapColors()` (palette de nuit ou couleurs du thème), lue par tout ce qui peint la carte : `drawVectors` (et `fxInk`, qui éclaircit au lieu d'assombrir sur une terre sombre), `buildStyle` (fond, couches, encres du métro et du ferry), fond de la carte (affiche, affiches mixtes, tirage, aperçu), noms sur la carte, légende, débord de l'eau. Réverbères : les passes de la lueur (`GLOW`) sous les rues, dont la largeur suit celle de chaque classe. Le papier, les textes, le cadre et le repère gardent le thème. Distinct de la variante nuit d'un thème (`night.ts`, masque « jour et nuit » de la Lumière sur l'affiche).

**Ondes de distance** : `style.rings` (`on`, `count` 1 à 6, `labels`, `dash`, et, avec défaut sans migration : `mode` `auto` | `fixed` | `growing` | `walk` | `custom`, `step`, `start`, `walk`, `dists`, `lblPos` `top` | `arc` | `angle`, `lblAngle`, `color` (comme les zones : `ZONE_INKS`, « custom » lit `ink`), `ink`, `width`, `fade` `out` | `flat` | `in`, `fill` `none` | `tint` | `alt`, `accent`). `src/render/rings.ts` : `ringSpecs` donne les ondes (rayon et texte) selon le mode : automatique (`ringStep` choisit dans `NICE_M` le plus grand pas dont `count` ondes tiennent dans 85 % (`RINGS_REACH`) de la demi-dimension la plus courte du cadre), pas fixe (`RING_STEPS`), progressif (le double à chaque onde depuis `RING_STARTS`), temps de marche (`RING_WALK_KMH` = 5 km/h, texte « 10 min ») ou distances saisies (`dists`, 1 à 6, triées et sans doublon ; `parseDistances` lit « 300 m 1 km 2,5 km », sans unité : moins de 20 en km, sinon en m) ; `ringPath` et `ringPoint` donnent les points d'un cercle géographique (96 points à distance fixe du repère, le premier au nord) projetés par `project`, donc justes avec l'orientation et la perspective ; `drawRings` trace le remplissage (teinte dégradée ou anneaux alternés), puis les traits à la couleur choisie (`personalInk` : celle du repère par défaut) (épaisseur `width`, profil d'opacité `ringAlpha`, onde `accent` pleine et deux fois plus épaisse, les autres plus discrètes), puis les distances sur un liseré de la couleur de la terre : au nord, à un angle libre ou le long de l'arc (`arcPositions` place chaque lettre sur la courbe projetée, le texte reste à l'endroit quelle que soit l'orientation de la carte). Une onde plus grande que le cadre est tracée et coupée par la carte ; `ringsClipped` en prévient le panneau (`src/ui/rings-panel.tsx`, section « Ondes de distance » : espacement d'abord, sous-groupes repliés « Étiquettes » et « Style des ondes »). Appel dans `drawMarkers` pour le repère principal, sous le repère et dans la découpe de la carte (même quand le repère déborde) : même passe du dessus pour les deux moteurs et les affiches mixtes.

**Loupe sur le repère** : `style.loupe` = `{on, zoom 1,5 à 6, size 18 à 45, pos}` (coupée par défaut). `src/render/loupe.ts` : `loupeGeom` (géométrie pure, testée sous Node) donne le médaillon (rayon R = petit côté × size / 200, coin `auto` le plus éloigné du repère, diagonale intérieure pour une carte en forme), le petit cercle r = R / zoom autour du repère et la vue du médaillon (même centre et même orientation, à plat, zoom + log2(zoom × largeur du cadre / 2R)). Image : moteur Fichier, `loupeFromVectors` (vecteurs de la vue du médaillon, puis `finishMap`) calculée dans `composeInto` ; moteur GPU, `renderMaplibreOffscreen` dans `prepareCompose` (export, Worker en `ImageBitmap` transféré puis fermé) et, à l'aperçu, rendu hors écran 300 ms après le dernier changement, en cache par clé (`loupeSource`). Un seul tracé, `drawLoupe`, sur la passe « over » après les repères, dans la découpe de la carte : filet et petit cercle, anneau au papier, image découpée en disque (terre seule sans image, vignettes), repère au centre, double cerclage. Un `ui.loupe` par composition (`UiState`).

**Jeux de textes** : `src/features/text-sets.ts` (chargé à la demande avec `src/ui/text-sets.tsx`) enregistre les 8 textes du document (`SET_FIELDS`) dans `localStorage` (clé `cms:textSets`, 30 jeux au plus, relus champ par champ et bornés à 300 caractères) ; `applySet` les pose en une étape d'historique (un texte non vide rend sa ligne visible). Fichier `.txt` : lignes « Nom : valeur » (`toTxt` / `parseTxt`, noms comparés sans accents ni casse, `#` = commentaire, 64 Ko au plus). L'histoire « Mes textes seuls » est `applyOwnTexts` (`src/features/presets.ts`), hors du catalogue `STORIES` : elle vide les textes égaux aux exemples (`DEFAULT_DOC.texts` et ceux des histoires) et masque leur ligne.

**Typographie par texte** : `style.typography.type` (identifiant du style typographique, `src/content/typo-types.ts`, données pures ; `DUOS` de `config.ts` en est dérivé : les styles sans effet), `.all` (réglage commun à tous les textes) et `.lines` (écarts par texte, clés `E.TEXT_STYLE_KEYS` : title, subtitle, coords, dedication, names, date, legend). Un réglage (`LineStyle`) a des champs facultatifs sans défaut : `font`, `weight` (400 | 700), `italic`, `color`, `alpha`, `shadow` `{color, dx, dy, blur}` et `stroke` `{color, w}` (décalages, flou et épaisseur en centièmes de la taille des lettres ; `null` : aucun). Absent, un champ hérite : `lineFx(key)` (`src/render/poster-text.ts`) fusionne `all` puis `lines[key]` ; `fontKey` / `fontOf` / `fontStr` en tiennent compte (la mesure et le dessin voient la même police), `textFx.styled` les applique par-dessus le style du mode illustré (`drawText` : ombre floue par l'ombre native du canevas, opacité par `globalAlpha` ; `drawRun` applique le même style à chaque morceau). Sans écart, `lineFx` renvoie `undefined` : rendu d'origine, affiches de référence inchangées. Les polices d'un écart sont chargées par `loadFonts.used`. Panneau : `src/ui/text-styles.tsx` (chargé à la demande), dans **Textes** (les types sont dans le groupe Typographie des réglages de l'allure, avec les duos ; sous-groupes de Textes : Réglage par texte, Modes illustrés).

**Cadre de la carte** : `style.cardFrame` = `{line, width 0,4 à 4, gap 0,3 à 3, color auto | #hex, shadow, fade 0 à 30}` ; `line` `auto` (défaut) laisse le gabarit dessiner ses filets (`traits.frame`, contour `ring`), sinon `src/render/card-frame.ts` dessine le trait choisi autour de chaque carte (`strokeShape`, suit la forme) et remplace ceux du gabarit. Le fondu est une couche de papier (canevas alpha mémorisé par taille, silhouette rentrée puis floutée par l'ombre native du canevas) posée sur la carte comme le fondu du gabarit Fondu : même rendu à l'aperçu (carte GPU dessous) et à l'export. L'ombre portée est tracée hors de la carte seulement (découpe `evenodd`). Géométrie en unités U. Pas de cadre réglable en modes illustrés (composition propre).

**Loupe libre** : `style.loupe.pos` gagne `free` et `style.loupe.free` `{x, y}` (centre en fraction de la carte, `null` par défaut) ; `loupeGeom` le ramène dans la carte (`clampLoupe` : bords d'un cadre droit, disque d'une forme). L'aperçu inscrit le médaillon au journal d'emprises (genre `loupe`, section `place.loupe`) et `loupeSeen` ; en Modifier, le choix `loupe` de la sélection contextuelle (`src/ui/edit-intent.ts`) rend active la zone de prise `#hit-loupe` (`src/ui/loupe-hit.ts` : glisser, flèches, Origine), sur le modèle de la frise et de l'onde.

**Couleur en dégradé** : `style.effects.gradient`. `src/render/marker-fade.ts` : `markerFade` mêle chaque pixel de la carte à la teinte du repère de même luminance (`tintOf`, 72 %) près du repère et le passe au gris de même luminance au loin, en smoothstep de 0,8 à 2,6 × `focusRadius`. `finishMap` enchaîne dégradé puis tirage : un seul chemin pour l'export et les vignettes (`drawToned`, qui reçoit la vue), l'aperçu du moteur Fichier (`finishCanvas`) et la carte GPU interactive (`toneLive`, `mapFinishOn`). Le curseur du rayon et le déplacement du repère redessinent la carte quand l'effet est actif.

**Halo de forme libre** : `style.halo.shape` (`circle`, `heart`, `drawn`) et `places.haloPts` (contour [lat, lon], vide ou 3 à `OUTLINE_MAX` = 160 points). `drawHalo` (`src/render/poster-ornaments.ts`) garde le dégradé radial d'origine pour le cercle (pixels identiques) ; cœur et tracé : voile en `HALO_STEPS` = 28 remplissages pair-impair, la forme agrandie jusqu'à `HALO_GROW` = 2,4 autour de son centre, opacité `haloAlpha(t)`. `haloShape` : cœur paramétrique autour du repère, ou contour tracé projeté par `project` (il suit cadrage, orientation et perspective).

**Calques personnels** : `places.zones` (3 au plus, `{pts, name}`) et `places.notes` (12 au plus, `{kind: 'arrow' | 'word', a, b?, text ≤ 40}`), filtrés à la relecture (flèche sans pointe, mot sans texte écartés) ; `style.zoneStyle` (`color`, `alpha` 0,1 à 0,8, `outline`) et `style.noteStyle` (`color`, `size` 0,6 à 2). `src/render/personal-layers.ts` : `drawZones` (aplat translucide et contour, après la trame) et `drawNotes` (après les ornements : flèche en courbe du second degré, pointe ≤ 40 % de la longueur, liseré à la couleur de la terre ; mot en Courgette, légèrement penché, détouré), dans la découpe de la carte, pour l'affiche et les affiches mixtes. Saisie : `src/ui/sketch.ts`, chargé au premier usage, zone de prise posée sur la carte en Modification (la carte inerte), contour simplifié (Douglas-Peucker, `simplifyTo`), tout enregistré en latitudes et longitudes. Quartier choisi par son nom : `geocoder.outline` (Nominatim, `polygon_geojson=1`, `polygon_threshold=0,0002`, à la demande et après `needConsent()`, même débit et même cache que la recherche), `outlineOf` garde l'anneau extérieur du plus grand polygone. Police Courgette chargée seulement avec un mot (`loadFonts.used`).

**Mes ajouts** : `places.zones[]` et `places.notes[]` portent des réglages propres facultatifs (`color`, `alpha`, `outline`, `treatment` ∈ `ZONE_TREATMENTS` (aplat, hachures, contour), `label` (nom écrit au centre) pour une zone ; `color`, `size` pour une note ; `hidden` pour les deux), lus par `own()` (valibot `fallback` : un champ absent ou invalide vaut `undefined`, l'élément reste). `zoneLook` et `noteLook` (`src/render/personal-layers.ts`) résolvent le style effectif : réglage propre, sinon `style.zoneStyle` / `style.noteStyle` (les anciennes affiches se lisent sans migration). Un ajout `hidden` est gardé dans le document et ignoré par `drawZones` / `drawNotes` (aperçu, export, Worker, vidéo). Panneau : `PersonalLayers` (`src/ui/look-personal.tsx`), liste unique, sélection en signal de session (`src/ui/personal-select.ts`, jamais enregistrée) ; retouche sur la carte `src/ui/personal-edit.ts` (zone de prise `#hit-personal`, poignées, un geste = un `update`, Suppr, flèches du clavier), chargée à la demande, ouverte par « Retoucher sur la carte » (la Modification replie le panneau sur mobile, d'où le bouton explicite). Couleur dédiée : `color: 'custom'` + `ink` (hex) ; flèche : `width`, `dash` (plein, tirets, pointillé), `head` (ouverte, pleine, sans), `curve` (courbe, droite), tous facultatifs et tolérants. La retouche s'ouvre aussi sans sélection (`Choisir sur la carte`) ; l'inspection de l'affiche (`src/ui/inspector.tsx`) s'efface pendant la retouche (`editActive`), faute de quoi elle ouvrait son menu contextuel et reprenait le focus. Le groupe **Calques** (sous-groupes `fold-layers-adds` en tête, `fold-layers-map`, `fold-layers-order`) est un `Fold` du premier niveau de l'allure (`fold-look-layers`, emplacement `#look-layers-root`, section `look.layers` en `group: 'Calques'`), hors de `#more-look`. Budgets de poids relevés : feuille 50 → 52 Ko bruts, 11 → 12 compressés, site 3 000 → 3 050 Ko.

| Classe | OSM / OpenMapTiles | Base (px) | Couleur |
| :--- | :--- | :--- | :--- |
| Sentiers | footway, path, cycleway, steps, track, pedestrian | 0,45 | Chemins |
| Service | service | 0,55 | Rues secondaires |
| Desserte | residential, living_street, unclassified | 0,9 | Rues secondaires |
| Tertiaire | tertiary | 1,3 | Rues secondaires |
| Secondaire | secondary | 1,8 | Rues principales |
| Primaire | primary | 2,4 | Rues principales |
| Voie express | trunk | 2,8 | Rues principales |
| Autoroute | motorway | 3,2 | Rues principales |
| Voie ferrée | railway=rail | 0,8, pointillés | Voies ferrées |
| Cours d'eau | river / canal / stream | 3 / 2 / 0,8 × $M_{\text{eau}}$ | Eau |

Les `*_link` suivent leur axe. **Empilement** : terre → parcs → eau → bâtiments → voies ferrées → routes (des sentiers aux autoroutes) → [dessus] fondu → halo → repères → filets → textes → code QR → attribution.

### 5.3. Gabarits déclaratifs

Un gabarit = un fichier de **données pures** `src/content/layouts/<id>.ts` + une ligne dans le registre `index.ts`. Les 5 compositions Carte + illustration (Médaillon, Vignette, Haut / bas, Côte à côte, Fondu) suivent le même modèle (`src/content/compositions/`).

* **Zones par orientation** : suite d'entrées évaluées dans l'ordre écrit : variables, zones (`map`, `sky`, `box`, `text`, `title`, `aux.<nom>`), listes (`rects`, `labels`).
* **Expressions en texte** (`src/render/layout-expr.ts`, pur) : nombres (`0.36U` = `0.36*U`), `+ − * / ( )`, `min`, `max`, comparaisons, `&& || !`, `c ? a : b`. Variables : `U` (petit côté), `W`, `H`, `m` (marge), `land`, `ex`, `shape`, `pos`, `split`, et toute zone déjà calculée (`map.y`). Évaluation de gauche à droite, une opération à la fois.
* **Traits** : `family` (`map`, `two-places`, `sky`), `ring`, `frame`, `rows`, `only`, `order`, `fade`, `letters`, `noSubtitle`, `fixedOrder`, `arc` ; un dessin hors combinaison de traits passe par `paint` (`souvenir`, `duo`, `postcard`, `frieze`) ; `frieze` (trait) marque le gabarit dont le contenu est la liste des lieux (jamais proposé par Variantes ni Décrire en mots).
* **Emplacements du code QR** : `qr: QrSlot[]` par gabarit (`qrCorners('map')` : coins de la carte).
* **Tailles en `U`** : un texte garde sa taille physique quels que soient le format et l'orientation. Paysage : carte à gauche, colonne de texte à droite.

### 5.4. Typographie

* Texte tracé **graphème par graphème** (`Intl.Segmenter`, repli NFC), largeurs en cache par police.
* 14 familles (`FONTS` ; Bodoni, Italiana et Mono retirées : `normDoc` les remplace par Playfair, Marcellus et Jost ; Satisfy, Bangers et Courgette ajoutées ; Satisfy est sous Apache 2.0, les autres sous SIL OFL), `src/content/config.ts`), chacune avec un coefficient de corps et une graisse ; 7 duos titre / texte. **Police manuscrite** : jamais en capitales, espacée ni penchée ; réservée aux lignes d'émotion.
* Taille : curseur par ligne (30 à 250 %) × curseur global (40 à 200 %), mémorisés par gabarit (`style.typography.textScaleBy`). Un bloc trop long est réduit pour tenir ; au-delà de 10 % de réduction, l'interface le signale (`noteFit`).
* **Dédicace sur deux lignes** (`dedWrap`) : en Auto, dès qu'une seule ligne serait réduite de plus de 20 % ; coupure qui minimise la plus longue ligne (`splitBalanced`) ; la carte cède la hauteur nécessaire dans les gabarits qui en dépendent.
* **Style des textes commun aux trois types** (`illusText`) : valeurs `auto` résolues par `textStyle()` (police choisie en Carte, Vintage dans les modes illustrés ; ombre couleur papier dans les modes illustrés). Encre des plaques : couleur des lettres si contraste ≥ 4,5:1 sur le fond, sinon couleur Texte du thème.
* **Positions** : dans le gabarit (défaut), 9 positions, ou libre (centre du bloc en fraction de la zone, identique à tout format). Une seule fonction `textLayout` sert au rendu, aux zones de prise, à l'aimantation et au prompt.

### 5.5. Couleurs, thèmes, papier, effets

* **12 variables de couleur** : papier, terre, eau, parcs, bâtiments, rues principales, rues secondaires, chemins, voies ferrées, texte, filets, repère. Le catalogue (16 thèmes, 13 ambiances, repères, papiers) est dans `src/content/config.ts` ; sa cohérence est vérifiée sous Node.
* **Contrôle de contraste à l'impression** : rues principales / terre < 3, texte / papier < 4,5, repère / carte < 1,8 → avertissement.
* **Couleurs d'après une image** : image réduite sur l'appareil (80 px), 6 couleurs par k-moyennes à départ déterministe (quantiles de luminance), versions claire et sombre.
* **Papier** : textures générées (bruit à graine fixe, base 1 240 px agrandie), fusion `multiply` sur papier clair, `screen` sur papier sombre ; plis de carte dépliée en option. Même grain à l'aperçu et à l'export.
* **Effets** (mesures pour un cadre de 800 px, mises à l'échelle) — chacun rendu de la même façon par les deux moteurs :

| Effet | Moteur GPU | Moteur Fichier |
| :--- | :--- | :--- |
| Eau hachurée, parcs hachurés, bâtiments pointillés | motif `fill-pattern` créé à la demande (`styleimagemissing`, identifiant qui décrit le motif) | motif de canevas `createPattern` à la même échelle |
| Bâtiments en contour | trait de 0,35 × l'épaisseur de référence | idem |
| Trait crayon | deux couches décalées par classe (`line-translate`) | deux tracés décalés |
| Lueur | trois couches `line-blur` | trois traits larges et pâles |
| Lignes d'eau gravées | 5 couches `line-gap-width` autour de l'eau | traits larges alternés encre / terre |
| Surimpression riso | couches `*-translate` à 90 % (approché : pas de mode de fusion) | fusion `multiply` / `screen` à 90 % |
| Halo du souvenir | dessiné dans la couche du dessus | idem |
| Quartier en relief | couches filtrées par `within` (polygone de 64 côtés) | rues retracées dans un disque de découpe |

* **Finitions** (couche du dessus, identiques pour les deux moteurs) : dorure (dégradé métallique tiré de chaque couleur), échelle graphique, rose des vents, graduations ; gabarit **Lettres** (titre découpé en `destination-out` dans un voile couleur papier).

### 5.6. Ciel

Disque des étoiles au-dessus du repère, à la date et à l'heure locales choisies. Données : 2 851 étoiles de magnitude ≤ 5,5 et 150 tracés de constellations (J2000), Voie lactée en 5 niveaux (24 Ko, chargée si l'option est cochée).
* Temps sidéral moyen de Greenwich, angle horaire, hauteur et azimut ; précession négligée (< 0,5° sur des décennies). Contrôle : la Polaire est à une hauteur égale à la latitude, à 1° près.
* Projection stéréographique centrée sur le zénith, nord en haut, est à gauche.
* Lune : position et phase approchées (terme principal de chaque série, précision ~1°). Planètes : éléments képlériens moyens du JPL (1800–2050), équation de Kepler par Newton.

### 5.7. Moteur Fichier : cache des tracés

`vecPaths` construit, pour une taille de monde $S$, des `Path2D` en pixels « monde » relatifs au centre des données ; un déplacement n'est qu'une translation. Surfaces : un tracé par objet (`evenodd`) ; classes nombreuses regroupées par carreau de 256 px, seuls les carreaux visibles sont tracés. Cache rattaché aux données (`WeakMap`) et à $S$, trois tailles au plus (aperçu, seconde vue, export). Rendu identique au tracé direct, au pixel près.

### 5.8. Illustrations et compositions

* **L'application ne génère pas d'image** : elle rédige le prompt (§ 8.1), l'utilisateur importe l'image (fichier, glisser-déposer, collage ; PNG, JPEG, WebP ; 40 Mo et 64 px au moins).
* L'image est décodée puis **ré-encodée** (WebP 95 %), rangée dans IndexedDB sous son empreinte SHA-256 ; le document ne garde que la référence. Une image introuvable est signalée « à importer ».
* **Qualité d'impression** : ppp effectifs par format sur la zone réellement occupée ; bonne ≥ 200, juste ≥ 140 (10 × 15 : 300 / 200). « Agrandir ×2 » à l'export seulement.
* Compositions Carte + illustration : la carte et l'image sont deux calques cadrés séparément ; la composition fixe zones, formes et prompt.

### 5.9. Code QR

* **Contenu** (`src/core/qr-model.ts`, pur) : lien `https:` analysé (`http:`, `javascript:`, `data:`, sans schéma : refusés) ou message libre ; 300 caractères au plus. Un contenu refusé n'est jamais corrigé : rien n'est dessiné.
* **Encodage** : correction d'erreur M, version et masque automatiques.
* **Dessin** (`src/render/poster-qr.ts`) : carré classique ; à l'export, modules en pixels entiers et jamais plus petits que la taille demandée ; marge de 4 modules couleur papier ; encre = couleur choisie si contraste ≥ 4,5:1, sinon noir (ou blanc sur papier très sombre). Dessiné **après** le papier : ni dorure, ni texture, ni transparence. Lisibilité : module ≥ 0,5 mm, bloc ≤ 40 % du petit côté. Chaque export est décodé en test par un lecteur indépendant (`jsqr`).
* **Placement** : `auto` = premier emplacement du gabarit qui ne couvre ni repère ni texte ; position libre = centre en fraction de l'affiche, toujours à plus de 5 mm du bord (`QR_SAFE_MM`), que la zone de sécurité soit affichée ou non.

---

### 5.10. Tracé manuel

`places.route` reçoit deux champs avec défaut : `mode` (`gpx` ou `drawn`) et `smooth` (aucune migration). Les points restent des `[lat, lon]` : le tracé survit au format et à l'orientation. `drawRoute` (`src/render/poster-marker.ts`) projette les points en pixels puis, en « Lissé », convertit la polyligne en courbes de Bézier cubiques par Catmull-Rom **centripète** (α = 0,5, `catmullRomToBezier`, `src/core/route-draw.ts` : passe par chaque point, sans boucle ni dépassement) ; aucune poignée n'est stockée. `simplify` (Douglas-Peucker) est partagé par l'import GPX et par le lien. Un tracé dessiné compte 400 points au plus (`DRAWN_MAX`). L'interface (`src/ui/route-draw.ts`) est un module chargé à la demande, activé par la commande « Dessiner le tracé à la main » (Le lieu › Itinéraire), qui ouvre Modifier sur le choix « Tracé » (`edit-intent.ts`) ; « Terminer » (`#draw-done`) rend le choix « Carte » : une zone de prise `#hit-draw` couvre la carte (rendue inerte par CSS) ; un doigt sur un point (rayon 22 px) le saisit, l'appui long immobile (600 ms) le retire, un doigt ailleurs cadre la carte ou, sans mouvement, ajoute un point ; deux doigts pincent. Un seul point reste un brouillon local (le schéma exige deux points). L'inspecteur ne traite pas les touchers de ce choix. Un doigt posé hors d'un point ne cadre **pas** la carte (le tracé ne doit pas entraîner les repères) : « Carte » ou deux doigts cadrent. La barre du tracé règle l'apparence (`style.routeStyle` : couleur, épaisseur, pointillés, comme dans le panneau Lieu). **Frise** (gabarit Frise) : choix « Frise » de Modifier (`src/ui/frieze-hit.ts`), position `style.friezeShift` et largeur `style.friezeScale` (30 à 100 %), style `style.friezeStyle` (`axis`, `dashed`, `cards`, `minimal`), rangées dans l'affiche par `friezeZone`, `src/render/poster-frieze.ts`) ; les boutons du choix et de la mini-barre du texte (A−, A+, Position) sont créés par script, le balisage de la page tenant son budget.

**Menu contextuel** (`src/ui/context-menu.ts`) : en Modifier, un toucher sur un élément du journal ouvre « Régler » (champ du panneau) et « Déplacer » (le choix de Modifier qui déplace cet élément : Code QR, Onde, Illustration, Frise ; « Cadrer » pour la carte, « Placer le repère » pour le repère) ; la frise y ajoute largeur et style. Les textes gardent leur mini-barre.

### 5.11. Recettes de style

Une recette est un sous-ensemble de ce qu'une Série partage (§ 4.2) : `{kind, style, output}` (`RecipeSchema`, `src/core/doc/recipe.ts`). **Frontière style / données personnelles** portée par le schéma : `places`, `texts`, `qr`, `wave` (onde, § 5.12) et `illustration` n'y figurent pas ; `style.typography.illusText` (positions libres `free`, `ffree` comprises) en fait partie, ainsi que `output.format`. `tests/node/recipe.test.ts` vérifie qu'une affiche pleine de lieux, textes, code QR, image et onde ne laisse aucune de ces valeurs dans la recette, le fichier et l'écart du lien. Lecture indulgente (`parseRecipe`, comme un lien). **Lien `#s=`** : `recipeDiff` ne garde que les champs qui diffèrent des valeurs par défaut du schéma, puis `deflate-raw` et base64url comme `#a=` (mêmes bornes) ; aucun service de lien court. **Fichier** `.cms-style.json` : `{format: "city-map-studio/style", version: 1, name, style, kind, output}`. **Stockage** : magasin IndexedDB `recipes` (`DB_VERSION = 5`, 30 recettes ; § 4.3), vignette JPEG ~140 px rendue sur l'affiche de Blois par défaut (`lendDoc`, `recipeThumb`, `src/features/recipes.ts`). **Application** : `applyRecipe` puis `applyConfig` : une étape d'historique ; `noteChange` arme « Comparer » (le format peut changer). Le panneau (`src/ui/recipes-panel.tsx`) et `src/features/recipes.ts` forment un morceau chargé à la demande (hôte : `src/ui/recipes-fold.tsx`) ; `#s=` et le fichier `.cms-style.json` déposé dans « Ouvrir un fichier d'affiche » les chargent aussi.

### 5.12. Onde sonore

**Chaîne** (`src/features/wave-audio.ts`, `src/core/wave.ts`) : un **MP3 seulement** (WAV, M4A… refusés, message qui dit quoi faire ; la signature ID3 ou de trame est vérifiée, pas seulement l'extension) est lu dans l'appareil, décodé par `OfflineAudioContext(1, 1, 8000).decodeAudioData` (le navigateur le rééchantillonne à 8 kHz), ramené en mono, puis : enveloppe de 300 points pour la frise de choix, extrait de 1 à 30 s, `reduceRms` en N blocs, échelle en décibels (plancher −48 dB, normalisée sur le maximum de l'extrait, 64 niveaux), une lettre par barre (`encodeBars`). **Seule la chaîne de lettres entre dans le document** (`wave.bars`, `n` caractères : 80 barres = 80 octets) ; fichier et échantillons sont oubliés à la fermeture (le signal de l'extrait reste en mémoire pendant l'édition du début et de la durée). Limites : 40 Mo, 10 min. Aucun envoi réseau (testé).
**Rendu** (`src/render/poster-wave.ts`, chargé à la demande par `wave-hook.ts` ; le Worker d'export l'embarque) : pur, dessiné dans la passe `over` (et la passe `all` de l'export), donc avec la dorure, **avant** le code QR ; inscrit au journal d'emprises (`wave`) : inspecteur, zone de sécurité, guides magnétiques, Modifier › « Onde » (`src/ui/wave-hit.ts`, sur le modèle de `qr-hit.ts`). Trois styles : barres arrondies, ligne symétrique, cercle (autour du disque de la carte du gabarit Médaillon, autonome ailleurs). Placement : emplacements du gabarit (ceux du code QR), « sous le code QR » et « à côté du code QR » (bloc « Son et souvenir »), position libre ; l'automatique évite repère, cartouche, texte et code.
**Barres jamais plus fines que 0,3 mm** (`waveCount`, `src/core/wave-geom.ts`) : le nombre de barres tracées est réduit au plus grand choix permis qui tient ; le panneau l'annonce. Aucune migration : champ avec valeurs par défaut ; l'onde est propre à chaque affiche (Série : conservée par affiche, jamais partagée ; absente des recettes). **Pas de bibliothèque** : Douglas-Peucker, Catmull-Rom centripète et réduction RMS sont courts (≈ 60 lignes chacun), testés sur signaux synthétiques (`tests/node/wave.test.ts`) ; une dépendance de plus pèserait davantage au démarrage et ne ferait rien de plus.
**Performance** : « Onde prête » (`onde-prete`) ≤ 2 s sur l'Appareil S2x pour un MP3 de 3 min (§ 12.1).

### 5.13. Masques d'effet, lumière et vidéo en boucle

**Masques (socle de la lumière).** `composeInto` reçoit un **mode `mask`** (`'foil' | 'water' | 'lights'`, `src/render/compose.ts`) : **même chemin de composition**, donc mêmes emprises au pixel près (E3) ; il n'existe aucune copie de `composeInto`. Le mode passe le contexte dans `maskedCtx` (`src/render/mask.ts`, un `Proxy`) : tout `fillStyle` / `strokeStyle` est ramené à noir **sauf** la sentinelle `MASK_ON` que `paint()` (`src/render/poster-paint.ts`) renvoie à la place du dégradé doré ; `drawImage` est ignoré, donc papier (le papier n'est pas appliqué), texture, illustrations et images n'entrent pas dans le masque. Limite : les éléments dessinés d'abord sur un canevas intermédiaire puis posés par `drawImage` (veine du gabarit Lettres) n'entrent pas dans la dorure ; ils sont couverts par les références.

| Masque | Ce qui est blanc | Moteur Fichier | Moteur GPU |
| :--- | :--- | :--- | :--- |
| Dorure (`foil`) | encre au dégradé doré : textes, filets, repères ; disponible même sans le réglage « Dorure » de l'affiche (reflet sur l'encre) | `paint()` | `paint()` (la carte reste noire) |
| Eau (`water`) | surfaces et cours d'eau | `drawVectors(…, 'water')` : mêmes tracés que l'affiche | style MapLibre de masque (`src/render/mask-style.ts`, pur : couches `water` et `waterway` en blanc, fond noir, motifs retirés) |
| Lumières de la ville (`lights`) | bâtiments et rues | idem, `'lights'` | idem : `building` et `road-*` |
| Jour et nuit | deux rendus : le thème et sa variante nuit (`nightColors` : fond sombre teinté du papier, rues claires `#E2E8F0`, repère et filets conservés s'ils se voient ; un thème sombre reste tel quel) | `composeInto` sur `nightDoc` | cartes rendues avec les couleurs de la nuit (`buildStyle(…, colors)`) |

`renderMaplibreOffscreen(w, h, view, {mask, colors})` rend la carte avec le style demandé ; même file d'attente GPU que l'export. **Oracle** : `tests/browser/masks.test.ts` (noir et blanc, aucune couleur, emprise identique, dorure là où l'affiche a de l'encre, eau = couleur d'eau de l'affiche, lumières distinctes de l'eau, aucune image dans le masque d'une illustration) ; références pixel par gabarit doré et par effet dans `tests/browser/refs-masks/`, **à produire dans l'image Docker de la CI** (`npm run test:refs:docker`) puis à relire dans la pull request. **Calque de dorure à chaud** (PNG ou PDF noir et blanc) : **non livré** (question ouverte de la revue non tranchée en sa faveur).

**Lumière à l'écran (palier WebGL retenu à la maquette).** `src/view/light-layers.ts` rend, à la taille de l'écran (1 500 px de haut au plus, densité 2 au plus), l'affiche, sa variante nuit et les masques demandés, et en tire `packMasks` (R dorure, G eau, B lumières : une texture). `src/view/light-gl.ts` : un quad, quatre textures (affiche, nuit, masques, hauteur du papier : R relief, G phase de scintillement, tuile de 256 px à graine fixe), éclairage Blinn-Phong sur la normale tirée du relief du papier ; la dorure ne reflète que dans son masque, l'eau déforme l'image et reflète dans le sien, les lumières de la ville scintillent (plus vives la nuit), le jour et la nuit se fondent par un curseur. **Cumul libre** : un interrupteur par effet (la maquette valide « tous combinés » à 60 i/s sur l'Appareil S2x). **Repli palier 1** (`src/view/light-css.ts`) si WebGL manque, si le contexte est perdu (`webglcontextlost`) ou avec `?lumiere=css` : l'affiche, la nuit en fondu d'opacité, un reflet `radial-gradient` en `mix-blend-mode` limité au masque par `mask-image` (masques convertis en alpha), le grain du papier en `overlay`. **Commandes** (`src/view/light-input.ts`, calcul pur `posFromTilt` dans `src/core/light.ts`) : pointeur sur ordinateur ; `DeviceOrientationEvent` sur téléphone (iPhone : `requestPermission()` dans le geste du bouton « Activer l'effet de lumière », HTTPS exigé par Safari ; recalibrage) ; glisser le doigt sans autorisation. **`prefers-reduced-motion`** : image fixe (lumière à sa position de repos, aucune boucle d'animation, aucun capteur). La fenêtre « Lumière sur l'affiche » (`#btn-light`, étape L'objet › Aperçu) et le Présentoir partagent `mountStage` / `lightControls` (`src/view/light-stage.ts`) ; le tout est un morceau `import()` précaché. La mesure de fluidité réutilise le budget « geste » (`perf.watchFrames`, 95e centile ≤ 20 ms).

**Présentoir.** `#view=gift&a=…` : `boot()` (`src/app/main.ts`) **remplace** le démarrage de l'atelier par `runGift` (`src/features/gift.ts`, morceau à la demande) : ni `loadStorage`, ni interface, ni enregistrement, donc **aucune lecture ni écriture d'IndexedDB** ; l'atelier (`#app`) est `inert`. Écran « Une affiche vous attend », bouton **« Découvrir »** qui annonce le chargement de la carte depuis OpenFreeMap et **vaut accord réseau** (`acceptConsent`) ; avant ce clic, aucune requête. Aucun lien vers l'atelier : le destinataire ne voit que l'affiche. Seules les affiches de carte sont offertes (illustrations et moteur Fichier : écran explicatif). Le lien ne déclenche ni export ni téléchargement. Test e2e (`tests/e2e/31-lumiere-presentoir-video.spec.ts`) : navigateur neuf, aucune base IndexedDB, aucun téléchargement, aucune connexion avant « Découvrir ».

**Vidéo en boucle.** MP4 H.264 **seulement** (aucun WebM). `src/features/video-loop.ts` : composition de l'affiche par le chemin de l'export (illustration comprise), rendu des images en WebGL hors écran (`src/view/video-gl.ts`), **WebCodecs `VideoEncoder`** (profil Main niveau 4.0, `avc1.4d0028`, 3 Mbit/s, 30 i/s, une image clé par seconde) dans un conteneur MP4 par **mp4-muxer 5.2.2 (MIT)**, images calculées une à une, plus vite que le temps réel. Repli **`MediaRecorder` en MP4** (temps réel, 4 s) ; sinon la raison est affichée et l'image fixe proposée. Contenu : un rayon de lumière balaie l'affiche en 4 s avec une inclinaison 3D de ±6° ; **boucle sans couture** (`loopParams`, `src/core/light.ts`) : tout est périodique, le rayon entre et sort hors cadre, l'image 0 et l'image N sont identiques ; fond mur clair, mur sombre ou papier kraft ; 1080 × 1350 (4:5) et 1080 × 1920 (story). **Choix de la bibliothèque** : mp4-muxer (MIT, même licence que l'application, `lib/LICENSE-mp4-muxer.txt`) contre Mediabunny (MPL-2.0, maintenue) : mp4-muxer est figée (`npm` la déclare « supersedée par Mediabunny »), mais minuscule, d'API stable pour l'usage (H.264 seul) et sans obligation de licence ; **poids mesuré** : morceau de la vidéo (muxer, encodeur, rendu) **38 Ko bruts, 12,5 Ko compressés**, hors démarrage. Migration vers Mediabunny possible sans changer le format. Aucun domaine de plus dans `connect-src` ; tout est calculé sur l'appareil.

## 6. Moteurs cartographiques

| Moteur | Source | Atouts | Limites |
| :--- | :--- | :--- | :--- |
| **Vectoriel GPU** (défaut) | MapLibre + tuiles OpenFreeMap | Monde entier, mers et côtes, fluide sur mobile | Exige accord et réseau ; généralisation des tuiles aux faibles zooms |
| **Fichier** | `.osm` XML, JSON OSM (`elements`), GeoJSON | Aucun réseau ; géométrie OSM brute | Fichier à obtenir soi-même (~1,5 km de côté via openstreetmap.org/export) ; trait de côte marin non traité ; carte gardée dans « Mes cartes hors ligne » (§ 4.3) mais non rechargée automatiquement au démarrage |

* **Chargement de MapLibre** (`src/map/maplibre-loader.ts`) : depuis `lib/` seulement, 12 s au plus, une seule promesse à la fois, version vérifiée (`ML_VERSION`).
* **Surveillance** : sans tuile reçue en 15 s, bandeau « Carte indisponible → Diagnostiquer ».
* **Style interactif** : épaisseurs suivant le zoom par expressions MapLibre (aucune reconstruction pendant un geste) ; style reconstruit seulement si un réglage ou la largeur change.
* **WebGL** : contexte perdu affiché et export refusé pendant ce temps ; rendus hors écran en file (`gpuQueue`, un contexte à la fois, 45 s au plus) ; carte libérée après 30 s en moteur Fichier.
* **Diagnostic** : teste la bibliothèque, OpenFreeMap et Nominatim (`/status`, avec repli `no-cors` pour distinguer « joignable mais illisible » de « bloqué ») et recommande un moteur.

---

## 7. Export

### 7.1. Formats et résolution

300 DPI si le canevas tient dans `CANVAS_MAX_PX` (16,7 Mpx sur iPhone, iPad et Android ; 40 Mpx ailleurs), sinon la plus haute résolution qui tient, par pas de 10 DPI, annoncée à l'utilisateur. Carte WebGL limitée à `glMax` (4 096 px au plus) : au-delà, rendu **en tuiles** avec recouvrement de 8 px.

| Format | Rapport | Ordinateur | iPhone, iPad, Android |
| :--- | :--- | :--- | :--- |
| A4 | √2 | 2480 × 3508 px, 300 DPI | identique |
| A3 | √2 | 3508 × 4961 px, 300 DPI | 3391 × 4795 px, 290 DPI |
| 50 × 70 cm | 7/5 | 5315 × 7441 px, 270 DPI | 3346 × 4685 px, 170 DPI |
| 10 × 15 cm | 3/2 | 1181 × 1772 px, 300 DPI | identique |

### 7.2. Chaîne d'export

1. Préalables : accord réseau (moteur GPU), données importées (moteur Fichier), image présente (modes illustrés), contexte WebGL disponible ; sinon refus avec message.
2. Polices chargées et vérifiées (`document.fonts.check`) ; police de secours signalée.
3. Cartes MapLibre rendues hors écran (`pixelRatio` = largeur du cadre / 800, attente de `idle`), transférées en `ImageBitmap`.
4. **Worker** (`src/render/worker.ts`, si Worker module et `OffscreenCanvas` disponibles) : composition, papier, renfort pour l'impression (§ 7.2.1), encodage ; sinon le même code sur la page.
5. **PNG** avec chunk `pHYs` (résolution réelle) ; **PDF** écrit sans bibliothèque (`pdfFromJpeg` : une page à la taille d'impression, image JPEG 0,95, `MediaBox` et `TrimBox`, titre UTF-16).
6. Téléchargement, partage natif sur mobile, ou appui long sur l'aperçu du résultat. Noms : `affiche-<type>-<ville>[-<format>]-<dpi>dpi.<ext>`.

#### 7.2.1. Renfort pour l'impression

`output.boost` (`none` par défaut ; `light`, `medium`, `strong`) : retouche finale de l'image composée, pour l'impression maison sur papier glacé où
une affiche claire sort délavée. Fonction de pixels pure `boostCanvas` (`src/render/print-boost.ts`), appelée par `composeInto` après le papier et **avant**
le code QR (`paintQrAfterPaper`), seulement quand l'appelant passe `boost` : l'export (Worker : `job.doc.output.boost` ; repli page : `composeForExport` et
`composePoster`) le fait, jamais l'aperçu, les vignettes, le mur ni la vidéo. Ni mode masque, ni PNG différent pour « Aucun » : l'export reste identique à
celui d'avant (test en navigateur, pixel pour pixel). Pas de migration : le champ se complète par sa valeur par défaut.

1. **Mesure** (une lecture par bandes de 64 lignes, un pixel sur 3 : mémoire bornée à toute taille) : histogramme de luminance, et somme des canaux par
   niveau (couleur moyenne du papier).
2. **Courbe** (`curveOf`) : points noir et blanc = percentiles 0,5 % et 99,5 %, ramenés vers 0 et 1 selon la part d'étirement du niveau (noir plafonné à 0,2 ;
   intervalle jamais sous 0,5) ; gamma par canal, puis saturation autour de la luminance. Niveaux : `light` γ 1,25 · sat 1,08 · étirement 0,5 ; `medium` 1,55 ·
   1,15 · 0,8 ; `strong` 1,75 · 1,2 · 1. Le blanc reste blanc ; une image qui n'a ni vrai noir ni vrai blanc (image voilée) est d'abord étirée.
3. **Papier teinté** : si au moins 15 % des pixels sont dans les 0,03 sous le haut de l'histogramme et que ce haut est sous 0,985, c'est un papier (crème, kraft :
   8 des 16 thèmes ; 4 ont un papier blanc, 4 un papier sombre). Chaque canal du papier devient son propre blanc d'entrée et de sortie, et les tons plus clairs que lui ne sont pas touchés : le papier garde
   sa teinte (écart de 3 niveaux au plus, dû à la saturation seule).
4. **Affiche sombre** : l'effet est nul sous une luminosité médiane de 0,3, entier au-dessus de 0,6 (progressif entre les deux) ; les 4 thèmes sombres (dont Onyx & Or) restent intacts.
5. **Application** (`boostLuts`, `boostPixels`) : une table de 256 valeurs par canal, appliquée par bandes ; l'opacité n'est jamais touchée. Environ 40 ms pour un 10 × 15.

La courbe s'applique canal par canal, et non sur la seule luminance : à teinte égale, la luminance seule ternit les couleurs et assombrit le repère rouge en bordeaux
(essai sur trois affiches réelles). Interface : `#boost-seg` (L'objet › Rendu) et `#ex-boost` (parcours express) ; réglage `setBoost` (`src/features/presets.ts`),
relecture « Rendu » (`src/ui/changes.ts`), registre `object.boost.*`. Tests : `tests/node/print-boost.test.ts` (courbe, garde-fous, bandes), `tests/browser/print-boost.test.ts`
(chemin de l'export, code QR, carte GPU), `tests/node/schema.test.ts` et `migrations.test.ts` (défaut et anciens documents).

### 7.3. Vidéo en boucle

**Néon qui clignote** : avec le tirage néon (`LoopOptions.flicker`, case cochée par défaut), une seconde composition est rendue néon presque éteint (`ui.neonLevel` = `NEON_OFF` = 0,12 : `printTone` multiplie l'intensité par le niveau et la lueur par son carré ; le niveau 1 est identique au pixel près). `LoopRenderer` (`src/view/video-gl.ts`) reçoit les deux affiches (unités de texture 0 et 1) et les mêle par `uFlick` = `neonFlicker(t)` (`src/core/light.ts`) : bourdonnement à 9 Hz et cinq sautes brèves `NEON_BURSTS`, périodique sur la boucle (aucune couture). Limite connue : avec le moteur GPU, l'image de la loupe reste allumée dans l'affiche éteinte.

La vidéo part de la composition de l'export (§ 5.13) : toute affiche, illustration comprise, y compris les affiches d'une Série. **Budget « Vidéo prête »** (`video-prete`, `src/core/perf.ts`) : du clic au fichier MP4, ≤ 15 s sur l'Appareil S2x (carte de la procédure d'essais, relevé à la main : le codeur du téléphone ne se rejoue pas sans geste). Fichier : `affiche-<ville>-boucle-4x5.mp4` ou `-story.mp4`, environ 1,5 Mo ; téléchargement ou partage natif (`navigator.share` avec fichier). Relevé en intégration (Chromium, rendu logiciel) : 5,9 s pour 1080 × 1350, 1,4 Mo.

### 7.4. Zone de sécurité

Trait à 5 mm du bord, sur l'aperçu seulement (jamais exporté) ; il en va de même des lignes des guides magnétiques, du contour du texte choisi et de sa mini-barre, posés en éléments HTML sur l'aperçu, hors du canevas. Le zoom de l'aperçu pendant l'écriture est une transformation CSS de l'aperçu seulement : l'export recompose l'affiche par `composeInto` et ne la voit pas. Les éléments du journal d'emprises qui y entrent sont nommés dans une alerte. Le calcul (bande en pixels selon la largeur imprimée du format, éléments dans la bande, message et conseils) est une fonction pure, `src/core/geo/safe-zone.ts` ; `src/ui/safe-zone.ts` ne fait que le brancher sur la page.

---

## 8. Fonctions assistées par une IA externe

Règle commune (E20) : **aucun appel** ; l'application rédige un prompt **pur** (fonction testée sous Node), l'utilisateur le colle dans son IA, puis colle la réponse ; rien ne s'applique sans validation stricte et sans geste d'adoption ; tout s'annule en une étape.

### 8.1. Prompt d'illustration

`buildPrompt` : ville, région, pistes (8 au plus : saisies, lues dans la carte, ou Wikipédia classées par `3 ln(1+langues) + ln(1+longueur) − 0,3 × distance`), moment, saison, palette, langue, zone calme selon la position des textes et la composition, proportions (`ratioText`). Interdit tout texte et toute marge dans l'image.

### 8.2. Itinéraire préparé avec une IA

`buildRoutePrompt` : lieux cochés, emprise de la carte, type de parcours ; demande une validation des étapes puis un GPX 1.1 strict. `extractGpx` garde le dernier bloc `<gpx>` complet ; simplification Douglas-Peucker à 1 500 points ; `routeChecks` signale un point trop loin du lieu ou des étapes reliées en ligne droite.

### 8.3. Décrire en mots

* **Règles** (`src/features/describe-rules.ts`) : liste blanche des chemins modifiables (style et deux textes : sous-titre, dédicace) ; types, listes et bornes lus dans les sous-schémas de `PosterDocSchema` (aucune liste recopiée). Hors liste : `kind`, `places`, titre, noms, date, `qr`, `output`, `illustration`, attribution.
* **Prompt** (`describe-prompt.ts`, 28 Ko au plus, toutes les cases cochées ; relevé de 20 à 28 Ko : le prompt de base ne pèse plus que 4 à 10 Ko, les familles lourdes étant facultatives)) : demande, sujet facultatif, état utile, vocabulaire tiré du catalogue, déroulement choisi par `mode` (`guided` au départ : directions, questions, résumé validé, puis JSON, comme le prompt d'illustration ; `options` : directions puis trois propositions sans autre question ; `direct` : JSON tout de suite), contrat `{"proposals":[{"title","explanation","changes"}]}`.
* **Familles facultatives** : `Rule.opt` (`compo`, `retouch`, `text`, puis, pour les affiches avec carte, `rings` : ondes de distance et loupe, `extras` : styles communs de Mes ajouts et aspect de l'itinéraire, `adds` : création de zones, mots et flèches par noms de lieux, et `trip` : création d'un itinéraire par étapes (sans règle : bloc `… PAR NOMS DE LIEUX` du prompt, une partie par case, et clé `additions`), `fine` : tracé fin, rives, noms, débord, halo, ombres et trame ; choisies pour leur poids dans le prompt et parce qu'une demande d'allure ordinaire n'en a pas besoin ; thème, couleurs, polices, papier, repère, tirage, effets, ornements, calques et tailles de texte restent proposés d'office) ; le prompt n'expose une règle facultative que si sa case est cochée (`offered`), la lecture accepte toute la liste blanche. Les réglages d'illustration (`illustration.mix.*`, retouches) forment un `IllusPatch` porté par la proposition et la `Variant` (`applyVariant`, `adoptVariant`). L'aspect de l'itinéraire (`places.route.show`, `smooth`) forme un `PlacesPatch` porté de même par la proposition et la `Variant` (seulement s'il y a un itinéraire : sinon le changement est refusé avant l'écriture) ; les styles communs de « Mes ajouts » (`style.zoneStyle`, `style.noteStyle`) et de l'itinéraire (`style.routeStyle`) restent dans le correctif de style. Une règle facultative sans valeurs permises dans le prompt n'apparaîtrait à l'IA que dans l'état actuel : chaque règle facultative a donc sa ligne générée (`path : valeurs   (nom : précision)`, précisions dans `HINT`, noms des valeurs dans `NAMES`) ; `style.rings.mode = custom` est refusé (distances saisies à la main). Un test de couverture compare les feuilles du schéma à `RULES` et à une liste d'exclusions motivées : un nouveau réglage doit être classé.
* **Lecture** (`describe-parse.ts`) : premier objet JSON équilibré (20 Ko au plus, temps linéaire) ; `__proto__`, `constructor`, `prototype` refusés ; 120 clés et 6 niveaux au plus ; chaque valeur contrôlée strictement (aucune valeur arrondie ni bornée) ; **une valeur refusée est signalée, jamais corrigée**.
* **Ajouts par noms de lieux** (famille `adds`, affiches avec carte) : clé `additions` d'une proposition (`route {name, steps[2..10]}`, `zones [{place, name?, treatment?, color?}]`, `notes [{kind: word|arrow, …}]`) lue par `describe-adds.ts` (pur ; refuse coordonnées, noms hors 3–120 caractères, caractères de contrôle, plafonds ZONES_MAX/NOTES_MAX moins l'existant, 24 requêtes au plus) → `Proposal.adds`. La lecture n'écrit rien : les vignettes ne montrent pas les ajouts. À « Adopter » : accord réseau (`needConsent`), puis `describe-resolve.ts` cherche chaque nom (`@repere` : repère de l'affiche, `@haut`…`@bas-droite` : grille 3 × 3 du cadre convertie par `unproject` d'après le cadrage et le cadre courants (zone : ellipse de 16 points ; carte non recadrée), tous sans recherche ; `geocoder.outline` pour une zone, `search` limit 1 avec `box` de préférence ±0,4° autour du centre sinon ; séquentiel, le géocodeur annule la requête précédente), écarte ce qui est introuvable (rapporté), puis `adoptWithAdds` (`describe-adopt.ts`) appelle `adoptVariant` avec un crochet `after` qui exécute `applyAdds` dans la même étape d'historique, puis recadre (`fitRoute` ou `goTo`). Code chargé à la demande (budget de démarrage inchangé) ; une erreur réseau remonte sans rien changer.
* **Application** : jusqu'à 3 propositions en vignettes ; adoption par le même chemin qu'une Variante (`adoptVariant`) : un `update`, une étape d'historique.

### 8.4. Variantes et Express

`src/features/variants.ts` (pur, déterministe par document et tirage) : 9 correctifs de style, jamais l'état courant ni deux fois le même ; ni Deux lieux ni Ciel. `variants-grid.ts` rend les vignettes cartes partagées d'abord. Express n'enchaîne que des fonctions existantes (`applyStory`, `pickWithCity`, `applyField`, `adoptVariant`, `setFormat`, `exportPoster`) : cinq gestes, le premier (l'histoire) étant ignorable.

### 8.5. Histoires

Une histoire réunit un modèle de texte et une ambiance pour une occasion. **Données pures** dans `src/content/stories.ts` : neuf tuples `[clé, nom, dédicace, noms d'exemple, clé d'ambiance, type conseillé?, chronologie?]` ; les réglages visuels restent dans `AMBIANCES` (`src/content/config.ts`) : une seule source de vérité, l'ancien `OCCASIONS` est supprimé. `applyStory` (`src/features/presets.ts`) partage `ambianceCore` avec `applyAmbiance` et pose dédicace, noms (seulement s'ils sont vides ou d'exemple), case « date » (la date saisie est conservée, jamais inventée) et ambiance en **une** étape d'historique (`commitHistory(0)` … `commitHistory()`), annulable et rétablissable. C'est un **raccourci appliqué une fois** : aucun champ du document, aucune migration, aucune nouvelle référence de rendu (aucun chemin de dessin ajouté). Le type d'affiche n'est jamais changé : s'il diffère du type conseillé, le message le dit. Interface : `src/ui/story-cards.tsx` (cartes, partagées par L'histoire et le geste 1 d'Express) ; groupes repliables « Histoires » (`fold-stories`), « Vos textes » (`fold-texts`) et « Réglages de l'allure » (`fold-look-core`), repliés par défaut, état mémorisé par appareil comme les autres `Fold`. Tests : `tests/node/stories.test.ts` (catalogue), parcours 22 (`tests/e2e/22-histoires.spec.ts`).

#### Chronologie

Les lieux multiples deviennent une chronologie : **6 lieux au plus** (repère principal + `markers2`, 5 au plus ; `MAX_EXTRA_PLACES`, `src/core/doc/schema.ts`), chacun avec une **date** en texte libre de 20 caractères (`places.markerDate`, `markers2[].date`). Nouveaux champs avec valeur par défaut, aucun sens existant modifié : **pas de migration** (`v1ToV2` laisse passer `markerDate` et `linkStyle`, absents des documents v1). La légende (`legendText`, `src/core/geo/geo.ts`) devient « 1  Nom, date   ·   2  Nom, date » : un lieu sans nom garde sa date, sans nom ni date il est omis. Le trait qui relie les lieux a son **style propre** (`places.linkStyle` : `shape` `line`|`arc`, `dash`, `color`, `width`), par défaut identique au trait d'avant (droit, pointillé, couleur du repère, épaisseur 1) ; `drawLink` (`src/render/poster-marker.ts`) dessine chaque tronçon en ligne droite ou en courbe quadratique dont le point de contrôle est décalé de 25 % de la corde. L'ordre du trait est celui de la liste, modifiable (↑ ↓ : `movePlace`, `swapPlaces` échange nom, date et position, le repère principal comprenant). `fitPlacesView` (`src/core/chrono.ts`, pur) calcule centre et zoom (marge de 18 %, zoom 10–18, même calcul que le cadrage d'un itinéraire) ; « Cadrer tous les lieux » est une action ponctuelle annulable, pas un cadrage automatique permanent : le zoom reste à l'utilisateur. L'histoire « Notre parcours » (7ᵉ élément du tuple) active `numbered` et `linkMarkers` dans la même étape d'historique. **Panneau et édition .** « Plusieurs lieux », « Itinéraire » et « Ciel du jour J » sont des `Fold` de 1ᵉʳ niveau de l'étape Le lieu (`fold-places`, `fold-route`, `fold-sky` ; la section « Plus de réglages » de cette étape disparaît, `ACTIVE.place` aussi) ; « Titre et sous-titre » et « Lignes du bas » sont des `Fold` de 1ᵉʳ niveau de L'allure (`fold-title-pos`, `fold-foot-pos`, `src/ui/step-text-layout.tsx`), `#look-textlayout-root` sort de `#more-look`. Les mises en page prêtes (`#text-presets`) sont en tête de « Titre et sous-titre » et la couleur des lettres (`#sw-text`) en bas de « Lignes du bas » : le titre « Mise en page » de l'étape disparaît (`Block` reçoit `top` et `bottom`). Les groupes n'ont pas de réouverture d'office : leur ligne rappelle l'état (« 3 lieux · numérotés · reliés », « GPX actif », position du bloc) et « Voir » de la Relecture (`reveal`, `sec`) les rouvre. Modification : le choix « Repère » affiche, avec plusieurs lieux, la rangée `#mark-bar` / `#mark-seg` (« Quel lieu placer ? », `src/ui/edit-intent.ts`) ; elle pilote `setPlacing(true, i)`, donc `ui.placeIdx` et `placeAt`. Gabarit d'une nouvelle affiche : « Cadre » (`NEW_POSTER_LAYOUT`, `defaultDoc()`) ; le **repli du schéma reste « souvenir »** : un document, un lien ou un fichier qui ne nomme pas son gabarit se lit comme avant (références et QR inchangés).

**Gabarit « Frise » (`frieze`).** `src/content/layouts/frieze.ts` : carte + zone `aux.frieze` (bande sous la carte en portrait, colonne à droite en paysage), `paint: 'frieze'`, trait `frieze`, cartouche sans la ligne `legend` (`only`). `src/render/poster-frieze.ts` dessine un point par lieu (pastille de la carte), la date et le nom ; les étapes viennent de `friezeSteps` (`src/core/chrono.ts`, pur : le principal puis `markers2`, « Lieu n » pour un nom absent, aucune frise avec un seul lieu) ; un libellé est réduit jusqu'à 70 % puis tronqué (`clipToFit`, pur). `drawMarkers` numérote toujours les lieux avec ce gabarit (`needsFrieze`). Aucun champ de schéma de plus, aucune migration. Exclu de `variants.ts`, de la liste du prompt de Décrire en mots et refusé par `describe-parse` (état propre). Tests : `chrono.test.ts` (étapes, troncature, zone dans l'affiche), références `gabarit-frieze` et `gabarit-frieze-paysage` (`tests/fixtures/chrono/`), journal d'emprises (`journal-layouts.json`), parcours 23.

Tests : `tests/node/chrono.test.ts`, deux références (`tests/fixtures/chrono/`, `chronologie-droit`, `chronologie-arc`), parcours 23 (`tests/e2e/23-chronologie.spec.ts`).

---

## 9. Interface

* **Quatre étapes** (`story`, `place`, `look`, `object`), barre en onglets ARIA. Chaque étape montre l'essentiel ; « **Plus de réglages** » est replié, mémorisé par appareil (`cms:more:<étape>`), et **s'ouvre d'office quand un réglage qu'il contient s'écarte du défaut** (aucun effet appliqué n'est caché). Dans L'allure, il est rangé en **groupes nommés** repliés séparément (Couleurs, Papier, Effets, Calques, Textes ; `cms:fold:<groupe>`), et les réglages des textes de L'histoire y renvoient (« Taille, police et présentation des textes » ouvre le groupe Textes).
* **Premier écran** : « Par où commencer ? » propose **Créer en cinq gestes** (parcours Express) ou **Atelier complet** ; la palette de commandes y est rappelée, puis une seule fois par appareil après un moment d'inactivité si elle n'a jamais servi (`cms:hint:cmdk`).
* **Inspirez-moi** (L'allure) : une section à trois onglets ARIA, **Variantes**, **Mes recettes**, **Décrire en mots** ; un seul panneau est monté à la fois (calculs de la grille évités ailleurs), l'onglet choisi est mémorisé (`cms:inspire:tab`).
* **Réglages dépendants** : un réglage sans objet est **masqué** ; un réglage empêché par un autre choix reçoit une **note d'une ligne et un bouton** qui fait la bascule (étape d'historique). Aucun réglage ne dépend du moteur.
* **Registre des réglages** : une entrée par réglage ou commande du panneau dans `src/content/settings.ts` (couche 0, données pures : libellé, mots-clés, étape, section, champ `data-k` ou sélecteur, type, contexte `when`), plus une option par élément des catalogues (ambiances, thèmes, gabarits, polices, papiers, repères), soit 179 entrées. Il est chargé à la demande avec la palette ; le démarrage lit `settings-sections.ts` (sections, à la main) et `settings-index.ts` (**produit** par `npm run registre` : cibles de l'inspecteur `TARGETS`, champs qui ouvrent « Plus de réglages » `ACTIVE`). Garde-fous : le parcours 24 échoue si une entrée n'a pas d'élément dans le panneau ou si un `data-k` n'a pas d'entrée ; `tests/node/registre.test.ts` échoue si l'index ou le tableau de `docs/inventaire-interface.md` n'est pas à jour.
* **Conflits et badges** : `conflicts(doc)` (`src/core/conflicts.ts`, pur) rend `[{id, section, field, level, message, fix}]` pour un réglage **activé** mais sans effet (`off` : parcs hachurés sans parcs, contour sans bâtiments, pointillés avec contour ou sans bâtiments) ou peu visible (`faint` : lueur sur papier clair). La note « Sans effet » de la section et le badge « ⚠ n » lisent cette seule source. Badge sur le résumé d'une « Plus de réglages » repliée et sur l'onglet d'une étape non affichée ; libellé accessible « Effets, 1 réglage sans effet » ; un toucher mène au réglage (`goToSetting`, `src/ui/settings-nav.ts`). Jamais pour un réglage simplement disponible.
* **Palette de commandes** : loupe au bout de la barre des étapes (visible panneau réduit), Ctrl/Cmd + K, « / » hors d'un champ. Coquille au démarrage (`src/ui/palette-host.tsx` : `<dialog>` modal, champ au focus dans le geste pour que le clavier virtuel s'ouvre, retour Android par `history`), liste à la demande (`src/ui/command-palette.tsx`, 4,9 Ko compressés). Motif ARIA `combobox` + `listbox`, cibles de 48 px, annonces `aria-live`. Plein écran sous 700 px, hauteur calée sur `visualViewport` ; boîte de 560 px au-delà. Action directe par `applyField` (une étape d'historique) : bascule et choix gardent la palette ouverte, commande et accès la ferment. Réglage sans objet grisé avec sa raison (`inapplicable`). Recherche (`src/core/search.ts`, pure) : NFD sans diacritiques, minuscules, apostrophes unifiées ; paliers début du libellé > début d'un mot > sous-chaîne (3 caractères et plus) > mot-clé > une faute (Damerau-Levenshtein ≤ 1, mots de 5 lettres et plus) ; de l'ordre de la milliseconde sur le registre (seuil du test : 3 ms). Sans résultat, la requête est rejouée sans ses mots de liaison (« je veux changer la taille du titre » → « taille titre »). Recherche des réglages (`src/features/search-settings.ts`) : le vocabulaire de l'utilisateur (`src/content/search-terms.ts`, synonymes par identifiant ou par préfixe) s'ajoute aux mots-clés ; seules les bonnes réponses (paliers 0 et 1) s'affichent d'abord, l'élargissement aux sous-chaînes, mots-clés puis fautes n'a lieu que s'il y en a moins de 3 ; au-delà de 3 choix d'une même famille (thèmes, gabarits…), les autres passent derrière « Afficher les N autres » ; la partie trouvée est mise en évidence (`matchRanges`) ; sans réponse, « Essayer avec « Décrire en mots » » reprend la phrase. Un banc de requêtes réelles (`tests/node/search-bench.test.ts`) fixe le résultat attendu dans les 3 premiers. Pas de bibliothèque : Fuse.js 7.5 (Apache-2.0, 7,1 Ko compressés) classe par proximité et non par paliers, et ne traite pas les apostrophes.
* **Écrire sur l'affiche** : en Modifier, un toucher sur un texte le **choisit** (contour, mini-barre « Écrire · Régler », `src/ui/text-select.ts`) ; un second toucher, « Écrire » ou un double-clic (souris) ouvrent la **barre d'écriture** (`src/ui/text-writer.ts`, à la demande). Téléphone : barre au-dessus du clavier virtuel, placée par `visualViewport` ; l'aperçu se recadre et zoome sur la boîte du texte (transformation CSS de l'aperçu). Ordinateur : barre ancrée sous le texte, sans zoom. Chaque frappe écrit le document et redessine l'aperçu sans enregistrer ; la validation enregistre une fois (une étape d'historique) ; ✕, Échap et le retour Android rendent le texte d'origine. Pas de `contenteditable` sur le canevas : le rendu (graphèmes, capitales, arcs, réduction pour tenir) ne serait pas reproduit.
* **Guides magnétiques** : pendant le glissement d'un texte ou du code QR (hors emplacements du gabarit), lignes fines sur `#snap-guides` ; Alt ou un second doigt désactive ; `navigator.vibrate(8)` à l'accroche, jamais sous `prefers-reduced-motion` (§ 5.1).
* **Disposition** : téléphone = aperçu en haut, panneau coulissant à trois crans (réduit, 55 %, 84 %) ; deux colonnes dès 900 px de large (ou paysage ≥ 560 px).
* **Lecture et Modifier** : en Lecture, rien ne bouge sur l'affiche ; Modifier active les gestes et la **sélection contextuelle** : **toucher un élément le choisit** (Carte, Illustration, Code QR, Onde, Frise, Textes selon le type et les éléments affichés), toucher à vide revient à la carte (ou à l'image en Illustration) ; un geste qui part d'un texte le choisit et le déplace d'emblée. Il n'y a pas de sélecteur : l'indication brève nomme le choix actif, un seul à la fois. Le **repère** et le **tracé** sont des commandes (« Placer le repère sur la carte », « Dessiner le tracé à la main », Le lieu). Un toucher court sur l'aperçu ouvre aussi l'**inspecteur** : l'étape et la section qui règlent l'élément touché (journal d'emprises) ; sur un texte, il le choisit d'abord (« Écrire · Régler », #166).
* **Zoom de la vue** (`src/ui/view-zoom.ts`) : en Modifier, + et − agrandissent l'**affiche entière** (× 1,5 par cran : 1 ; 1,5 ; 2,25 ; 3), quel que soit le choix actif. L'aperçu est réellement plus grand (`src/view/preview.ts`, résolution d'écran plafonnée à 2), donc le journal d'emprises et toutes les zones de prise restent exacts ; le bouton « Déplacer la vue » (`#btn-pan`) active une couche qui fait glisser l'affiche, décalage recalé pour qu'elle couvre toujours la scène. Le zoom et le décalage (`ui.vzoom`, `ui.vpan`) ne sont ni dans le document ni dans l'historique, et reviennent à 1 en quittant Modifier. La mini-indication du cadrage (« Glissez · pincez pour zoomer ») s'efface après quelques secondes. Hors Modifier, + et − gardent leur rôle (zoom de la carte, taille de l'image).
* **Barre d'actions** : Aperçu, Modifier / Terminer, groupe « Historique » (Annuler, Rétablir : 50 étapes, raccourcis clavier), Suivant / Exporter ; Comparer en maintenant le doigt sur l'affiche. Cibles de 48 px (barre d'actions, zoom, repère).
* **Retours d'état : deux canaux** : un **message bref** (`#toast`, éphémère) pour une information, un **bandeau** (`#banner`, persistant, un seul à la fois) pour une attente ou une action requise (mise à jour, accès réseau…).
* **Préférences** (`src/ui/preferences.tsx`, lien au bas du panneau) : moteur cartographique, fichier de données et accord préalable ; **apparence de l'interface** ; taille du texte de l'interface (87,5 à 137,5 %). « À propos et dépannage » garde la version, le diagnostic réseau, les mesures et les essais.
* **Thèmes de l'interface** : Sombre (d'origine), Clair, Papier, Minuit. Toutes les couleurs de l'interface passent par les variables de `:root` (`css/parts/01-base.css`) ; un thème redéfinit ces variables sous `:root[data-theme=…]` (`css/parts/24-themes.css`). `applyUiTheme` (`src/ui/panel-coords.ts`) pose l'attribut `data-theme` sur `<html>` dès le chargement du module (pas d'éclair du thème d'origine), règle `theme-color` et `color-scheme`, et garde le choix dans `cms:uiTheme`. L'affiche n'est jamais touchée par le thème de l'interface.
* **Comparer avant / après** : après un changement comparable (thème, ambiance, papier, effet…), maintenir montre l'état d'avant sans rien enregistrer.
* **Accessibilité** : `<dialog>` modales (focus retenu et rendu), motif ARIA des onglets et de la palette (`combobox` + `listbox`), `aria-pressed` sur les choix, cibles de 44 px, garde contre le réglage accidentel d'un curseur au défilement, taille de l'interface 87,5 à 137,5 % (`rem`), champs ≥ 16 px sous 900 px (pas de zoom iOS), `prefers-reduced-motion`. Audit axe-core dans les 4 thèmes (parcours 19).
* **Contrastes** (WCAG 2.2, 1.4.3 et 1.4.11), dans chaque thème : texte ≥ 4,5:1 (`--txt` vise 7:1), composants ≥ 3:1, états inactifs tenus à 3:1. Couleurs uniquement par les variables de `:root` (`css/parts/01-base.css`), redéfinies par thème (`css/parts/24-themes.css`).
* **Feuille de style par composant** : `css/app.css` ne contient que des `@import` vers `css/parts/NN-<composant>.css` (23 feuilles : base, coque, onglets, barre d'actions, composants communs, scène, fenêtres, étapes, réglages de l'affiche, type d'affiche, illustration, Lecture et Modification, aperçu seul, Variantes, Décrire en mots, Express, Séries, export et diagnostic, À propos et essais, Mes affiches, utilitaires, lumière, thèmes de l'interface). `scripts/build.mjs` les assemble avec esbuild, dans l'ordre, en une seule feuille minifiée : une requête, un fichier précaché par `sw.js`. **L'ordre des feuilles porte la cascade** (à spécificité égale, la règle la plus basse l'emporte) : déplacer une règle ou une feuille se prouve par les 28 captures du panneau identiques (parcours 16).
* **Lumière, Présentoir et vidéo** : étape L'objet › Aperçu, bouton « Lumière sur l'affiche » (`<dialog>` plein écran : l'affiche sur un mur clair, sombre ou kraft, un interrupteur par effet, curseur jour–nuit, bouton « Activer l'effet de lumière » sur téléphone) ; section « Vidéo en boucle » (`src/ui/video-panel.tsx` : format, fond, « Créer la vidéo », lecture, téléchargement, partage) ; « Copier le lien Présentoir » (Plus de réglages › partage). Aucune violation axe-core « serious » ou « critical » (tests/e2e/31). La vue au mur par canevas (« Voir l'affiche au mur ») n'est pas éclairée : la fenêtre Lumière en tient lieu.
* **Composants** communs (`src/ui/components/`) : `MoreSettings` et `Fold` (sections repliables mémorisées), `Slider`, `ChoiceGrid`, `ColorField`, `Toggle`, `Segmented`.

---

## 10. Réseau, vie privée et sécurité

* **Accord préalable** : au premier lancement, aucune requête tierce. La demande « Afficher la carte ? » propose **Afficher la carte** (accord mémorisé `cms:consent`, l'action déclenchante s'exécute) ou **Travailler hors ligne** (moteur Fichier). Tout point d'accès réseau passe par `needConsent()` ; l'accord se retire dans « À propos et dépannage ».
* **Nominatim** (`src/services/geocoder.ts`) : à la validation seulement (jamais à la frappe), une requête par seconde au plus, la plus récente annule la précédente, délai de 10 s, 429/403 → 60 s sans requête, 5xx → une relance, cache de 50 requêtes, réponses validées et insérées par `textContent`.
* **Wikipédia** (`src/services/wikipedia.ts`) : option désactivée par défaut, accord requis ; seules les coordonnées arrondies à 4 décimales et le rayon sont transmis (`credentials: 'omit'`, `no-referrer`) ; cache de 30 requêtes.
* **CSP** (balise meta de `index.html`) :
  `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; font-src 'self'; connect-src 'self' https://tiles.openfreemap.org https://nominatim.openstreetmap.org https://fr.wikipedia.org; worker-src 'self' blob:; child-src 'self' blob:; manifest-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'`.
  Tout nouveau service s'ajoute à `connect-src` **et** passe par `needConsent()`. `media-src 'self' blob:` ne sert qu'à lire la vidéo calculée sur l'appareil ; `connect-src` est inchangé (la vidéo n'ajoute aucun domaine). **Présentoir** : « Découvrir » vaut accord réseau et enregistre `cms:consent` comme la demande ordinaire ; le chemin du lien ne touche pas à IndexedDB (§ 5.13).
* **Entrées externes** : lien, fichier, stockage et réponses d'IA lus comme des données hostiles (§ 4.4, § 8.3) ; éléments créés par `h()` sans `innerHTML`.
* **Mesures** : en mémoire et sur l'appareil seulement ; rien n'est envoyé.

---

## 11. Construction, publication et exploitation

### 11.1. Construction

`npm run build` (`scripts/build.mjs`) produit `dist/` sans modifier les sources :
* script de démarrage `js/app.<empreinte>.js` (module ES minifié) et morceaux `js/chunk.<empreinte>.js` : statiques (démarrage) ou **à la demande** (`import()` : section Illustration, code QR, « Décrire en mots ») ;
* Worker d'export `js/render.worker.<empreinte>.js`, adresse injectée dans le script ;
* `css/app.<empreinte>.css` : les `@import` de `css/app.css` résolus par esbuild, puis minifiée en une seule feuille ; `lib/`, `icons/`, manifeste copiés ;
* `VERSION` de `sw.js` et `version` de `src/core/build.ts` = `<version de package.json>+<empreinte du contenu>` (SemVer) ; liste `APP` de `sw.js` = tous les fichiers publiés, morceaux compris.

Aucun nom global sur le site publié ; en mode `?test` seulement, `window.__cms` et la façade de test (`src/app/main.ts`). Le site se sert en http(s) (`file://` non pris en charge).

### 11.2. Application installée et cache

* Application en **réseau d'abord** (`cache: 'no-cache'`), `lib/` en cache d'abord ; worker enregistré avec `updateViaCache: 'none'`.
* Détection de mise à jour au démarrage et au retour au premier plan (une fois par heure au plus). **Pas d'activation sans accord** : bandeau « Nouvelle version disponible », `SKIP_WAITING`, un seul rechargement.
* Chaque copie (racine, `/pr-N/`, `/classique/`) nomme son cache `VERSION@dossier` et ne purge que les siens.
* Manifeste : `"id": "./"`.

### 11.3. Publication et versions

| Adresse | Contenu | Mise à jour |
| :--- | :--- | :--- |
| `/city-map-studio/` | `main` construite | À chaque push sur `main`, tests réussis |
| `/city-map-studio/pr-N/` | Préversion de la pull request N | À chaque push ; lien posté dans la PR ; retirée à la fermeture |
| `/city-map-studio/classique/` | Version classique figée (`v1-classique`) | Recopiée telle quelle |

Job `publish` de `.github/workflows/tests.yml` → `.github/scripts/pages.sh` (une écriture de `gh-pages` à la fois ; jamais pour un fork). **Version** : SemVer, source unique `package.json` ; la CI pose l'étiquette `vX.Y.Z` à la publication de `main`.

### 11.4. Contextes d'exécution

| Contexte | Moteurs | Remarque |
| :--- | :--- | :--- |
| GitHub Pages (recommandé) | GPU, Fichier | HTTPS, installable, téléchargements fiables |
| Serveur local (`npm run dev`) | GPU, Fichier | Développement |
| Aperçu intégré d'une application, visionneuse `content://`, réseau filtré | Fichier | Réseau ou téléchargements bloqués : avertissement au démarrage, diagnostic, appui long sur l'image |
| Hors ligne après une première visite | Fichier, ou GPU avec une archive de tuiles enregistrée | Tuiles non mises en cache sans archive (adresse fixe `OFM_URL`) |

---

## 12. Budgets

### 12.1. Performance

Appareil de référence unique : **Appareil S2x** (412 × 892, densité 3,5, Chrome sous Android). Mesures relevées par l'application (`src/core/perf.ts`), en mémoire, affichées avec leur budget dans « À propos et dépannage » ; le scénario « Lancer les essais » (`src/features/perf-scenario.ts`) rejoue 3 passages et rapporte médiane et pire cas.

| Mesure (clé) | Début → fin | Budget |
| :--- | :--- | :--- |
| Ouverture (`ouverture`) | chargement de la page → premier aperçu (carte GPU au repos) | 3 s |
| Réglage visible (`reglage`) | `changed()` → aperçu redessiné, ou carte GPU au repos | 0,4 s |
| Geste (`geste`) | 95e centile de l'intervalle entre images pendant un glissement | 20 ms |
| Export A4, 10 × 15 (`export-a4`, `export-10x15`) | clic → fichier prêt | 6 s, 3 s |
| Variantes (`variantes-grille`, `variantes-premiere`) | grille de 9 vignettes ; première vignette | 2,5 s ; 0,5 s |
| Série (`serie-vignettes`) | 6 vignettes | 3 s |
| Décrire en mots (`decrire-adoption`) | « Adopter » → premier aperçu redessiné (ou carte GPU au repos) | 0,4 s |
| Code QR visible (`qr-visible`) | saisie qui rend le lien ou le message valide → code dessiné sur l'aperçu, module déjà chargé | 0,4 s |
| Vidéo prête (`video-prete`) | clic sur « Créer la vidéo » → fichier MP4 prêt (4 s, 30 i/s, 1080 × 1350) ; relevée à la main : le scénario « Lancer les essais » ne la rejoue pas (§ 7.3) | 15 s |
| Onde prête (`onde-prete`) | fichier MP3 de 3 min choisi → décodage, extrait, barres, onde dessinée sur l'aperçu (rejoué sur un signal de démonstration ; le décodage navigateur se relève à la main) | 2 s |

### 12.2. Poids

Vérifiés à chaque build par `tests/node/site.test.ts` ; un relèvement se justifie dans la pull request et se fait valider par le propriétaire. Les fonctions chargées à la demande (palette, onde sonore, lumière, Présentoir, vidéo) sont des morceaux `import()` précachés : ils comptent dans le site entier, mais pas au démarrage.

| Élément | Plafond | Mesure au 05/12/2026 |
| :--- | :--- | :--- |
| Démarrage compressé (page + script de démarrage et morceaux statiques + feuille) | 260 Ko | 255,4 Ko  |
| Page + script + feuille, bruts | 700 Ko | 581,7 Ko |
| Feuille de style minifiée | 50 Ko bruts, 11 Ko compressés | 49,3 Ko bruts, 10,9 Ko compressés |
| Palette de commandes (morceau `import()`) | 6 Ko compressés | 4,9 Ko |
| `index.html` | 20 Ko bruts, 6 Ko compressés | coquille seulement |
| Morceau de la vidéo en boucle (`import()` : encodeur, rendu, mp4-muxer) | hors démarrage | 38 Ko bruts, 12,5 Ko compressés |
| Site entier | 3 000 Ko | 2 875 Ko |

---

## 13. Organisation du code

```
city-map-studio/
├── index.html            coquille, CSP, métadonnées
├── css/app.css           assemblage : @import des feuilles, dans l'ordre de la cascade
├── css/parts/            une feuille par composant (NN-<composant>.css) ; variables de couleur sur :root (01-base.css), redéfinies par thème (24-themes.css)
├── src/
│   ├── content/          catalogue (config.ts, enums.ts), gabarits (layouts/), compositions (compositions/),
│   │                     registre des réglages (settings.ts ; settings-sections.ts ; settings-index.ts produit)
│   ├── core/             document (doc/ : schéma, lecture indulgente, migrations, magasin, historique, Séries),
│   │                     géométrie (geo/), événements, port, mesures, couleurs, textes, modèle du QR,
│   │                     conflits des réglages, recherche de la palette, guides magnétiques, cartes hors ligne (offline/), sauvegarde de l'appareil (device-data/)
│   ├── render/           noyau de rendu : mise en page, affiche, textes, ciel, papier, vecteurs, QR, encodage, Worker
│   ├── services/         géocodeur, Wikipédia, accord, PWA, messages réseau
│   ├── storage/          IndexedDB : documents, historique, images, Séries, recettes, cartes hors ligne, migrations de base
│   ├── map/              chargement de MapLibre, moteurs, état de la carte
│   ├── view/             aperçu, vignettes, ciel, pilote du Worker, lumière (CSS et WebGL), vidéo
│   ├── features/         lieux, GPX, itinéraire, partage, Mes affiches, export, ambiances, palette, comparaison,
│   │                     illustration, Variantes, Séries, Décrire en mots, recettes, onde, vidéo, Présentoir,
│   │                     recherche des réglages, scénario d'essais
│   ├── ui/               composants Preact (étapes, Inspirez-moi, inspecteur, Express, palette, fenêtres, Préférences)
│   │                     et contrôleurs du panneau et de la Modification
│   └── app/main.ts       démarrage, façade de test
├── sw.js                 service worker (VERSION et APP générées au build)
├── lib/                  MapLibre, polices, données du ciel (avec leurs licences)
├── scripts/              build.mjs, serve.mjs, check-layers.mjs, registre.mjs (index et inventaire du registre),
│                         make-gpu-tiles.mjs (tuiles figées des tests GPU), perf-trend.mjs (tendance de performance en CI),
│                         docs-pdf.mjs (un PDF par fichier Markdown, `npm run docs:pdf`)
├── tests/                node/, browser/, e2e/, fixtures/ (voir la stratégie de test)
├── docs/                 ce dossier, stratégie de test, inventaire de l'interface, évolution Overpass
└── .github/              workflows tests.yml et docs-pdf.yml, script de publication pages.sh
```

Règles de code et conventions de nommage : [`CONTRIBUTING.md`](../CONTRIBUTING.md).

---

## 14. Tests, intégration, vérification et validation

Toute la partie test — pyramide, oracles (références d'image, oracle de mise en page, captures du panneau), CI, mise à jour des tests avant et après une évolution, plan d'IVV, validations sur appareil et dette de test — est décrite dans **[Stratégie de test et plan d'IVV](strategie-tests-ivv.md)**.

---

## 15. Limites connues

| Limite | Suivi |
| :--- | :--- |
| Feuille de style unique, à moins de 1 Ko de son plafond (50 Ko bruts, 11 Ko compressés) ; un découpage par morceau à la demande demanderait une feuille par morceau (la CSP interdit les styles en ligne) ; cascade portée par l'ordre des feuilles, couches CSS (`@layer`) à l'étude | — |
| Clavier virtuel non émulé par Playwright : barre d'écriture au-dessus du clavier, rotation et passage ‹ › vérifiés par le parcours guidé sur l'Appareil S2x et un iPhone (stratégie de test § 10.2) | — |
| Guides magnétiques : textes des affiches illustrées et code QR ; l'onde sonore s'y ajoute ; le repère se pose d'un toucher et ne se glisse pas | — |
| Trait de côte marin non tracé par le moteur Fichier | #8 (P3) |
| Pas de tuiles autohébergées fournies avec l'application : sans archive enregistrée par l'utilisateur (§ 4.3), le moteur Vectoriel GPU interroge OpenFreeMap | — |
| La carte du moteur Fichier n'est pas rechargée automatiquement au démarrage : elle se recharge depuis « Mes cartes hors ligne » | — |
| Images HEIC non acceptées | #47 (P3) |
| Moteur Overpass retiré | #24 (P3), [proposition](evolution-overpass.md) |
| Dorure : illusion à l'impression ; le masque de dorure existe (§ 5.13), mais le calque PNG ou PDF noir et blanc pour la dorure à chaud n'est pas livré | — |
| Lumière : lecture du Présentoir et de la vidéo non vérifiée sur un iPhone et un Android réels (iMessage, WhatsApp) | — |
| mp4-muxer est figée (successeur : Mediabunny, MPL-2.0) ; la vidéo exige WebCodecs H.264 ou `MediaRecorder` MP4, sinon l'image fixe est proposée | — |
| Lumière : un thème sombre garde sa variante nuit à l'identique (seuls les effets s'allument) ; les éléments passés par un canevas intermédiaire (veine du gabarit Lettres) n'entrent pas dans le masque de dorure | — |
| Fond perdu de 3 mm non proposé pour le 10 × 15 | — |

---

## Glossaire

| Terme | Sens |
| :--- | :--- |
| Appareil S2x | Téléphone de référence des budgets de performance (412 × 892, densité 3,5, Chrome Android) |
| Chemin de code (du rendu) | Branche distincte du dessin (gabarit, effet, papier, composition…) ; chacune a une affiche de référence |
| Composition | Disposition carte + illustration (Médaillon, Vignette, Haut / bas, Côte à côte, Fondu) |
| Gabarit | Mise en page d'une affiche cartographique, décrite en données |
| Journal d'emprises | Liste des boîtes de chaque élément dessiné sur l'aperçu |
| Porte | Point de validation qui clôt un horizon et publie une version |
| PosterDoc | Document d'une affiche, schéma Valibot versionné |
| Série | Ensemble d'affiches au même style, lieux et textes propres à chacune |
| `U` | Petit côté de l'affiche, unité de toutes les tailles |

**Révision de la lumière et du Présentoir (mur noir).** La scène (`src/view/light-stage.ts`) est partagée par la fenêtre « Lumière » et le Présentoir : un seul mur noir (`STAGE_WALL`), plus de dorure, plus de curseur jour–nuit ; seuls restent **Eau** (allumée d'office) et **Lumières de la ville** (allumées d'office si `meanLuma(affiche) < 0,4`), plus l'**ambiance** (`Stage.setTone` : affiche claire → fondu vers sa variante nuit et ville allumée ; affiche sombre → éclaircie et ville éteinte). Les commandes sont derrière un bouton ⚙ discret (`lightControls`). Qualité : shader en `highp` quand disponible, plus de grain de papier ni de relief ajoutés, ondulation limitée à l'eau (masque net), halo multiplicatif au lieu d'un voile, rendu jusqu'à 2 000 px de haut (`sceneSize`). Sans commande, la source dérive seule. Présentoir : révélation en fondu depuis le noir, puis titre de l'affiche ; cadre fin et ombre portée en CSS ; `prefers-reduced-motion` coupe les animations.
