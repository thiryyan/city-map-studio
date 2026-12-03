# Étude #173 — couches CSS natives (`@layer`)

Étude de la suggestion d'un expert : déclarer `@layer base, shell, components, views, utilities;` dans `css/app.css` pour ne plus dépendre de l'ordre des 22 `@import`. Preuve de concept sur la branche `claude/css-architecture-cascade-pmeuv3` ; rien n'est fusionné.

## Méthode

* **Mesure de référence** : build d'origine, Chromium de l'environnement (`/opt/pw-browsers/chromium`), références des 28 captures du parcours 16 **régénérées localement** (les références versionnées viennent de l'image Docker : elles ne tiennent pas pixel pour pixel ailleurs). Deux passages successifs identiques : le parcours est déterministe.
* **Analyse de cascade** (`scripts/etude-couches-css.mjs`) : pour chaque élément et chaque propriété, comparaison du gagnant « à plat » (cascade actuelle : importance, spécificité, ordre) et « en couches » (importance, couche, spécificité, ordre ; `!important` inversé). 667 règles, ~1 750 éléments, 16 états (2 largeurs × 8 états : défaut, replis ouverts, 3 modes d'affiche, Aperçu seul, Modifier, fenêtres ouvertes, `hidden` retirés).
* **Analyse statique** des paires de règles de couches différentes dont la règle de la couche basse gagne aujourd'hui par spécificité.
* **Quatre variantes** construites et comparées aux captures.

## Résultats

### Poids

| | Octets (minifié) | gzip |
|---|---|---|
| Aujourd'hui | 46 622 | 9 996 |
| Avec 22 blocs `@layer` | 46 904 (+282, +0,6 %) | 10 086 (+90) |
| Plafond de `site.test.ts` | 47 104 (46 Ko) | 10 240 (10 Ko) |
| Marge restante | **200 o** (482 avant) | **154 o** (244 avant) |

* Le « 41 Ko » du retour est périmé : la feuille pèse déjà 46 Ko. Le plafond de 60 Ko est celui de la porte 5 ; le plafond réellement testé est 46 Ko (`site.test.ts`).
* esbuild 0.28.2 conserve la déclaration d'ordre et émet un bloc `@layer` par feuille (22 blocs).
* Le coût n'est donc pas nul : il consomme près de 60 % de la marge restante.

### Quatre variantes de table feuille → couche

| Variante | Table | Écarts de valeur (analyse) | Captures en échec |
|---|---|---|---|
| A (retour de l'expert) | 01 base · 02-05 shell · 06, 08 components · 07, 09-21 views · 22 utilities | 20 déclarations | 6 / 6 tests |
| B | A + couche `overlays` pour 08 | 41 déclarations (rejetée) | non rejouée |
| C | 04 passée dans views | 12 déclarations, 6 groupes | 3 / 6 tests |
| **D (retenue)** | C + 5 corrections de feuilles + MapLibre dans `vendor` | **0** | **0 / 6 tests (28 captures)** |

Sur D : 797 tests node, 90 tests de bout en bout, dont les 6 des captures, passent. Les deux garde-fous échouent bien quand on les met en défaut.

### Causes des écarts (pourquoi `@layer` n'est pas « sans effet »)

Aujourd'hui, la spécificité l'emporte sur l'ordre des fichiers. En couches, c'est la couche. Chaque règle qui gagnait « par spécificité contre une feuille située dans une couche supérieure » change de résultat.

1. **Règles de contexte d'un composant rangées dans la coque** (`02-coque`, `03-onglets`) :
   * `#app.sheetmode .btn.pri{min-height:46px}` contre `.btn.pri{min-height:48px}` (06) ;
   * `.tabs button .cbadge{…}` contre `.cbadge{…}` (06) : la pastille d'onglet grossirait.
   * **Correction** : ces règles passent dans la couche qui les surmonte (`views` pour la première, 06 pour la seconde). Principe : un réglage de contexte vit au-dessus du composant qu'il règle.
2. **`04-barre-actions`** (`.btn.pri.abnext` : `padding`, `font-size`, `width`, `min-height`) écrase `.btn` : la feuille doit être dans `views`, non dans `shell`.
3. **Déclarations mortes aujourd'hui** dans `20-a-propos-essais` : `dialog.sheet p / details / summary` (08, spécificité 0,1,2) bat des règles de classe (0,1,0). En couches, elles s'appliqueraient :
   * `.about-ver{margin-bottom:0}`, `.perf-auto{margin-bottom:8px}`, `.perf-limits{margin-top:14px;font-size:.8125rem}`, `.credit{margin-top:6px;color:var(--mut)}` ;
   * **`.perf-limits summary{min-height:44px}`** : la cible tactile de 44 px n'est jamais appliquée aujourd'hui (32 px), contrairement à ce que prévoit CONTRIBUTING.md (cibles tactiles). C'est un défaut latent d'accessibilité.
   * La variante D conserve les pixels (déclarations retirées). **À arbitrer** : correctif visible (captures « À propos » régénérées, relecture) ou iso-pixel.
4. **Divergences sans effet** (même valeur finale) : 24 paires, par exemple `[hidden]{display:none!important}` contre les `display:none!important` des modes, ou `.wide` contre `.btn.pri{width:100%}`.

### MapLibre : régression réelle évitée par la couche `vendor`

`src/map/maplibre-loader.ts` injecte `lib/maplibre-gl.css` par un `<link>` ajouté **après** `css/app.css`. Un `<link>` ne peut pas désigner de couche : cette feuille resterait **hors couche** et battrait toute règle couchée.

* Cas mesuré : `#ml-map{position:absolute}` (07) contre `.maplibregl-map{position:relative}` (MapLibre). Aujourd'hui `absolute` (spécificité d'identifiant). Avec `@layer` et MapLibre hors couche : `relative`. Avec MapLibre dans `vendor` : `absolute`, comme aujourd'hui.
* Aucun test ni capture ne le voit (la scène est masquée, la carte réelle n'est pas instanciée dans les parcours).
* **Solution du PoC** : `scripts/build.mjs` publie `dist/lib/maplibre-gl.css` enveloppé dans `@layer vendor{…}` (+15 o). La couche `vendor` est déclarée la plus basse en tête de `app.css` ; un bloc de même nom dans une autre feuille la rejoint. La source de `lib/` reste telle que livrée. `fonts.css` ne contient que des `@font-face` : aucun effet.

### `!important` (36 déclarations, toutes inventoriées)

| Famille | Nombre | Décision |
|---|---|---|
| `[hidden]{display:none!important}` (base) | 1 | Garder. En couche basse, il gagne désormais contre tout autre `!important` ; aucun `display` autre que `none` n'est en `!important` : sans effet. |
| `*{transition…!important}` et `animation-duration` (mouvement réduit, base) | 6 | Garder : en couche basse, l'inversion les rend **imbattables**, ce que l'on veut pour l'accessibilité. |
| `.sr-only{position:absolute!important}` (06) | 1 | Candidat : déplacer en `utilities` et retirer `!important`. |
| `cursor:crosshair!important` (07, `#vec-canvas` et `.maplibregl-canvas-container`) | 2 | Candidat : `vendor` étant la couche la plus basse, un `cursor` normal dans `views` suffit ; à vérifier avec la vraie carte. |
| `display:none!important` des modes, de l'Aperçu seul et de Modifier (`views`) | 26 | Garder : ils doivent gagner contre les `display` des composants **et** des règles de `views` ; même valeur partout. |

### Limites de l'étude

* **328 des 667 règles (49 %) ne sont appariées par aucun des 16 états** : nœuds créés à la demande (résultats, QR, pastilles), `:hover`, `:focus`, etc. L'analyse dynamique et les captures ne les voient pas.
* L'analyse statique donne 66 paires candidates, majoritairement des contextes disjoints (borne haute). Triage manuel : 2 cas réels, **tous deux absents des captures** (`.tabs button .cbadge`, `#app.sheetmode .btn.pri` contre `.saves .btn.pri`) ; ils sont corrigés dans D et vérifiés sur des éléments synthétiques. Les autres paires sont à trier dans le lot de migration.
* Une vérification globale des styles calculés sur les états réels (fenêtres, étapes, Modifier) n'a pas pu être menée à son terme dans cet environnement (délai dépassé).
* Chromium seulement. Safari ≥ 16 et Firefox ≥ 115 : prise en charge de `@layer` (Safari 15.4, Firefox 97) ; à vérifier à la porte (E2).

## Recommandation : **GO sous conditions**

Le gain réel est la **lisibilité et la sûreté des frontières entre familles** (un utilitaire, un état global ou un composant ne peut plus être battu par accident par une règle plus spécifique d'une autre famille). Il ne supprime pas la dépendance à l'ordre à l'intérieur d'une couche, et ne remplace pas les captures.

Conditions :

1. Reprendre la table D (`css/app.css`, figée par `tests/node/css-layers.test.ts`).
2. Conserver l'enveloppe `vendor` de MapLibre dans le build.
3. Trancher les 5 déclarations mortes de `20-a-propos-essais` (correctif visible ou iso-pixel), en particulier la cible de 44 px.
4. Trier les 66 paires statiques restantes ; ajouter à la porte un parcours de captures couvrant les nœuds à la demande (résultats, QR, pastilles, « Mes affiches »).
5. Réserver la marge de poids : 200 o seulement avant le plafond de 46 Ko (relèvement à décider, ou factorisation des 22 blocs).
6. Vérifier Safari et Firefox à la porte.

Découpage proposé : (1) lot de migration D, sans changement visible ; (2) correctif d'accessibilité de `.perf-limits summary` et des déclarations mortes, avec captures régénérées ; (3) retrait des `!important` candidats (`.sr-only`, `cursor`).
