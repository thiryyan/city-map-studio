# City Map Studio — Stratégie de test et plan d'IVV

> **Baseline** : version `2.4.0` (porte 6 de l'Horizon 5) et évolutions d'interface fusionnées depuis (#180, #182, #184), état au 05/12/2026 : 957 tests Node (45 fichiers) ; 11 fichiers de tests en navigateur (197 tests) dont 75 affiches de référence (moteur Fichier, sans tolérance), 10 références du moteur GPU (tolérance bornée), 8 tests de masques d'effet (sans image de référence, § 11) et le décodage indépendant des codes QR ; 128 tests Playwright (40 fichiers : 39 parcours et le contrôle de la CSP) dont 28 captures du panneau et l'audit axe-core ; typage strict et garde-fous du site. Toute la suite a été rejouée dans l'image Docker de la CI (§ 6) : tout passe.
>
> **Objet** : dire **comment l'application est vérifiée et validée**, ce qui est automatique, ce qui ne l'est pas encore et pourquoi, et **quel flux suivre avant, pendant et après chaque évolution**.
> **Documents liés** : [dossier technique](dossier-technique.md) (ce qui est vérifié), [`CONTRIBUTING.md`](../CONTRIBUTING.md) (commandes et règles de code).

---

## 1. Objectifs et principes

**Objectif** : qu'une pull request verte en CI soit publiable sans vérification manuelle, et que la validation humaine se limite à ce qu'aucune machine ne peut juger (toucher réel, impression, scan, réponses réelles d'IA, appareil de référence).

| # | Principe | Ce qu'il implique |
| :--- | :--- | :--- |
| P1 | **La CI est le seul juge** | Un test qui ne tourne pas en CI n'existe pas. Aucune référence d'image n'est produite hors de l'image Docker de la CI |
| P2 | **Automatique d'abord** | Toute vérification répétable est automatisée ; une vérification manuelle est l'exception, justifiée et listée (§ 10) |
| P3 | **L'oracle avant le code** | Avant d'écrire une évolution, on choisit comment son résultat sera jugé (§ 3) et on écrit ou adapte le test |
| P4 | **Le bon étage** | Chaque vérification au plus bas étage possible : une fonction pure sous Node, le rendu en navigateur, un parcours seulement pour ce qui traverse l'interface (§ 2.7) |
| P5 | **Rendu au pixel près** | Une refonte ne change aucun pixel ; un changement visuel voulu est **déclaré**, régénéré en CI et **relu** dans la PR |
| P6 | **Déterministe** | Ni réseau tiers, ni horloge, ni hasard non maîtrisé dans un test ; navigateur, polices et données figés |
| P7 | **Un test par défaut corrigé** | Toute anomalie corrigée laisse un test qui l'aurait détectée |
| P8 | **Documentation dans la même PR** | Le dossier technique, le guide de l'utilisateur et ce document suivent le code, dans la même pull request |

---

## 2. Niveaux de test

```mermaid
flowchart TB
  V["Validation sur appareil — porte (Appareil S2x, propriétaire)"]
  E["Bout en bout — Playwright sur dist/ : 39 parcours + CSP (128 tests)"]
  C["Captures du panneau — Playwright, tolérance nulle (28 images)"]
  R["Rendu en navigateur — Vitest + Chromium : 75 références + 10 GPU, QR, masques, composants"]
  N["Unitaire sous Node — Vitest : 957 tests, oracle de mise en page (1 134 cas)"]
  S["Statique — tsc strict, couches, poids, CSP, liste du service worker"]
  S --> N --> R --> C --> E --> V
```

| Étage | Outil | Dossier | Environnement | Durée (CI) | Juge |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Statique | `tsc`, `scripts/check-layers.mjs`, `tests/node/guards.test.ts`, `site.test.ts` | `tests/node/` | Node 22 | < 10 s | erreurs de type, règles d'architecture, plafonds |
| Unitaire | Vitest, projet `node` | `tests/node/` | Node 22, couches DOM remplacées par des modules vides | ~5 s | assertions, instantanés, oracle |
| Rendu | Vitest, projet `browser` (Playwright) | `tests/browser/` | Chromium de l'image Docker | ~10 s | comparaison au pixel près |
| Bout en bout | `@playwright/test` | `tests/e2e/` | `dist/` servi en local, Appareil S2x émulé (412 × 892, densité 3,5, tactile), réseau tiers coupé | ~4 min en local (tous les parcours) ; en CI, lot `core` en trois parts (`--shard`) et lot `ivv`, en parallèle | état par la façade de test, DOM visible, fichiers produits |
| Captures | `@playwright/test`, `toHaveScreenshot` | `tests/e2e/16-*` | idem, mobile et deux colonnes (1 100 × 760) | inclus | tolérance nulle |
| Validation | « À propos et dépannage » : scénario d'essais et procédure guidée | — | Appareil S2x réel, site publié | ~30 min, à chaque porte | budgets, parcours, impression |

### 2.1. Statique

* **Types** : `npm run typecheck` (strict, `noEmit`, refuse tout `.js` dans `src/`).
* **Architecture** : règle des couches, aucun registre global, aucune écriture du document hors du magasin, fichiers ≤ 40 Ko (`guards.test.ts`, plafonds à zéro dans `tests/node/layers.max`).
* **Site construit** (`site.test.ts`, sur `dist/`) : budgets de poids, aucun script ni style en ligne, CSP sans `unsafe-*` et limitée aux hôtes prévus, liste `APP` de `sw.js` complète et exacte, version identique dans la page et le service worker, manifeste, morceaux à la demande absents du démarrage.

### 2.2. Unitaire sous Node

Fonctions pures de `content`, `core`, `render` et `features`. `vitest.config.ts` remplace `ui`, `view`, `app` et `map` (sauf le chargeur MapLibre et les fonctions pures de l'illustration) par des modules vides ; `tests/node/setup.ts` fournit `localStorage`, `location` et un `OffscreenCanvas` factice.

| Fichier | Tests | Domaine |
| :--- | ---: | :--- |
| `schema.test.ts`, `doc.test.ts`, `migrations.test.ts`, `store.test.ts`, `history.test.ts`, `reactive.test.ts` | 131 | Document : défauts, bornes, lecture indulgente, migrations v0 → v1 → v2 sur 58 documents v1 réels, magasin, historique |
| `series.test.ts` | 13 | Séries : modèle, validation, ZIP |
| `stories.test.ts` | 23 | Histoires (#151) : catalogue, ambiance et gabarit reconnus, textes tenus par le schéma |
| `chrono.test.ts` | 15 | Chronologie (#152) : six lieux au plus, dates courtes, style du trait par défaut, légende datée, cadrage de tous les lieux, échange de lieux ; gabarit Frise : étapes, troncature, zone dans l'affiche |
| `geo.test.ts`, `layout.test.ts`, `layout-oracle.test.ts`, `layout-expr.test.ts`, `layout-registry.test.ts`, `layout-trial.test.ts`, `journal.test.ts` | 112 | Projection, dimensions d'export, gabarits, compositions (taille, position, jonction, échange), expressions, registre, journal d'emprises |
| `trace.test.ts`, `bearing.test.ts` | 11 | Hiérarchie du tracé (familles, densités, bout du trait, schéma) et orientation (projection tournée, inverse, emprise) (#187) |
| `layer-paint.test.ts` | 5 | Réglages par calque (#187) : traitement lu des effets et retour, intensité (mélange à la terre), couleurs par calque, schéma |
| `layers-more.test.ts` | 4 | Ponts, tunnels et calques du lot 4 (#187) : défauts sans effet, document d'avant relu sans migration, valeurs bornées, couleurs tirées des teintes existantes |
| `shadows.test.ts` | 6 | Ombres portées (#187) : hauteur lue des balises, tranches contiguës, vecteur de l'ombre (mètres → pixels, direction), libellé, conflit, défauts sans migration |
| `halftone.test.ts` | 4 | Trame en demi-teinte (#187) : progression depuis les bords et autour du repère (bornes, monotonie, étendue), pas de la trame, défauts sans migration |
| `watercolor.test.ts` | 4 | Aquarelle (#187) : coupée par défaut, note « sans effet » et correctif visant la cause, masque d'eau plein |
| `coast.test.ts` | 2 | Ligne de côte (#187) : sans trait par défaut, document d'avant relu sans migration, bornes |
| `layer-order.test.ts` | 3 | Ordre des calques (#187) : ordre d'origine par défaut et pour un ancien document, liste lue indulgemment |
| `print-tone.test.ts` | 8 | Tirages (#187) : aucun par défaut ; fonction de pixels : cyanotype, néon (fond, trait, lueur), linogravure en deux tons, taille-douce encre et papier ; eau gravée ; même part d'encre à toute taille ; néon presque éteint de la vidéo (niveau 1 identique, niveau bas sombre) |
| `map-labels.test.ts` | 4 | Noms sur la carte (#187) : coupés par défaut ; noms OSM (genres, rangs, nom français) et des tuiles (couches, doublons) sous une forme commune ; chevauchement de boîtes tournées |
| `overflow.test.ts` | 3 | Débord du cadre (#187) : coupé par défaut ; cadre agrandi en px entiers qui contient le cadre ; vue à la même échelle |
| `tilt.test.ts` | 8 | Perspective (#187) : à plat par défaut, bornée ; tilt et untilt inverses ; caméra de MapLibre (centre fixe, haut qui s'éloigne, cos p au centre, bord haut exact) ; project et unproject inverses avec orientation ; emprise à plat ; vue à plat du canevas agrandi |
| `ornaments.test.ts` | 4 | Ornements (#187) : coupés par défaut, rose d'origine ; légende selon les calques affichés ; position du cartouche (pas sur un cœur) ; bordure graduée refusée sur forme, carte tournée ou en perspective |
| `rings.test.ts` | 13 | Ondes de distance (#187) : coupées par défaut ; anciennes affiches et réglages invalides ; pas rond, le plus grand dont les ondes tiennent dans le cadre ; modes d'espacement (pas fixe, progressif, temps de marche, saisie) ; saisie des distances ; onde coupée par le cadre ; étiquette à l'angle et le long de l'arc (toujours à l'endroit) ; profils d'opacité ; distances en m puis km ; cercle géographique rond à plat, au bon rayon, aplati en perspective |
| `around-marker.test.ts` | 8 | Autour du repère (#187, lots 18 à 20) : loupe, dégradé et forme du halo coupés par défaut, bornes ; médaillon dans le cadre, au coin le plus éloigné (automatique) ou au coin choisi, dans le disque d'une carte ronde ; agrandissement juste ; teinte du dégradé, repère dominant près du lieu et gris neutre au loin ; opacité du voile ; cœur autour du repère, contour tracé |
| `personal-layers.test.ts` | 6 | Calques personnels (#187, lot 21) : zones (trois au plus, contours tronqués) et annotations (douze au plus, mot vide et flèche sans pointe écartés) ; flèche courbée à droite, pointe symétrique et bornée ; « Mes ajouts » : réglages propres facultatifs, anciennes affiches inchangées, champ invalide écarté sans perdre l'élément |
| `catalog.test.ts` | 45 | Thèmes, ambiances, formats : chaque entrée valide |
| `illus.test.ts`, `route.test.ts`, `wiki.test.ts` | 20 | Prompts, qualité d'impression, GPX, pistes Wikipédia |
| `qr.test.ts` | 19 | Code QR : contenu, schéma, emplacements, couleurs, lisibilité, matrice 13 gabarits × 2 orientations × 2 formats × légende |
| `describe-adds.test.ts` | 8 | « Décrire en mots », ajouts par noms de lieux : lecture stricte (coordonnées, noms trop courts ou longs, caractères de contrôle, plafonds), proposition adoptable avec ajouts seuls, rien d'appliqué par la lecture, `applyAdds`, bloc du prompt |
| `describe-resolve.test.ts` | 3 | Recherche des lieux avec un géocodeur simulé : une requête par nom dans l'ordre, zone par contour, lieu introuvable laissé de côté et signalé, interruption |
| `describe.test.ts` | 218 | « Décrire en mots » : règles, prompt, extraction, **46 réponses** de `tests/fixtures/describe/` (dont trois réponses réelles : Claude, ChatGPT, Gemini) |
| `variants.test.ts` | 13 | Variantes : déterminisme, exclusions, unicité |
| `encode.test.ts` | 4 | PNG (`pHYs`), PDF d'une page |
| `prefs.test.ts`, `cms.test.ts`, `order-text.test.ts`, `perf-report.test.ts` | 31 | Préférences, bus, version, mesures, ordre des lignes, rapport des essais |
| `coords.test.ts` | 47 | Saisie des coordonnées (`parseCoords`, `src/core/geo/coords.ts`) : 25 saisies acceptées (décimal, virgule française, DMS, DM, hémisphères, liens Google Maps et OpenStreetMap), 20 refusées avec leur message (hémisphère manquant ou dupliqué, minutes ≥ 60, latitude hors ±85°…) |
| `safe-zone.test.ts` | 21 | Zone de sécurité (`src/core/geo/safe-zone.ts`) : bande de 5 mm par format, éléments signalés par côté, message et conseils (10 × 15, mention des sources) |
| `geocoder.test.ts` | 25 | Géocodeur (`src/services/geocoder.ts`), `fetch` et horloge simulés : une requête par seconde, 429 / 403 (attente de 60 s, `Retry-After`), 5xx (une relance), délai de 10 s, annulation, cache de 50 entrées, réponses invalides écartées et tronquées ; contour d'un quartier (#187, lot 21 : plus grand anneau extérieur, polygone ou multipolygone, réponse sans contour) |
| `gpu-tiles.test.ts` | 5 | Tuiles figées du moteur GPU : reproduites à l'octet près par `scripts/make-gpu-tiles.mjs`, empreinte, schéma OpenMapTiles |
| `perf-trend.test.ts` | 9 | Tendance de performance : seuil de +30 %, bruit, script informatif (`scripts/perf-trend.mjs`) |
| `conflicts.test.ts`, `settings.test.ts`, `registre.test.ts`, `search.test.ts`, `snap.test.ts` | 34 | Registre des réglages (#166) : conflits et badges, entrées valides, index et inventaire à jour, recherche de la palette (paliers, fautes), cibles d'aimantation |
| `search-bench.test.ts` | 61 | Banc de requêtes de la recherche des réglages (#182) : 56 saisies réelles, chacune avec ses réponses acceptables dans les 3 premières ; mots de liaison, mise en évidence, réponses faibles écartées |
| `recipe.test.ts` | 13 | Recettes de style (#167) : contenu gardé et exclu, lien `#s=`, fichier, lecture indulgente |
| `route-draw.test.ts` | 20 | Tracé manuel (#167) : points, insertion, suppression, Droit et Lissé, simplification |
| `wave.test.ts` | 36 | Onde sonore (#167) : extrait, quantification, barres, emplacements, tailles |
| `light.test.ts` | 14 | Lumière : boucle de 4 s sans couture, commandes, masques, variante nuit, lien Présentoir (#169) ; néon qui clignote (#187, lot 22) : allumé la plupart du temps, sautes brèves, périodique sur la boucle |
| `guards.test.ts`, `site.test.ts` | 20 | Garde-fous (§ 2.1) |

Les nombres sont ceux des tests **exécutés** (`test.each` déroulé) ; l'oracle de mise en page rejoue en plus 1 134 cas dans un seul test.

### 2.3. Rendu en navigateur

| Fichier | Vérifie |
| :--- | :--- |
| `references.test.ts` | **75 affiches de référence**, une par chemin de code du rendu, composées par le chemin de l'export (petit côté 310 px) et comparées **sans tolérance** à `tests/browser/refs/*.png` ; documents d'entrée = documents v1 réels migrés (`tests/fixtures/docs-v1/`) et cas QR (`tests/fixtures/qr/`) |
| `gpu.test.ts` | **Moteur GPU** : MapLibre réel sur les **tuiles vectorielles figées** de `tests/fixtures/tiles/` (zone synthétique de `osm.json`, zoom 14, servies par un protocole local : aucun réseau) ; **10 références** (`tests/browser/refs-gpu/` : sans effet + une par effet de tracé GPU : points, lueur, hachures de l'eau, contour, parcs hachurés, crayon, quartier, riso, lignes d'eau), petit côté 620 px (à 310 px les motifs se confondent avec l'aplat), **tolérance** § 3 ; contrôles sans référence : la carte est dessinée, deux rendus sont identiques, chaque effet s'écarte du rendu sans effet bien au-delà de la tolérance |
| `qr.test.ts` | Exports A4 et 10 × 15 à 300 DPI des trois types d'affiche : chaque module relu dans les pixels = celui de l'encodeur ; marge claire ; modules entiers ; taille ≥ demandée |
| `qr-decode.test.ts` | **Décodage indépendant** : `jsqr` (Apache-2.0, dépendance de développement) retrouve le contenu exact dans les exports A4 et 10 × 15 des trois types, sur papier texturé avec effets, avec un message accentué, à pleine et à demi-échelle (20 cas) |
| `journal-layouts.test.ts` | Journal d'emprises de chaque gabarit, deux orientations (`journal-layouts.json`) |
| `masks.test.ts` | Masques d'effet de la lumière (dorure, eau, lumières, nuit), composés par le chemin de l'export en mode `mask` : propriétés seulement, sans image de référence (§ 11) |
| `trace-hierarchy.test.ts` | Hiérarchie du tracé (#187) : défaut identique au pixel près, densité et épaisseur par famille mesurées par la terre nue restante, bout du trait ; couches et largeurs du style GPU (oracles relatifs, sans image de référence) |
| `bearing.test.ts` | Orientation de la carte (#187) : 0° identique au pixel près ; à 180°, carte retournée (moteur Fichier, et moteur GPU sur tuiles figées : sans décalage d'un pixel) ; à 45°, coins remplis |
| `layer-paint.test.ts` | Réglages par calque (#187) : défaut explicite identique au pixel près ; eau et parcs en contour (moins d'aplat, plus de terre) ; intensité (teinte mêlée à la terre) ; couches et couleurs du style GPU (oracles relatifs, sans image de référence) |
| `layers-more.test.ts` | Ponts, tunnels et calques du lot 4 (#187), sur une petite ville synthétique : lecture des données ; calques masqués et pont sans réglage identiques au pixel près ; chaque calque ajoute sa teinte ; tunnels masqués, en pointillés, estompés ; filets des ponts ; couches du style GPU et leur ordre (oracles relatifs, sans image de référence) |
| `shadows.test.ts` | Ombres portées (#187) sur deux bâtiments synthétiques : aucune ombre sans l'effet, côté réglé (sud-est, nord-ouest), plus haut ou plus long = plus d'ombre ; style GPU (couches sous les bâtiments, décalage exact à tout zoom) et rendu réel sur tuiles figées |
| `halftone.test.ts` | Trame en demi-teinte (#187), affiche composée par le chemin de l'export : réglages sans l'effet identiques au pixel près ; bord de la carte au papier et centre intact ; autour du repère, repère intact et coin au papier |
| `watercolor.test.ts` | Aquarelle (#187) : le lavis remplace l'aplat (moins de teinte pleine, gamme de teintes plus large), eau en contour inchangée ; style GPU (lavis, auréole, grain) et rendu réel sur tuiles figées |
| `coast.test.ts` | Ligne de côte (#187) : trait et double trait changent la rive (le double davantage), rien avec l'eau en contour ; couches du style GPU et leur ordre |
| `layer-order.test.ts` | Ordre des calques (#187) : ordre d'origine explicite identique au pixel près ; bâtiments ou eau au-dessus : leur teinte gagne ; couches GPU regroupées dans l'ordre choisi, liées ensemble, fond dessous |
| `print-tone.test.ts` | Tirages (#187) : sur l'affiche de l'export, néon sur la carte et textes intacts, linogravure en deux tons et repère intact ; carte GPU rendue : même tirage que la fonction seule ; carte GPU interactive : copie retaillée, masquée sans tirage |
| `map-labels.test.ts` | Noms sur la carte (#187), ville de test nommée (`tests/fixtures/named-osm.ts`) : noms dans la carte seulement, rues et taille en ajoutent, réglage coupé sans effet, repère dégagé ; moteur GPU : noms reçus, même tracé ; néon : détourage au fond de nuit ; lecture par une carte hors écran sur tuiles figées |
| `overflow.test.ts` | Débord du cadre (#187) : moteur Fichier, eau au-delà du cadre, rien au-delà de la portée, intérieur inchangé ; moteur GPU : masque reçu, même tracé, rien hors de l'eau ; repère au bord : entier avec le réglage ; distance à la forme (cercle) ; médaillon : l'eau sort du cercle, rien dans les coins du carré hors de portée, intérieur inchangé |
| `tilt.test.ts` | Perspective (#187) : 0° identique au pixel près ; ligne du centre inchangée, haut changé (moteur Fichier et export GPU) ; projection égale à `map.project` de MapLibre à 0,5 px près (30°, 45° tournée) |
| `ornaments.test.ts` | Ornements (#187) : bordure, cartouche et légende changent la carte et rien hors du cadre ; quatre roses différentes ; bordure sans effet sur carte tournée, cartouche sans effet sur un cœur |
| `night-city.test.ts` | Ville la nuit (#187) : terre de nuit, rues des deux classes en sodium, affiche inchangée hors de la carte ; style GPU : fond, couleurs des rues, couches de lueur |
| `rings.test.ts` | Ondes de distance (#187) : cercles dans la carte seulement, plus d'ondes plus de trait, distances écrites en plus ; chaque mode d'espacement, place des distances et style change le rendu ; affiche sans les nouveaux champs : rendu du mode automatique |
| `around-marker.test.ts` | Autour du repère et calques personnels (#187, lots 18 à 21) : loupe dans le coin choisi, rien hors de la carte ; dégradé (teinte près du repère, gris au loin) ; cœur et contour tracé différents du cercle ; zone teintée selon l'opacité, flèche et mot dans la carte seulement |
| `journal.test.ts`, `components.test.ts`, `dialogs.test.ts`, `dom.test.ts`, `slider-guard.test.ts` | Journal (positions attendues et élément le plus haut sur trois gabarits), composants Preact (« Plus de réglages », `Segmented`, `Toggle`, `Slider`, `ChoiceGrid`, `ColorField`), fenêtres modales (focus, Échap), socle DOM, garde des curseurs |

**Pourquoi une tolérance pour le GPU seulement** : le rendu WebGL logiciel (SwiftShader) lisse les bords des traits et des motifs ; les références GPU sont pourtant produites et rejouées dans la **même image de la CI** (même Chromium, même rendu) : l'écart attendu est nul, la tolérance n'est qu'une marge de sécurité. Elle est volontairement étroite : le test de sensibilité refuse toute valeur qui ne laisserait pas chaque effet la dépasser d'au moins deux fois. Les 75 références du moteur Fichier restent **sans tolérance**.

**Règle des références** : une affiche par **chemin de code** (gabarit, repère, papier, effet, composition, type d'affiche, format particulier…), jamais une par **valeur de catalogue** : thèmes, ambiances et formats sont des données, vérifiées sous Node.

### 2.4. Bout en bout

Sur le site **construit** (`dist/`), page ouverte avec `?test`. Deux contrôles automatiques dans **chaque** parcours (`tests/e2e/support.ts`) : **aucune requête vers un tiers** (toute requête hors `127.0.0.1` est refusée et notée) et **aucune erreur de page**. La recherche de lieu est simulée ; le moteur Fichier et `tests/fixtures/osm.json` tiennent lieu de carte.

| Parcours | Couvre |
| :--- | :--- |
| 01 Premier lancement | Accord seul d'abord, ambiance, annulation, accord mémorisé et retirable |
| 02 Recherche et gestes | Recherche, Lecture protégée, Modifier, glisser, zoomer, repère ; barre des étapes masquée en Modifier (mobile) |
| 03 Ambiance, thème, police | Changements visibles et annulables ; sections repliables mémorisées ; polices du titre et du texte : la rangée défilante ne repart pas au début et garde le choix visible |
| 04 Textes et plaques | Saisie, lignes, taille, date ; plaque du titre en mode Illustration |
| 05 Illustration | Types d'affiche et sections ; prompt, import, qualité, cadrage, image conservée après rechargement |
| 06 Itinéraire GPX | Prompt, GPX collé, contrôles de vraisemblance, fichier |
| 07 Export | A4 et 10 × 15, PNG et PDF : dimensions, résolution ; Worker identique au fil principal |
| 08 Mes affiches et partage | Enregistrer, ouvrir, corbeille, remplacer ; tout exporter ; lien partagé ; relecture et réinitialisation |
| 59 Mes affiches : mise à jour (#193) | Enregistrer / Enregistrer sous / Abandonner les modifications ; remplacer une affiche par l'affiche en cours et Annuler ; renommer, dupliquer, rechercher, trier ; corbeille ; fichier d'affiche : import avec choix (Remplacer, Garder les deux, Ignorer), sélection, fichier identique |
| 09 Annuler / rétablir | Historique après rechargement ; migrations `cms3.*` et base v1 |
| 10 Hors ligne et mise à jour | Démarrage depuis le cache, export hors ligne, bandeau de mise à jour (service worker réel, `?test&sw`) |
| 11 Accessibilité au clavier | Barre d'étapes au clavier (motif `tablist`, un seul arrêt de tabulation), ordre de tabulation, onglets reliés à leur panneau (noms, contrastes et identifiants : parcours 19) |
| 12 Fenêtres et palette | Aperçu au mur, couleurs d'après une photo ; inspecteur : chaque section du journal ouvre son champ |
| 13 Variantes et Express | Grille, adoption annulable, aucune tâche longue, **9 vignettes ≤ 2,5 s** ; Express en cinq gestes (l'histoire d'abord : 9 histoires, « Passer » ne change rien) ; « Plus tard » sans rien perdre |
| 14 Série | Créer, ajouter, style commun, export, configuration, rechargement, annuler un ajout |
| 15 À propos et essais | Fenêtre, procédure guidée, « Lancer les essais » (rapport, affiche intacte), annulation ; **écrit `perf-report/essais-ci.json`** (tendance, § 8.5) |
| 16 Captures du panneau | § 2.5 |
| 17 Son et souvenir | Code QR : lien, message, légende, emplacement, déplacement en Modifier, clavier, annuler |
| 18 Décrire en mots | Chargement à la demande, prompt, réponses tronquée, hostile, propre ; adoption puis annulation = document identique |
| 19 axe-core | `@axe-core/playwright` (MPL-2.0, dépendance de développement) : **4 étapes × 3 types d'affiche**, sections ouvertes (un test par type), puis la page entière, la demande d'accord, « À propos et dépannage », Express et l'aperçu au mur ; **échec sur « serious » et « critical »** ; défaut injecté détecté ; **thèmes de l'interface Clair, Papier et Minuit** (panneau des 4 étapes et Préférences) ; identifiants uniques dans la page. Aucune exception à ce jour (`EXCEPTIONS`, avec issue de suivi) |
| 20 Réglages dépendants | Chaque règle de `DepNote` et de section masquée **avec et sans sa condition**, bouton de résolution compris : parcs hachurés, contour, points, lueur sur fond clair, rayon du repère, sous-titre (Souvenir), Lettres, ordre des lignes, six lignes masquées, itinéraire en « Deux lieux », contour de la forme, repère sans carte |
| 21 Zone de sécurité | Trait à 5 mm de chaque bord pour les 4 formats × 2 orientations, aperçu seulement, état mémorisé ; éléments signalés et conseil « sans marge » en 10 × 15 |
| 22 Histoires | Neuf cartes ; « Histoires », « Vos textes » et « Réglages de l'allure » repliés par défaut ; une histoire = textes et ambiance en **une** étape annulable et rétablissable ; noms saisis et date conservés  ; type d'affiche jamais changé en silence |
| 23 Chronologie | Six lieux au plus ; nom et date de chaque lieu ; monter / descendre ; style du trait (droit, arc, plein, couleur) visible seulement avec la liaison ; « Cadrer tous les lieux » annulable ; l'histoire « Notre parcours » active numérotation et liaison, annulable ; Modification › Repère : le sélecteur « Quel lieu placer ? » (1 à 3) pose seulement le lieu choisi ; gabarit « Frise » (frise, numéros forcés, jamais proposé seul) ; groupes de 1ᵉʳ niveau « Plusieurs lieux », « Itinéraire » (parcours 06, 08, 20) et « Titre et sous-titre » (parcours 04) |
| 24 Registre des réglages | Pour les 3 types d'affiche × 4 étapes, sections dépliées : chaque entrée du registre (`src/content/settings.ts`) désigne un élément présent du panneau, chaque `data-k` du panneau a une entrée (#166, D8) |
| 25 Badges d'incompatibilité | Aucun badge par défaut ni pour un réglage seulement disponible ; badge sur « Plus de réglages » repliée et sur l'onglet d'une étape non affichée ; libellés « sans effet » et « peu visible » ; le badge mène au réglage (focus, contour) ; mention de partage liée au bouton (#166, D9) |
| 26 Palette de commandes | Téléphone : loupe visible panneau réduit, plein écran, champ au focus, recherche, bascule directe (une étape d'historique, palette ouverte, second toucher annule), récents, retour Android ; navigation vers un curseur ; réglage sans objet grisé avec sa raison ; commande qui ferme ; ordinateur : Ctrl + K, « / » hors d'un champ, Échap rend le focus ; axe-core et cibles de 48 px (#166) |
| 27 Guides magnétiques | Glisser un texte : ligne de l'axe pendant le geste, accroche, ligne effacée au lâcher ; Alt : pas d'aimantation (cibles testées sous Node, `snap.test.ts`) (#166) |
| 28 Écrire sur l'affiche | Téléphone : toucher choisit, second toucher ouvre la barre (champ nommé, focus), aperçu zoomé, frappe suivie, ✓ = une étape d'historique, ✕ annule, ‹ ›, retour Android ; ordinateur : double-clic, barre sous le texte, Entrée, Échap. Le clavier virtuel n'étant pas émulé : parcours guidé du § 10.2 (#166, D10) |
| 29 Recettes de style | Enregistrer, appliquer (une étape annulable), comparer, lien `#s=`, fichier `.cms-style.json` |
| 30 Onde sonore | MP3 → onde, réglages, déplacement en Modifier, fichier oublié, WAV refusé |
| 31 Lumière, Présentoir, vidéo | Fenêtre Lumière (effets combinables, jour et nuit, mouvement réduit, repli CSS) ; Présentoir (accord réseau au clic, rien d'écrit ni de téléchargé, lien invalide) ; vidéo MP4 H.264 ou raison affichée ; axe-core |
| 32 Lien de la 2.3.0 | Un lien partagé par la 2.3.0 s'ouvre sans erreur ni changement et se re-partage à l'identique |
| 33 Zoom de la vue | En Modifier, + et − zooment l'affiche entière, « Déplacer la vue », retour à 1 à la sortie |
| 34 Inspirez-moi et réglages | « Inspirez-moi » : trois onglets ARIA, un seul panneau monté, flèches du clavier, onglet mémorisé ; « Plus de réglages » de L'allure en groupes nommés repliés séparément, mémoire de l'étape conservée (#182, A et B) |
| 35 Premier écran et palette | « Par où commencer ? » : Express ou Atelier complet, palette mise en avant ; critère d'acceptation : une affiche exportable sans ouvrir un seul groupe replié ; aide après inactivité une seule fois, jamais si la palette a servi (#182, D) |
| 36 Sélection contextuelle | Toucher le code le choisit, toucher à vide revient à la carte, aucun sélecteur ; toucher un texte le choisit et le rend déplaçable ; repère et tracé sont des commandes ; glisser un texte dès le premier geste (#182, E) |
| 37 Retours d'état et Préférences | Renvoi des textes vers L'allure ; Annuler et Rétablir en groupe nommé ; deux canaux de message (bref et bandeau) ; Préférences (moteur, accord, taille du texte) ; **thème de l'interface** (4 thèmes, appliqué tout de suite, gardé après rechargement) ; cibles tactiles de 48 px (#182, C, F à I ; #184) |
| 38 Recherche de réglages | Saisie courante : peu de réponses, regroupées, partie trouvée en évidence ; vocabulaire de l'utilisateur ; « police » : raccourcis vers la police du titre et celle du texte ; sans réponse, la phrase part dans « Décrire en mots » (#182) |
| 39 Composition | Carte + illustration : forme, taille, position, jonction et échange des rôles (#182) |
| 40 Hiérarchie du tracé | Épaisseur par famille de voies, densité (curseur Chemins masqué), bout du trait, annulation (#187) |
| 41 Orientation de la carte | Curseur et libellé du sens, « Nord en haut », déplacement au clavier qui suit l'écran sur une carte tournée, annulation (#187) |
| 42 Réglages par calque | Traitement (aplat, hachures, pointillés, contour) qui écrit les effets de tracé, intensité, couleur, calque masqué qui replie ses réglages, annulation (#187) |
| 43 Ponts, métro, nature, ferries | Ville de test enrichie (pont, tunnel, tram, métro, ferry, zone humide, champ) : ponts soulignés, tunnels masqués, trois calques nouveaux affichés (réglages dépliés, aperçu changé), intensité, relecture, annulation (#187) |
| 44 Ombres portées | Effet qui change l'aperçu et déplie direction et longueur, direction lue en clair, note « sans effet » et son correctif quand les bâtiments sont masqués, relecture, annulation (#187) |
| 45 Trame en demi-teinte | Effet qui change l'aperçu et déplie ses réglages, départ, taille des points et étendue qui redessinent, relecture, annulation pas à pas (#187) |
| 46 Aquarelle | Effet qui change l'aperçu, note « sans effet » quand ni l'eau ni les parcs ne sont en aplat et son correctif, relecture, annulation (#187) |
| 47 Ligne de côte | Curseur sans trait par défaut, aperçu changé, double trait affiché seulement avec un trait, relecture, annulation (#187) |
| 48 Ordre des calques | Flèches (le focus suit en bout de liste), aperçu changé, glisser-déposer, relecture, annulation, ordre d'origine (#187) |
| 49 Tirages | Aucun par défaut ; chaque tirage change l'aperçu et affiche sa note ; relecture ; annulation ; « Aucun » rend la carte d'origine au pixel près (#187) |
| 50 Noms sur la carte | Ville nommée : coupés par défaut, chaque genre change l'aperçu, taille affichée avec des noms, relecture, annulation (#187) |
| 51 Débord du cadre | Eau qui déborde change l'aperçu, portée affichée avec l'option, repère qui dépasse, relecture, annulation (#187) |
| 52 Perspective | À plat par défaut, le curseur incline la carte et change l'aperçu, note en perspective, relecture, annulation (#187) |
| 53 Loupe : contraste | Loupe de « Voir l'affiche seule » dans les quatre thèmes : commandes, badge et consigne à 4,5:1 au moins (fond composé sur blanc) ; régression des thèmes Clair et Papier (texte sombre sur verre sombre) |
| 54 Ornements | Style de la rose avec la rose seulement, chaque ornement change l'aperçu, note, relecture, annulation (#187) |
| 55 Ville la nuit | Aperçu de nuit, note avec l'effet, relecture, annulation (#187) |
| 18 (suite) | Création d'ajouts par noms de lieux : rien cherché avant « Adopter », Nominatim simulé, itinéraire + zone + mot + flèche posés en une étape annulable, lieu introuvable signalé |
| 56 Ondes de distance | Aperçu, réglages avec les ondes seulement, pointillés, relecture, annulation (#187) ; espacement (pas fixe, progressif, temps de marche, distances saisies), étiquettes et style |
| 57 Aperçu fidèle | Moteur GPU : carte interactive au zoom de l'affiche (mêmes tuiles que l'export et la loupe), cadre de référence réduit à l'aperçu, densité compensée ; un changement de tirage redessine aussitôt la carte interactive ; vignette de Mes affiches avec le tirage (#189) |
| 58 Autour du repère, calques personnels | Loupe (réglages avec la loupe seulement, coin, annulation) ; couleur en dégradé ; halo en cœur puis tracé à la souris et au clavier (Entrée) ; zone dessinée, quartier choisi par son nom (Nominatim simulé, contour demandé), liste unique « Mes ajouts », réglages communs puis propres (traitement, nom écrit), masquage, retouche à la poignée et au clavier, Suppr, retrait ; flèche glissée, Échap ; mot posé d'un toucher ; « Néon qui clignote » proposé avec le tirage néon seulement (#187, lots 18 à 22) |
| transverse-csp | Aucune violation de la CSP sur un parcours complet |

Réglages Playwright (`playwright.config.ts`) : `forbidOnly` en CI, **1 relance** en CI (un test qui ne passe qu'à la relance est traité comme instable, § 8.4), 2 workers, traces désactivées, capture d'écran en cas d'échec.

### 2.5. Captures du panneau

Parcours 16 : 28 captures, **tolérance nulle**, à 412 × 892 et en deux colonnes : les quatre étapes en mode Carte (sections repliées puis dépliées), la section Illustration en Carte + illustration, L'allure en mode Illustration, Modifier, « À propos et dépannage ». L'aperçu, les canevas et la galerie de Variantes sont masqués (déjà couverts par les références). Comme les références, elles ne valent que pour le Chromium de l'image Docker. **C'est le filet de toute modification de `css/app.css` et de `css/parts/`.**

### 2.6. Validation sur appareil

Hors CI, à chaque porte, par le propriétaire sur l'**Appareil S2x** et le site publié : scénario « Lancer les essais » (3 passages, médiane et pire cas, rapport Markdown à coller dans l'issue de la porte), procédure guidée (ouverture à froid, geste au doigt, liste de contrôle), parcours complet, impression et scan. Détail au § 5.3 et au § 10.

### 2.7. Où placer un test

| La vérification porte sur… | Étage |
| :--- | :--- |
| Une fonction sans DOM (calcul, validation, prompt, lecture d'une réponse, géométrie) | Unitaire sous Node |
| Une donnée de catalogue (thème, ambiance, format) | Unitaire sous Node (`catalog.test.ts`) |
| Un pixel de l'affiche (nouveau chemin de dessin) | Rendu : une **référence** de plus |
| Un composant d'interface isolé (focus, rôle, état) | Rendu (`components.test.ts`, `dialogs.test.ts`) |
| L'apparence du panneau | Captures du panneau |
| Un enchaînement à travers l'interface, le stockage, le service worker, un fichier produit | Bout en bout |
| Une règle d'architecture ou un plafond | Statique |
| Un temps sur l'appareil, un geste réel, une impression, un scan | Validation (avec, si possible, une mesure dans le scénario d'essais) |

---

## 3. Oracles

| Oracle | Juge | Tolérance | Mise à jour |
| :--- | :--- | :--- | :--- |
| Affiches de référence (`tests/browser/refs/`, 75 PNG) | Rendu de l'affiche | Aucune | Lancement « refs » de la CI ou `npm run test:refs:docker` ; relecture des images dans la PR |
| Oracle de mise en page (`tests/node/__snapshots__/layout-oracle.json`) | Sortie de `geom()` sur 1 134 cas (gabarits, orientations, formats, marges, dédicace, Deux lieux, compositions) | Égalité stricte | Régénéré seulement pour un changement de géométrie déclaré |
| Instantanés de gabarits (`layout.test.ts.snap`) | Géométrie arrondie de chaque gabarit | Égalité | `vitest -u`, relu dans la PR |
| Journal par gabarit (`journal-layouts.json`) | Emprises de chaque élément | Égalité | Régénéré avec les références |
| Captures du panneau (28 PNG) | Apparence de l'interface | Aucune | Lancement « refs » de la CI (`npm run test:captures:docker`) |
| Affiches de référence du moteur GPU (`tests/browser/refs-gpu/`, 10 PNG) | Rendu MapLibre sur tuiles figées (`tests/fixtures/tiles/`) | **Bornée, ces références seulement** : un pixel est différent si un canal s'écarte de plus de 8 ; au plus 0,02 % de pixels différents (≈ 100 pixels à 620 × 877) | Lancement « refs » de la CI (`npm run test:refs`) ; tuiles : `npm run tiles:gpu`, empreinte à reporter dans `gpu-tiles.test.ts` |
| Tuiles vectorielles figées | `tests/fixtures/tiles/14/*/*.pbf`, 12 tuiles encodées par `scripts/make-gpu-tiles.mjs` | Octet pour octet | `npm run tiles:gpu` ; toute modification change les 10 références GPU |
| Tendance de performance | Médianes du scénario « Lancer les essais » joué en CI, comparées à `tests/perf/baseline.json` | Alerte au-delà de **+30 %** (et 50 ms d'écart) ; informative, jamais bloquante | `node scripts/perf-trend.mjs --adopt` à chaque porte, après relecture de l'artefact |
| Réponses d'IA (`tests/fixtures/describe/` + `cases.json`) | Lecture et application des réponses | Attentes écrites par cas | Ajout d'un fichier et de son attente ; réponses réelles ajoutées à chaque porte |
| Invariants | Propriétés générales : document d'origine intact, prototype intact, aucun champ hors liste blanche, résultat valide pour le schéma, Adopter puis Annuler = identique | — | Écrits une fois, appliqués à chaque nouvelle entrée |
| Encodeur QR | Modules relus dans les pixels exportés (`qr.test.ts`) | Exact | — |
| Lecteur QR indépendant (`jsqr`) | Contenu décodé dans l'export réel (`qr-decode.test.ts`) | Égalité du texte | — |
| Budgets de poids (`site.test.ts`) | Poids du site construit | Plafond | Relèvement justifié dans la PR, validé par le propriétaire |
| Budgets de temps (`src/core/perf.ts`) | Temps sur l'Appareil S2x | Plafond (médiane de 3 passages) | Décision du propriétaire |

**Données de test versionnées** (`tests/fixtures/`) : `osm.json` (ville synthétique : fleuve à îles, toutes les classes de rues, parcs, 300 bâtiments), `docs-v1/` (58 documents v1 réels), `doc-v1-default.json`, `layouts/`, `qr/`, `trace/`, `wave/`, `chrono/`, `share/` (lien 2.3.0), `tiles/`, `audio/`, `describe/` (46 réponses), `wiki_blois.json`.

---

## 4. Matrice de traçabilité exigences → vérifications

Exigences du [dossier technique, § 2](dossier-technique.md#2-exigences). **A** = automatique en CI ; **V** = validation sur appareil à la porte.

| Exigence | Vérification | Mode |
| :--- | :--- | :--- |
| E1 Licence | Revue de toute nouvelle dépendance (`package.json`, `lib/`) ; CSP limitée aux hôtes ouverts (`site.test.ts`) | A + revue |
| E2 Navigateurs | Chromium en CI ; Safari iOS et Firefox à la porte | A (Chromium) + V |
| E3 Aperçu = export | 75 références composées par le chemin de l'export ; parcours 07 (Worker = fil principal) | A |
| E4 Moteurs | Moteur Fichier : références et parcours ; moteur GPU : 10 références sur tuiles figées (`gpu.test.ts`) ; **tuiles OpenFreeMap réelles : porte** | A + V (tuiles réelles) |
| E5 Gabarits | Oracle de mise en page, registre, essai d'un gabarit en un fichier, une référence par gabarit | A |
| E6 Coordonnées | `geo.test.ts` (DMS) ; `coords.test.ts` (45 saisies acceptées et refusées) ; `geocoder.test.ts` (recherche de lieu) | A |
| E7, E8 | Références (aucun libellé) ; parcours 01 | A |
| E9 Export | `encode.test.ts`, `geo.test.ts` (`exportSpec`), parcours 07 ; A3 et 50 × 70 à la porte | A + V |
| E10 Livraison | Build en CI, parcours sur `dist/`, `site.test.ts` | A |
| E11 Mobile | Tous les parcours en émulation de l'Appareil S2x ; captures mobile et deux colonnes | A + V |
| E12 Hébergement | Job `publish`, préversion `/pr-N/` par PR | A |
| E13 Attribution | Références (mention inscrite) | A |
| E14 Vie privée | Chaque parcours refuse et note toute requête tierce ; parcours 01 (rien avant l'accord) ; CSP | A |
| E15 Sécurité | CSP statique et à l'exécution ; 15 réponses hostiles ; bornes des échanges (`schema.test.ts`, parcours 08) | A |
| E16 Accessibilité | Parcours 11 (clavier) ; **parcours 19 (axe-core, 4 étapes × 3 types et fenêtres, badges, mini-barre et barre d'écriture, 3 thèmes de l'interface, identifiants uniques)** ; parcours 37 (cibles de 48 px) ; parcours 26 (palette : axe-core, cibles de 48 px) ; `dialogs.test.ts` ; lecteurs d'écran à la porte | A + V (lecteurs d'écran) |
| E17 Hors ligne | Parcours 10 ; liste `APP` | A + V (installation réelle) |
| E18 Performance | 9 vignettes ≤ 2,5 s en CI (parcours 13) ; aucune tâche longue (parcours 13) ; **tendance du scénario d'essais en CI (informative, +30 %)** ; tous les budgets sur l'Appareil S2x | A partiel + V |
| E19 Poids | `site.test.ts` (démarrage ≤ 260 Ko compressés, palette et barre d'écriture hors du démarrage, palette ≤ 6 Ko) | A |
| E20 IA | `describe.test.ts`, `route.test.ts`, `illus.test.ts` ; parcours 06, 18 ; trois réponses réelles (Claude, ChatGPT, Gemini) à la porte 4 | A + V |

---

## 5. Plan d'IVV

### 5.1. Intégration

* **Une branche par lot ou par correction**, une pull request vers `main`, fusionnée **seulement sur CI verte**. Pas de branche d'intégration longue : chaque PR est intégrée et publiée en préversion (`/pr-N/`) dès qu'elle est verte.
* **Ordre d'intégration** dans un lot : de bas en haut des couches (`content` → `core` → `render` → … → `ui`), chaque couche avec ses tests, pour qu'un échec désigne la couche fautive.
* **Points d'intégration sensibles**, chacun couvert par un test dédié :

| Point | Risque | Test |
| :--- | :--- | :--- |
| Page ↔ Worker d'export | Fichier différent selon le chemin | Parcours 07 (identité octet pour octet) |
| Document ↔ stockage | Perte de données à une migration | `migrations.test.ts`, parcours 09 |
| Site ↔ service worker | Fichier manquant hors ligne, cache périmé | `site.test.ts` (liste `APP`), parcours 10 |
| Démarrage ↔ morceaux à la demande | Module chargé trop tôt ou introuvable | `site.test.ts` (absents du démarrage), parcours 05, 17, 18 |
| Interface ↔ journal d'emprises | Toucher qui n'ouvre pas le bon réglage | Parcours 12 (inspecteur) |
| Application ↔ services tiers | Requête avant l'accord | Chaque parcours (requêtes tierces notées), parcours 01 |

### 5.2. Vérification (CI, à chaque pull request)

**Critères d'entrée** : branche à jour de `main`, `npm test` vert en local pour ce qui est exécutable localement.

**Contrôles**, dans l'ordre de chacun des trois lots du job `e2e-lot` : dépendances (`npm ci`) → types et Vitest Node et navigateur avec couverture (lot 1 seulement) → construction → Playwright (`CMS_E2E=core`, un tiers des parcours : `--shard=N/3`) → tendance de performance ; le contrôle `e2e` (exigé par la protection de branche) réussit si et seulement si les trois lots réussissent ; le job `ivv`, en parallèle : construction → Playwright (`CMS_E2E=ivv`). Seuils de couverture : **80 % des lignes** de `src/core` et de `src/render`, chacun (`vitest.config.ts`).

**Critères de sortie** (définition de « terminé » d'une PR) :

- [ ] CI verte, sans relance nécessaire.
- [ ] Références et captures identiques, ou écart **déclaré** dans la description de la PR, régénéré en CI et relu image par image.
- [ ] Nouveaux tests au bon étage pour chaque comportement ajouté ou corrigé (§ 7.3).
- [ ] Budgets de poids tenus, ou relèvement justifié et validé.
- [ ] Dossier technique, guide de l'utilisateur et ce document à jour.
- [ ] Préversion `/pr-N/` ouverte au moins une fois sur téléphone pour un changement visible.

### 5.3. Validation (à chaque porte)

Une **porte** clôt un horizon et publie une version mineure. Elle est conduite dans une issue dédiée, qui liste les cases ci-dessous.

| Étape | Qui | Comment | Critère |
| :--- | :--- | :--- | :--- |
| 1. Vérification consolidée | CI | Lancement « refs » sur `main` : aucune image modifiée | Références et captures stables dans l'image de la CI |
| 2. Préparation | Claude | Mesures et cartes de la procédure guidée à jour pour les fonctions de l'horizon | Chaque nouveau budget a sa mesure |
| 3. Budgets | Propriétaire | « Lancer les essais » deux fois (repos de 2 min entre les deux), rapport collé dans l'issue | Médianes sous les budgets (dossier, § 12.1) |
| 4. Parcours complet | Propriétaire | Sur téléphone, site publié : les quatre étapes, Variantes, Série, Mes affiches, annuler après rechargement, hors ligne, fonctions de l'horizon | Aucun écart |
| 5. Validations physiques | Propriétaire | Impression, scan d'un QR imprimé, réponses réelles d'IA, gestes au doigt | Liste du § 10.2 pour l'horizon |
| 6. Clôture | Claude | Version dans `package.json`, réponses réelles ajoutées aux fixtures, revue mise à jour, issues fermées | Étiquette `vX.Y.Z` posée par la CI |

### 5.4. Jalons

| Jalon | Déclencheur | Vérification | Validation |
| :--- | :--- | :--- | :--- |
| Push sur une PR | Chaque commit | CI complète, préversion `/pr-N/` | — |
| Fusion d'un lot | CI verte | CI sur `main`, publication ; la version `X.Y.0-alpha.N` est celle de `package.json`, changée à la main dans la PR du lot, et la CI en pose l'étiquette | Optionnelle (préversion) |
| Porte | Tous les lots fusionnés | Lancement « refs » sur `main` | § 5.3, version `X.Y.0` |
| Montée de Playwright ou de Chromium | PR dédiée | Régénération complète des références et captures | Relecture des images |

---

## 6. Environnements et données

| Élément | Valeur | Raison |
| :--- | :--- | :--- |
| Image CI | `mcr.microsoft.com/playwright:v1.65.1-noble` | Navigateur, polices système et bibliothèques figés : condition des comparaisons au pixel près |
| Node | 22 | Même version en local et en CI |
| Playwright | `@playwright/test` 1.65.1, même version que l'image | Une montée de version est une PR à part qui régénère références et captures |
| Émulation | 412 × 892, densité 3,5, tactile, `fr-FR`, `Europe/Paris` | Appareil de référence |
| Réseau | Tout hôte hors `127.0.0.1` refusé | Déterminisme (P6) et contrôle de la vie privée (E14) |
| Crochets | `?test` (façade `window.__cms`), `__cmsTestConfig` (délais abaissés), `?test&sw` (service worker actif) | Le site publié n'expose aucun nom global |
| Local | `CHROME=/chemin` pour un autre navigateur | Essai seulement : les références ne valent que dans l'image Docker |

Les tests n'atteignent l'application **que** par la façade de test et l'interface ; ils préparent l'état par `openApp` (`tests/e2e/support.ts`), jamais par un script qui écrit dans le stockage.

---

## 7. Processus : une évolution de bout en bout

### 7.1. Flux d'activité

```mermaid
flowchart TD
  A["Issue : besoin, critères d'acceptation"] --> B["Analyse d'impact : matrice § 7.3"]
  B --> C["Choix des oracles et écriture des tests (rouges)"]
  C --> D["Implémentation, couche par couche"]
  D --> E{"npm test local vert ?"}
  E -- non --> D
  E -- oui --> F["Pull request : écarts visuels déclarés"]
  F --> G["CI : types, build, Node, navigateur, Playwright"]
  G -- "échec non voulu" --> D
  G -- "écart visuel voulu" --> H["Lancement « refs » de la CI : images régénérées et committées sur la branche"]
  H --> I["Relecture image par image dans la PR"]
  I -- "écart refusé" --> D
  I -- accepté --> G
  G -- vert --> J["Préversion /pr-N/ sur téléphone"]
  J --> K["Documentation à jour, revue"]
  K --> L["Fusion sur main : publication, étiquette de la version de package.json"]
  L --> M["Porte : validation sur appareil, version X.Y.0"]
```

### 7.2. Avant l'évolution

1. **Partir d'une base verte** : `main` à jour, `npm test` vert. Un test rouge au départ se corrige d'abord, dans une PR à part.
2. **Écrire les critères d'acceptation** dans l'issue, en termes vérifiables (« 9 vignettes en ≤ 2,5 s », « Adopter puis Annuler rend un document identique »).
3. **Analyser l'impact** avec la matrice du § 7.3 : quels tests changent, lesquels s'ajoutent, quelles références bougent.
4. **Choisir l'oracle** de chaque critère (§ 3). Si aucun n'existe, le créer d'abord (exemple : les captures du panneau ont été posées avant toute réorganisation de la feuille de style).
5. **Écrire les tests**, rouges, au bon étage (§ 2.7). Pour une anomalie : le test qui la reproduit, d'abord (P7).
6. **Déclarer** dans la future PR si l'évolution change des pixels de l'affiche ou du panneau.

### 7.3. Matrice : type d'évolution → tests à écrire ou mettre à jour

| Évolution | Tests à écrire ou adapter | Oracles touchés |
| :--- | :--- | :--- |
| Nouveau champ du document | Défaut, bornes, lecture indulgente (`schema.test.ts`) ; aller-retour lien et fichier | Aucun si le rendu ne change pas |
| Renommage ou changement de valeur enregistrée | `MIGRATIONS[n]` + `migrations.test.ts` (exhaustivité, 58 documents v1) ; parcours 09 si la base change | Références identiques après migration |
| Nouveau gabarit ou nouvelle composition | Fichier de données + ligne du registre ; `layout-registry.test.ts` ; oracle de mise en page étendu ; une référence (`tests/fixtures/docs-v1/gabarit-<id>.json`) ; journal du gabarit ; emplacements QR (`qr.test.ts`) | Références (+1), oracle, journal |
| Nouvel effet, repère, papier, ornement (nouveau chemin de dessin) | Une référence par chemin ; s'il touche les deux moteurs, vérifier les deux | Références (+1) |
| Nouvelle entrée de catalogue (thème, ambiance, format) | `catalog.test.ts` seulement | Aucun |
| Modification du rendu existant | Aucun test nouveau ; écart déclaré | Références régénérées et relues |
| Nouvelle section ou commande d'interface | Parcours existant étendu ou nouveau parcours ; nom accessible (parcours 11) ; inspecteur si l'élément est sur l'affiche (parcours 12) ; inventaire de l'interface | Captures du panneau régénérées |
| Nouveau réglage ou commande du panneau | Une entrée dans `src/content/settings.ts`, puis `npm run registre` (index et inventaire) ; parcours 24 (le registre et le panneau se correspondent), `registre.test.ts` ; palette (parcours 26) si le réglage a des mots-clés | Inventaire de l'interface, captures du panneau |
| Modification de `css/app.css` ou de `css/parts/` | Aucun test nouveau | Captures identiques (refonte) ou régénérées (changement voulu) |
| Nouveau module chargé à la demande | `site.test.ts` (absent du démarrage, présent dans `APP`) ; parcours qui le charge | Budgets de poids |
| Nouveau service réseau | `connect-src` (`site.test.ts`) ; `needConsent()` ; parcours qui vérifie qu'aucune requête ne part avant l'accord ; réponses simulées | — |
| Nouvelle fonction d'IA externe | Prompt pur (taille, vocabulaire) ; lecture : fixtures propres, bavardes, tronquées, hostiles, hors vocabulaire ; invariants (§ 3) ; parcours | Fixtures `describe/` ou équivalent |
| Changement sensible en temps | Mesure dans `src/core/perf.ts` et dans le scénario d'essais ; test CI si mesurable sur la machine de CI (exemple : 9 vignettes) | Budgets de temps |
| Montée de dépendance | CI complète ; pour Playwright : PR dédiée, régénération complète | Références et captures |
| Correction d'anomalie | Test qui reproduit l'anomalie, au plus bas étage possible | Selon le cas |

### 7.4. Pendant

Boucle locale, du plus rapide au plus lent :

```bash
npm run test:node          # quelques secondes : à chaque modification
npm run typecheck
npm run test:render        # rendu (les références peuvent différer hors de l'image Docker : se fier à la CI)
npm run build && npm run test:e2e -- tests/e2e/07-export.spec.ts --trace off   # un parcours ciblé
npm test                   # tout, avant de pousser
```

Pour attendre une condition dans un parcours : `expect.poll` ou `page.waitForFunction`, jamais une attente fixe (`waitForTimeout`). `tests/e2e/support.ts` fournit les attentes courantes : `settled` (historique calme et à jour : remplace « 1,7 s pour que l'étape soit figée »), `stable` (l'affiche ne bouge plus : après Modifier, un changement de panneau), `saved` (affiche enregistrée : avant un rechargement) et `frames` (quelques images d'animation). Les sections repliées s'ouvrent comme le ferait l'utilisateur.

### 7.5. Après : régénérer, relire, documenter

1. **Écart visuel voulu** : lancer le workflow **Tests** à la main sur la branche avec l'option « refs » (`workflow_dispatch`). Le job `refs` régénère références et captures **dans l'image de la CI** et les committe sur la branche (jamais sur `main`). Ce commit ne relance pas la CI : relancer par un nouveau push.
2. **Relire chaque image modifiée** dans le diff de la PR et l'expliquer dans sa description (« 3 références ajoutées : `qr-carte`, … ; aucune modifiée »). Une image modifiée sans explication est un défaut.
3. **Instantanés et oracle** : régénérés seulement pour un changement de géométrie déclaré ; le diff est relu comme du code.
4. **Échec en CI** : l'artefact `captures-et-images-obtenues-<lot>` du lot en échec contient captures, rapport Playwright et images obtenues (`tests/browser/refs/actual/`).
5. **Documentation** dans la même PR (P8) : dossier technique (comportement), guide (commande, libellé), ce document (nouveau test, nouvel oracle, compte des tests dans la baseline).
6. **Préversion** : ouvrir `/pr-N/` sur téléphone pour tout changement visible.
7. **Fusion** sur CI verte ; publication automatique, et étiquette `vX.Y.Z-alpha.N` posée par la CI d'après la `version` de `package.json` (à changer dans la PR du lot).

### 7.6. Rôles

| Activité | Développeur (Claude) | CI | Propriétaire |
| :--- | :--- | :--- | :--- |
| Critères d'acceptation | Propose | — | Valide |
| Tests et oracles | Écrit | Exécute | — |
| Références et captures | Déclare | Régénère | Relit si l'écart est visible |
| Budgets de poids et de temps | Mesure, propose | Vérifie le poids | Décide d'un relèvement |
| Fusion | Prépare | Autorise (vert) | Approuve la PR |
| Validation de porte | Prépare les mesures et la procédure | Lancement « refs » | Exécute sur l'appareil |

---

## 8. Intégration continue

### 8.1. Déclencheurs et jobs (`.github/workflows/tests.yml`)

| Job | Quand | Ce qu'il fait | Limite |
| :--- | :--- | :--- | :--- |
| `e2e` | Chaque PR (ouverte, mise à jour, rouverte), chaque push sur `main` | Types, build, Vitest (Node, navigateur, couverture), Playwright, **tendance de performance** (informative) ; artefact `tendance-performance-<lot>` à chaque exécution, artefacts d'échec ; trois lots parallèles (`e2e-lot`), `e2e` en est le contrôle de synthèse | 10 min par lot |
| `ivv` | Idem `e2e`, **en parallèle** | Construction puis les parcours 19 (axe-core), 20 (réglages dépendants) et 21 (zone de sécurité) : `CMS_E2E=ivv`. Séparé de `e2e` pour garder celui-ci sous 3 min ; `publish` attend `e2e` et `ivv` | 10 min |
| `refs` | Lancement manuel, option « refs » | Régénère les références (moteur Fichier **et GPU**) et les captures dans l'image de la CI ; commit sur la branche lancée, jamais sur `main` | 10 min |
| `publish` | Après `e2e` vert, ou PR fermée | Écrit `gh-pages` (racine, `/pr-N/`, retrait à la fermeture) ; pose `vX.Y.Z` sur `main` ; poste le lien de préversion | 10 min |

* Un nouveau push annule l'exécution en cours de la même branche ; une seule écriture de `gh-pages` à la fois.
* Aucune publication pour une PR venue d'un fork.

### 8.2. Règle de fusion

Recommandé : protection de `main` avec le job `e2e` **obligatoire** et la branche à jour avant fusion. La CI est le seul juge (P1) : aucune fusion sur CI rouge, même « pour un test instable ».

### 8.3. Durées et budgets de la CI

| Étape | Durée visée |
| :--- | :--- |
| Job `e2e` complet | ≤ 3 min (plafond dur : 10 min) ; relevé au 05/12/2026 : **2 min 30 s** pour le lot le plus long (lot 1 : types et Vitest compris ; lots 2 et 3 : environ 1 min 45 s), contre 4 min 54 s avant le découpage en trois lots (#185). Job `ivv` (en parallèle) : 1 min 36 s |
| Vitest Node | ≤ 10 s |
| Playwright | ≤ 2 min |

Un test qui fait dépasser ces durées se justifie ou se déplace à un étage plus bas.

### 8.4. Tests instables

Un test qui échoue puis passe à la relance (la CI en accorde une) est **instable** : il est corrigé dans les 48 heures ou mis en quarantaine **par une issue**, jamais par un `skip` silencieux. Causes habituelles : attente fixe au lieu d'une condition, dépendance à l'ordre, horloge, animation.

**Sensibilités levées (#185)** : les captures du panneau (parcours 16) dépendaient du minutage sur un poste : le bandeau « Tuiles OpenFreeMap inaccessibles » s'affichait avec le moteur Fichier (défaut de `mlFail`, corrigé : un message du moteur GPU n'écrase plus l'état du moteur Fichier) et le résumé de « Mesures de performance » dépend de l'événement « inactive » de la carte GPU, aléatoire réseau coupé (résumé masqué). Elles passent maintenant dans l'image Docker de la CI sur un poste comme dans la CI (10 exécutions de suite). Les parcours 17, 23 et 36 attendaient des durées fixes (historique « figé », mise en page après Modifier) : ils attendent l'état observable (`settled`, `stable`) et ont réussi 10 exécutions de suite, reprises désactivées. Les captures se régénèrent toujours par le lancement « refs » de la CI.

---

### 8.5. Tendance de performance

Le parcours 15 joue « Lancer les essais » en CI (affiches de démonstration, 3 passages, moteur Fichier) et écrit `perf-report/essais-ci.json` et `.md`. L'étape **Tendance de performance** (`scripts/perf-trend.mjs`, toujours exécutée, **jamais bloquante**) compare chaque médiane à `tests/perf/baseline.json` : au-delà de **+30 %** (et 50 ms d'écart, sous lequel le bruit de la machine l'emporte), une annotation `::warning` et une ligne du résumé du job. Le rapport complet est publié en artefact `tendance-performance`. Ces temps sont ceux d'un exécuteur de CI partagé : ils ne remplacent ni les budgets ni le relevé sur l'Appareil S2x (§ 10.1) ; seule la **tendance** compte. **Référence** : `tests/perf/baseline.json`, adoptée le 02/12/2026 depuis le premier run de `main` du lot 2 (2.3.0-alpha.2) ; à chaque porte : relire l'artefact d'un run de `main` et adopter la référence : `node scripts/perf-trend.mjs --adopt perf-report/essais-ci.json`.

## 9. Mesures de la qualité

| Indicateur | Source | Valeur au 05/12/2026 | Seuil |
| :--- | :--- | :--- | :--- |
| Tests Node | Vitest | 957 verts | 100 % verts |
| Tests en navigateur | Vitest (Chromium de l'image de la CI) | 197 verts | 100 % verts |
| Références d'affiche | `tests/browser/refs/` | 75 identiques | 100 % identiques |
| Références du moteur GPU | `tests/browser/refs-gpu/` | 10, dans la tolérance | 100 % dans la tolérance |
| Violations axe-core « serious » / « critical » | parcours 19 | 0 | 0 |
| Tests Playwright | `playwright test --list` | 128 | 100 % verts, aucune relance |
| Captures du panneau | parcours 16 | 28 identiques | 100 % identiques |
| Couverture des lignes `core` / `render` | `npm run coverage` | ≥ 80 % chacun (96,8 % et 89,5 % au 05/12/2026 ; ensemble de src : 92,0 %) | 80 % |
| Durée du job `e2e` / `ivv` | GitHub Actions | 2 min 30 s (lot le plus long) / 1 min 36 s (en parallèle) | ≤ 3 min / 10 min |
| Poids de la feuille de style (minifiée) | `site.test.ts` | 49,3 Ko bruts, 10,9 Ko compressés | ≤ 50 Ko / ≤ 11 Ko |
| Poids au démarrage (page, script, feuille compressés) | `site.test.ts` | voir dossier technique, § 12.2 | ≤ 260 Ko / ≤ 710 Ko bruts |
| Budgets de temps tenus | Rapport « Lancer les essais » | Relevé par le propriétaire à chaque porte ; mesures 60 i/s et « Vidéo prête » de la porte 6 encore à relever (dossier technique, § 15) | 100 % |

Ces valeurs sont mises à jour dans l'en-tête de ce document à chaque porte.

---

## 10. Ce qui reste manuel, et pourquoi

### 10.1. Mesures de performance sur l'appareil

Les budgets de temps valent pour l'Appareil S2x, pas pour la machine de CI. Choix retenu : **un scénario dans l'application** (« À propos et dépannage › Lancer les essais », `src/features/perf-scenario.ts`) qui rejoue, sur des affiches de démonstration tenues en mémoire, la grille de Variantes, la Série de 6 vignettes, les exports A4 et 10 × 15, le réglage visible, un geste simulé, le code QR visible après la saisie et une réponse « Décrire en mots » adoptée (réponse fixe) ; 3 passages, médiane (jugée au budget) et pire cas, rapport Markdown ; les 5 derniers rapports sont gardés sur l'appareil. L'affiche de l'utilisateur n'est pas touchée (document prêté, enregistrement bloqué).

| Mesure | Rejouable par le scénario ? | Reste en procédure guidée |
| :--- | :--- | :--- |
| Réglage visible, Variantes, Série, exports, code QR visible, Décrire en mots (réponse fixe) | Oui | Recoupement à la main (cartes de la procédure guidée) ; la réponse réelle d'une IA se relève à la main |
| Geste sur la carte | En partie : événements simulés, ni pilote tactile ni écran | Geste au doigt, pour recouper |
| Ouverture | Non : il faut recharger la page | Ouverture à froid |
| Chaleur, mémoire | Non | Repos de 2 min puis second rapport |

Options écartées : piloter le Chrome du téléphone par USB (Playwright `connectOverCDP`) — matériel, maintenance et charge de débogage pour un relevé par porte ; à réévaluer si les relevés manuels deviennent plus fréquents qu'un par lot ou s'écartent de plus de 30 % entre deux relevés du même appareil. Lighthouse, WebPageTest, fermes d'appareils : mesurent le chargement, pas les actions, et exigent d'envoyer l'application à un tiers.

### 10.2. Validations physiques

| Domaine | Validation | Fréquence |
| :--- | :--- | :--- |
| Moteur GPU réel | Vraies tuiles OpenFreeMap : aperçu, gestes, export, Deux lieux, Carte + illustration (le style et les effets sont automatisés sur tuiles figées : `gpu.test.ts`) | Chaque porte |
| Impression | PDF chez un imprimeur, A3 et 50 × 70 sur iPhone, marges d'une imprimante de bureau, dorure et riso imprimés | Quand le rendu d'impression change |
| Code QR | Tirage 10 × 15 et A4 scanné par un autre téléphone (lien et message) ; le décodage de l'export est automatique (`qr-decode.test.ts`), le tirage et l'appareil photo ne le sont pas | Porte 4, puis si le QR change |
| IA réelles | Une réponse ChatGPT et une Gemini par fonction d'IA, ajoutées aux fixtures | Chaque porte qui touche un prompt |
| Gestes tactiles | Panneau coulissant, Modifier, pincement, appui long de Comparer, glisser des textes et du QR, guides magnétiques (ligne, accroche, vibration sous Android, second doigt) (iOS Safari, Chrome Android) | Chaque porte |
| Clavier virtuel (#166) | **Parcours guidé** sur l'Appareil S2x (Chrome Android) et un iPhone (Safari) : 1. Modifier, toucher le titre puis le retoucher : le clavier s'ouvre d'emblée, la barre d'écriture est collée au-dessus, l'affiche zoomée sur le titre reste visible au-dessus de la barre ; 2. taper : l'affiche suit chaque lettre (budget « réglage visible », 0,4 s) ; 3. ‹ › : passage au sous-titre et retour sans que le clavier se ferme ; 4. tourner l'écran clavier ouvert : la barre reste au-dessus du clavier, le zoom se recalcule ; 5. ✓, puis Annuler : une seule étape ; 6. retour Android (✕ sur iPhone) : texte d'avant ; 7. loupe de la palette : clavier ouvert d'emblée, résultats visibles entre le champ et le clavier, retour Android ferme la palette | Lot 1 de l'Horizon 5, puis chaque porte qui touche l'écriture ou la palette |
| Fonctions natives | Géolocalisation, calendrier natif, partage natif, collage d'image | Quand elles changent |
| Stockage | Quotas Safari iOS, effacement des images par Safari après 7 jours, navigation privée | Une fois par an |
| Lecteurs d'écran | VoiceOver et TalkBack | Chaque porte qui touche l'interface |
| Application installée | Installation, hors ligne, mise à jour après un vrai déploiement (Android, ordinateur, iOS) | Chaque porte |

---

## 11. Dette de test et plan d'automatisation

Vérifications jamais automatisées, par priorité. Les lignes P1 et P2 (coordonnées, accessibilité, réglages dépendants, zone de sécurité, géocodeur, moteur GPU, tendance de performance) sont **soldées** ; le tableau suivant garde leur réalisation comme référence.

| Priorité | Manque | Réalisation | Étage | État |
| :--- | :--- | :--- | :--- | :--- |
| P1 | Saisie des coordonnées (`parseCoords`) | `coords.test.ts` : 25 cas acceptés, 20 refusés ; la fonction est extraite sans changement de comportement dans `src/core/geo/coords.ts` | Node | Fait |
| P1 | Accessibilité au-delà des contrôles du parcours 11 | Parcours 19 : `@axe-core/playwright` sur les 4 étapes × 3 types, fenêtres ouvertes ; échec sur « serious » et « critical » ; 0 violation, 0 exception | Bout en bout | Fait |
| P2 | Réglages dépendants (masqué / note + bouton) | Parcours 20 : chaque règle avec et sans sa condition | Bout en bout | Fait |
| P2 | Zone de sécurité | `safe-zone.test.ts` (calcul extrait dans `src/core/geo/safe-zone.ts`) et parcours 21 (trait à 5 mm, 4 formats × 2 orientations) | Node + rendu | Fait |
| P2 | Géocodeur : débit, 429 / 403, 5xx, délais, cache | `geocoder.test.ts` : `fetch` et horloge simulés | Node | Fait |
| P2 | Moteur GPU (MapLibre) | `gpu.test.ts` : tuiles figées servies localement, 10 références avec tolérance bornée (§ 3) | Rendu | Fait |
| P2 | Tendance de performance en CI | Parcours 15 → artefact `tendance-performance-<lot>`, comparaison informative, alerte au-delà de +30 % (§ 8.5) | Bout en bout | Fait |

Reste à la porte (non automatisable) : tuiles OpenFreeMap réelles, lecteurs d'écran, budgets sur l'Appareil S2x (§ 10).

### Dette restante

| Priorité | Manque | Proposition | Étage |
| :--- | :--- | :--- | :--- |
| P3 | Formats A3 et 50 × 70, paysage | Parcours 07 étendu (dimensions seulement) | Bout en bout |
| P3 | Fichiers de configuration malformés, Ctrl + S | Parcours 08 étendu | Bout en bout |
| P3 | Collage d'image (presse-papiers) | Presse-papiers simulé | Bout en bout |
| P3 | sélection contextuelle, double toucher, textes déplaçables en détail | Parcours 02 étendu | Bout en bout |
| P3 | Perte de contexte WebGL | Extension `WEBGL_lose_context` | Bout en bout |
| P2 | Références pixel des masques d'effet (dorure, eau, lumières, nuit) | Produire `tests/browser/refs-masks/` dans l'image Docker de la CI : `masks.test.ts` ne vérifie aujourd'hui que des propriétés (encre dorée, absence de couleur) : les images ne sont comparées que si le dossier existe | Rendu |

---

## 12. Commandes

```bash
npm ci                         # dépendances (Node 22)
npm test                       # types, build, Vitest Node + navigateur avec couverture, Playwright : comme la CI
npm run typecheck              # tsc strict
npm run test:node              # Vitest sous Node
npm run test:render            # Vitest en navigateur (références)
npm run test:e2e               # Playwright sur dist/ (construire d'abord) ; test:e2e:core et test:e2e:ivv : les deux lots de la CI
npm run coverage               # Vitest avec couverture et seuils
npm run test:refs:docker       # régénère les références (moteur Fichier et GPU) dans l'image de la CI (local, Docker)
npm run test:captures:docker   # régénère les captures du panneau dans l'image de la CI (local, Docker)
npm run tiles:gpu              # régénère les tuiles figées du moteur GPU (puis reporter l'empreinte dans tests/node/gpu-tiles.test.ts et régénérer les références GPU)
npm run test:perf-trend        # compare perf-report/essais-ci.json à tests/perf/baseline.json (informatif)
```

En CI : workflow **Tests**, lancement manuel avec l'option « refs » pour régénérer et committer références et captures sur la branche.
