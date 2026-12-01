# Contribuer à City Map Studio

Spécification de référence : [`docs/dossier-technique.md`](docs/dossier-technique.md) ; tests, CI et flux d'une évolution : [`docs/strategie-tests-ivv.md`](docs/strategie-tests-ivv.md) ; usage : [`USER_GUIDE.md`](USER_GUIDE.md). Les évolutions prévues sont suivies dans les [issues](https://github.com/thiryyan/city-map-studio/issues).

## Règles non négociables
- **100 % open source** : aucune clé API, aucun service propriétaire (ni ArcGIS, ni Mapbox, ni Google Maps).
- **HTML, CSS et TypeScript**, en **modules ES** (`src/app/main.ts` et ses imports) ; les sources ne s'ouvrent plus telles quelles (fichiers `.ts`) : `npm run dev` construit le site puis le sert en http ; le site publié est construit par `npm run build` (`dist/` : un script de démarrage, des morceaux à la demande et une feuille minifiés, `sw.js` généré ; dossier § 7.8), puis publié par la CI sur la branche `gh-pages` (§ 7.6). Sources : `index.html`, `css/app.css`, `js/*.ts`. Chemins toujours relatifs (le site est servi sous `/city-map-studio/`). Le site construit (`dist/` : un script de démarrage en module ES et des morceaux chargés à la demande) se sert en http(s) : `file://` n'est plus pris en charge. Dépendances embarquées dans `lib/` (MapLibre, polices), chacune avec sa licence.
- **Mobile en priorité**, puis ordinateur. Interface en français.
- `drawPoster(ctx, W, H, pass, mapFn)` est la **seule** fonction de rendu de l'affiche : l'aperçu et l'export doivent rester identiques.
- Attributions : « © OpenStreetMap » (et « © OpenMapTiles » avec le moteur GPU) toujours inscrit sur l'affiche, mention complète active par défaut (`attributionText`) ; sources rappelées en légende sous l'aperçu, hors de l'affiche (`#map-credit`). Licences ODbL et CC-BY 4.0.
- **Aucune ressource tierce pour la présentation** (CDN de polices, de styles ou de scripts) : tout est servi depuis le dépôt (RGPD, cf. dossier E14). MapLibre vient de `lib/` seulement : aucun CDN, même de secours.
- **Accord préalable** : tout nouvel appel à un service tiers passe par `needConsent()` ; aucune requête externe avant l'accord de l'utilisateur (le parcours 1).
- **Nominatim** : requêtes uniquement à la demande (jamais pendant la frappe), une seule à la fois, toujours par `geocoder` (`src/services/geocoder.ts` : délai, une requête par seconde au plus, quota 429 / 403, cache, réponses validées).

## Sécurité, accessibilité
- **Poids et chargement à la demande** (#139) : le démarrage reste sous **185 Ko compressés** et le total (page + script + feuille) sous **520 Ko bruts** (`tests/node/site.test.ts`) ; on ne relève pas ces budgets. Un module qui ne sert pas au premier affichage (section Illustration, code QR, « Décrire en mots ») se charge par `import()` dynamique, à son premier usage (modèles : `src/ui/illustration-section.ts`, `src/ui/describe-fold.tsx`) ; le build en fait un morceau précaché pour le hors ligne. Le code du démarrage ne l'importe jamais statiquement.
- **Aucun script ni style en ligne** (ni `<script>` sans `src`, ni `style="…"`, ni `onclick="…"`, ni `innerHTML` avec des styles) : la CSP les bloque. Créer les éléments avec `h(tag, props, …enfants)`, les styles par le CSSOM (`el.style.x = …`) ou des classes.
- **Nouveau service réseau** : l'ajouter à `connect-src` dans la CSP de `index.html`, en plus de `needConsent()`.
- **Nouveau champ du document** (#125) : l'ajouter au schéma Valibot (`src/core/doc/schema.ts`, avec sa valeur par défaut `v.optional(…, défaut)`, ses bornes et sa liste) : types, valeurs par défaut et validation en découlent, il n'y a pas d'autre liste à tenir à jour ; sinon le champ est ignoré au chargement (enregistrement local, lien partagé, Mes affiches et fichiers passent tous par `parseDoc`). Un champ ajouté sans changer le sens des autres n'exige pas de migration (la valeur par défaut le complète). **Renommer ou déplacer un champ, ou changer une valeur enregistrée** : incrémenter `SCHEMA_VERSION`, ajouter `MIGRATIONS[n]` (`src/core/doc/migrations/`) avec des tables de correspondance exhaustives, et un test sur les documents réels (`tests/fixtures/docs-v1/`, `tests/node/migrations.test.ts`) ; les valeurs enregistrées sont en anglais kebab-case, les libellés affichés restent en français.
- **Nouvelle version de MapLibre** : remplacer `lib/`, mettre à jour `ML_VERSION` (aucun CDN : `lib/` est la seule source de MapLibre, CSP `script-src 'self'`).
- **Nouveau script** : l'ajouter aux `<script>` de `index.html`, à sa place dans l'ordre ; le build le reprend. **`VERSION`** (`sw.js`) et `build` (`src/core/cms.ts`) valent `0.0.0-dev` dans les sources et sont générés au build (`<version de package.json>+<empreinte>`, SemVer), comme la liste `APP` : seule la `version` de `package.json` se change à la main (dossier, § 7.8). Une nouvelle dépendance de `lib/` chargée au démarrage s'ajoute à la liste `app` de `scripts/build.mjs` (vérifié par `tests/node/site.test.ts`). Les utilisateurs se voient proposer « Mettre à jour » ; rien n'est rechargé sans leur accord (dossier, § 7.5).
- **Stockage** (#118) : préférences de l'appareil seulement dans `localStorage`, sous `cms:` (`src/core/prefs.ts`) ; documents, images et historique dans la base IndexedDB `city-map-studio` (`src/storage/`), au format PosterDoc ; ne jamais lire ni écrire `cityMapStudio.*`, réservé à la version classique publiée sur la même origine (tests/node/prefs.test.ts et le parcours 9, #100).
- **Fenêtre modale** : un `<dialog class="modal">` ouvert par `openDialog(id)` et fermé par `closeDialog(id)` (focus rendu) ; action de la touche Échap dans `dlgCancel`.
- Tout bouton de sélection (vignette, carte) est un `<button type="button">` avec `aria-pressed` (`pressed(b, on)`) ; tout champ a un nom accessible (`<label for>` ou `aria-label`).
- **Couleurs de l'interface** : passer par les variables de `:root` (`css/app.css`) ; texte 4,5:1 et composants 3:1 au moins, états inactifs compris (`--off`), vérifiés par l'ancien test `contrast.py`, retiré.
- **Grands formats** : ne jamais créer de canevas d'export plus grand que `exportSpec()` (limite `CANVAS_MAX_PX`) ni de carte WebGL de plus de `glMax()` px de côté (`renderMaplibreOffscreen` découpe en tuiles). Tout rendu MapLibre hors écran passe par `mlSnapshot` (file d'attente `gpuQueue` : un seul contexte hors écran à la fois).

## Gabarits (#140)
Un gabarit est un fichier de **données pures** (`src/content/layouts/<id>.ts` : zones par orientation en expressions texte, `traits`) et **une ligne** dans le registre (`src/content/layouts/index.ts`) ; une composition Carte + illustration, un fichier de `src/content/compositions/`. Aucune autre liste à tenir : la liste « Gabarit », le choix du schéma, les Variantes, les notes de l'interface et le dessin en sont déduits. **Le code ne teste jamais le nom d'un gabarit** (`tests/node/layout-registry.test.ts` le refuse) : il lit ses traits (`family`, `ring`, `frame`, `fade`, `letters`, `noSubtitle`, `fixedOrder`, `arc`, `rows`, `only`, `order`) ; un trait nouveau s'ajoute à `Traits` (`src/content/layouts/types.ts`), pas à un `if`. Un gabarit déclare aussi ses emplacements pour le code QR (`qr: qrCorners('map')`, § 8.5 du dossier technique) ; un identifiant nouveau s'ajoute à `QR_POS` (`src/content/enums.ts`). Syntaxe des expressions, variables et procédure : dossier technique § 4.1. Un changement de gabarit existant passe l'**oracle** (`tests/node/layout-oracle.test.ts`) : un écart n'est admis que justifié, déclaré et relu dans la pull request (régénérer l'empreinte avec `VITE_UPDATE_ORACLE=1`). Un nouveau gabarit ajoute une affiche de référence (`tests/fixtures/docs-v1/gabarit-<id>.json`, puis `npm run test:refs:docker`) et ses emprises (`VITE_UPDATE_JOURNAL=1`, `tests/browser/journal-layouts.test.ts`).

## Organisation
- `index.html` : balisage, CSP et métadonnées seulement. `css/app.css` : styles. `src/<domaine>/*.ts` : modules chargés dans l'ordre (dossier, § 3.2), organisés en sections `// ---------- Titre ----------`. Le code exécuté au chargement d'un fichier ne doit utiliser que les fichiers précédents.
- **Modules ES et couches** (#102, #118) : chaque fichier de `src/` importe ce qu'il utilise et exporte ce que les autres utilisent. Les dossiers sont des couches : `content` (données pures) < `core` < `render`, `services`, `storage` < `map` < `view` < `features` < `ui` < `app` ; un fichier n'importe que des couches inférieures (`tests/node/guards.test.ts`). Pour prévenir une couche supérieure, émettre un événement typé (`emit`), qu'elle écoute (`on`). Le registre `late` est supprimé : n'en ajouter aucun nom (plafond `tests/node/layers.max`). **Aucun fichier source au-dessus de 40 Ko** (`tests/node/guards.test.ts`) : découper par responsabilité.
- **Noyau de rendu** (#119) : `src/render` n'importe que `core` et `content`, sans `document`, `window` ni bus d'événements ; il lit le document par `src/core/scene.ts`. Tout ce qu'il dessine doit pouvoir s'exécuter dans le Worker d'export (`src/render/worker.ts`) : créer un canevas par `createCanvas` (`src/core/canvas.ts`), jamais par `document.createElement`. le parcours 7 compare le Worker au fil principal octet pour octet.
- **Document de l'affiche** (#118, #125) : `doc` se lit partout mais ne s'écrit que par `update(d => …)` (`src/core/doc/store.ts`), y compris un sous-objet obtenu par alias (`const P = posOf()` : `update(() => { P.x = v; })`). Garde-fous : `tests/node/guards.test.ts` (écritures directes) et, en mode test, une erreur de page « État modifié hors du magasin » à toute écriture faite ailleurs.
- **TypeScript** (#103) : tout `src/` est en TypeScript, vérifié en mode strict (`tsconfig.json`) ; un nouveau fichier s'écrit en `.ts` (`npm run typecheck` refuse un `.js` dans `js/`). Les imports gardent l'extension `.js` (`import {st} from './state.js'`) : esbuild et `tsc` la résolvent vers le `.ts`. Les types partagés sont exportés du module qui les définit (`PosterState`, `Colors`, `Route` dans `config.ts` ; `Rect`, `View`, `Geom` dans `geo.ts` ; `OsmData` dans `engines.ts`) ; les noms globaux (`CMS`, MapLibre, données du ciel) sont décrits par `src/types.d.ts`. Un module défini par `define` est réexporté depuis la valeur rendue (`const GEO = define('geo', …)`) pour que ses fonctions restent typées. `any` (ou le sac d'options `Opts`) pour les données externes (MapLibre, OSM, IndexedDB) et les options de tracé ; une valeur supposée présente (élément du balisage, contexte 2D) prend `!` là où elle est obtenue. `npm run typecheck` (`tsc`, sans sortie) tourne dans `npm run typecheck`.
- **Pas de registre global** (#125) : un module se lit par `import` (couche inférieure ou égale) ; une couche basse prévient une couche supérieure par un événement typé (`emit` / `on`, table `EventMap` de `src/core/events.ts`) ou par une demande nommée de `src/core/port.ts`. Une fonction pure gagne un test dans `tests/node/` (Vitest ; import direct du module). `scripts/check-layers.mjs` refuse tout « CMS. » dans `src/` (plafond 0).
- `window.__cms` expose l'état et les fonctions pour la console et les tests, seulement avec `?test` dans l'adresse (ou `localStorage['cms:debug']='1'`).
- `sw.js`, `manifest.webmanifest`, `icons/` : application installable et cache hors ligne.
- `lib/` : MapLibre GL JS 4.7.1 et sa licence BSD-3. `lib/sky/` : données du ciel (d3-celestial, BSD-3), chargées seulement par le gabarit Ciel. Pour changer de version, remplacer les fichiers et mettre à jour `ML_VERSION`.
- `lib/fonts/` : polices woff2 (paquets npm `@fontsource/*`, sous-ensembles latin et latin-ext), déclarées dans `lib/fonts/fonts.css`. Pour ajouter une famille : copier ses fichiers woff2 et sa licence `OFL.txt`, ajouter ses `@font-face` (avec `unicode-range`), puis l'entrée correspondante dans `FONTS`.
- `tests/` : la pyramide de tests ([stratégie de test](docs/strategie-tests-ivv.md)) : `node/` (Vitest sous Node), `browser/` (Vitest en Chromium : rendu et affiches de référence), `e2e/` (Playwright en TypeScript : dix parcours mobiles sur `dist/`, réseau coupé hors du site). Un parcours prépare l'accord et la proposition d'ambiance par `openApp` (`tests/e2e/support.ts`), pas par un script injecté qui écrit dans `localStorage`.

## Commandes
```bash
npm ci                           # dépendances (Node 22) ; navigateur : « npx playwright install chromium » (même version que la CI)
npm run build                    # site publié dans dist/
npm run dev                      # construit puis sert dist/ : http://localhost:8000 (relancer après chaque modification)
npm run typecheck                # tsc : types de src/ (strict)
npm test                         # types, construction, Vitest (Node et navigateur, couverture) et parcours Playwright, comme la CI
npm run test:node                # Vitest sous Node seulement (quelques secondes)
npm run test:render              # Vitest en navigateur : rendu et 57 affiches de référence
npm run test:e2e                 # les parcours Playwright, sur dist/ (construire d'abord)
npm run test:captures:docker     # régénère les captures du panneau (parcours 16) dans l'image Docker de la CI ; à relire dans la pull request
npm run test:refs:docker         # régénère les affiches de référence dans l'image Docker de la CI (changement visuel voulu : relire les images dans la pull request)
```
La CI tourne dans l'image Docker `mcr.microsoft.com/playwright:v1.65.1-noble` (même version que `@playwright/test`) : les affiches de référence ne valent que pour ce Chromium. Les comparer sur une autre machine peut donner des écarts sans défaut ; régénérer seulement avec `npm run test:refs:docker` ou le lancement manuel de la CI (option « refs », artefact `references`). Changer de version de Playwright est une pull request à part, qui régénère les références. `CHROME=/chemin/vers/chrome` reste possible pour un essai local. Le rôle de chaque test, les oracles et la matrice « type d'évolution → tests à mettre à jour » sont dans la [stratégie de test](docs/strategie-tests-ivv.md).

`tests/fixtures/osm.json` est une petite ville synthétique (fleuve à îles, rues de toutes les classes, parcs, 300 bâtiments) : le moteur Fichier des tests et des affiches de référence.

## Avant chaque commit
- Lancer `npm test` (types, construction, Vitest, parcours) : tout au vert, sans erreur de page ni violation de la CSP.
- Les tests n'atteignent l'application que par `window.__cms` et la façade de test de `src/app/main.ts` (exposée en mode `?test` seulement) : le site construit n'a aucun nom global.
- Les parcours ouvrent la page avec `?test` ; pour attendre une condition, utiliser `expect.poll` ou `page.waitForFunction` (Playwright pilote la page par le protocole DevTools : la CSP ne le gêne pas). Beaucoup de réglages sont dans des sections repliées : les ouvrir comme le ferait l'utilisateur.
- Une affiche de référence par chemin de code du rendu (gabarit, repère, papier, effet, composition…), jamais une par valeur de catalogue : thèmes, formats et ambiances sont des données, vérifiées sous Node (`tests/node/catalog.test.ts`).
- Une refonte reste identique au pixel près. Un changement visuel voulu est déclaré dans la pull request : `npm run test:refs:docker`, puis relire les images modifiées de `tests/browser/refs/` ; tout autre écart de rendu est un défaut.
- Vérifier visuellement l'export avec le gabarit et le thème Souvenir (dossier, § 5.3 et 5.5).
- Suivre le flux d'une évolution de la [stratégie de test, § 7](docs/strategie-tests-ivv.md#7-processus--une-évolution-de-bout-en-bout) : tests écrits ou adaptés avant le code, écarts visuels déclarés et régénérés en CI.
- Mettre à jour le dossier technique quand un comportement change, la stratégie de test quand un test ou un oracle change, et le guide de l'utilisateur quand une commande, une option ou un libellé change.

## Branches et publication (#97)
- `main` : version publiée à la racine du site après des tests réussis.
- `classique` : version d'origine (étiquette `v1-classique`), publiée sous `/classique/`, figée : ni évolution, ni correctif.
- `gh-pages` : site publié, écrit seulement par la CI (`.github/scripts/pages.sh`) ; ne jamais la modifier à la main.
- Chaque pull request est publiée en préversion sous `/pr-N/` (lien posté dans la pull request, retirée à sa fermeture).
- `develop` : intégration ; fusion vers `main` par pull request.

## Conventions (Horizon 1, #117)
Le code de la nouvelle version est en anglais et suit les conventions courantes de TypeScript et du web ; l'interface, les documents, les issues, les pull requests et les commits restent en français. Les `id` et les classes du HTML et du CSS gardent leurs noms jusqu'à l'Horizon 2.

| Élément | Règle | Exemple |
| :--- | :--- | :--- |
| Fichiers et dossiers | kebab-case, un sujet par fichier, `index.ts` pour l'entrée d'un dossier | `src/core/doc/poster-doc.ts` |
| Tests | suffixe `.test.ts` dans `tests/node/` et `tests/browser/` ; parcours de bout en bout dans `tests/e2e/`, suffixe `.spec.ts` | `history.test.ts`, `07-export.spec.ts` |
| Types, interfaces, classes, composants | PascalCase, sans préfixe `I` | `PosterDoc`, `ExportSpec` |
| Variables, fonctions, propriétés | camelCase ; une fonction commence par un verbe, un booléen par `is`, `has`, `can` ; pas d'abréviation hors usages établis (`id`, `url`, `dpi`, `gpx`, `osm`, `pdf`) | `renderScene`, `isOffline` |
| Constantes de module | UPPER_SNAKE_CASE pour une valeur fixe ; camelCase pour une table de données | `HIST_MAX`, `themes` |
| Valeurs d'énumération et identifiants de contenu | chaînes en kebab-case, en anglais | `'portrait'`, `'night-blue'` |
| Champs de `PosterDoc` | camelCase anglais ; `schemaVersion` en tête | `{ schemaVersion: 1, poster: {…} }` |
| Événements | `domaine:action` en camelCase, au passé | `doc:changed`, `illustration:loaded` |
| Stockage | base IndexedDB `city-map-studio`, magasins au pluriel ; clés `localStorage` préfixées `cms:` | `documents`, `images`, `history` ; `cms:uiScale` |
| Branches | `type/sujet-court`, types des Conventional Commits | `refactor/doc-state`, `feat/render-worker` |
| Commits et titres de pull request | Conventional Commits, résumé en français, numéro d'issue en fin | `test(render): lot 3 — … (#120)` |
| Versions | SemVer, source unique `package.json` ; version construite `<version>+<empreinte>` ; étiquette Git `vX.Y.Z` posée par la CI à la publication de `main` ; `2.0.0` à la porte 2 de l'Horizon 1 (`v1-classique` désigne l'ancienne version) | `2.0.0-alpha.3+c0ff7cf` |
