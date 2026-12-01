# City Map Studio — Dossier technique de référence

> **Objet** : atelier web de création d'affiches cartographiques souvenir. L'application trace de façon minimaliste les rues et les cours d'eau d'une ville, marque d'un repère discret le lieu exact d'une rencontre, et exporte une affiche d'impression A4 à 300 DPI, A3, 50 × 70 cm ou 10 × 15 cm, en PNG ou en PDF. Deux types d'affiche s'y ajoutent : l'affiche illustrée (§ 4.13) et la carte associée à une illustration (§ 4.14).
>
> **Portée** : ce dossier décrit les exigences, l'architecture, les algorithmes et les tests. L'usage de chaque fonction est décrit dans le [guide de l'utilisateur](../USER_GUIDE.md) ; les règles de contribution et les commandes, dans [`CONTRIBUTING.md`](../CONTRIBUTING.md).

---

## 1. Exigences

| # | Sujet | Exigence |
| :--- | :--- | :--- |
| E1 | Licence | **100 % open source** : code sous licence **MIT** (© Contributeurs de City Map Studio) ; librairies, polices, données et services ouverts, sans clé API ni service propriétaire (ni ArcGIS, ni Mapbox, ni Google Maps, ni Google Fonts). |
| E2 | Navigateurs | Chromium ≥ 110, Safari ≥ 16, Firefox ≥ 115. |
| E3 | Rendu | L'export est identique à l'aperçu ; le gabarit et le thème **Souvenir** (par défaut) définissent le rendu de référence (§ 4.1 et 4.2). |
| E4 | Moteurs cartographiques | **Vectoriel GPU** (MapLibre GL + OpenFreeMap, par défaut) et **Fichier** (import hors ligne, Canvas 2D). |
| E5 | Gabarits | 12 gabarits (§ 4.1), **Souvenir** par défaut ; portrait ou paysage ; un gabarit = un fichier de données (§ 4.1). |
| E6 | Coordonnées | Affichage au choix en décimal (par défaut) ou en DMS. |
| E7 | Libellés | Aucun libellé sur la carte : le tracé est purement graphique. |
| E8 | Ville au lancement | Blois et la Loire. |
| E9 | Export | PNG A4 300 DPI (2480 × 3508 px) par défaut ; A3, 50 × 70 cm et 10 × 15 cm (tirage photo) ; PDF à la taille d'impression (§ 5). |
| E10 | Livraison | Sources : `index.html` (balisage), `css/app.css`, `src/**/*.ts` (**modules ES** en TypeScript strict, #103 ; point d'entrée `src/app/main.ts`), construites puis servies en http pour développer (`npm run dev`). **Site publié construit** par `scripts/build.mjs` (#102, § 7.8) : `dist/`, un seul script et une seule feuille minifiés, `sw.js` généré ; il s'ouvre aussi en `file://`. MapLibre et les polices sont fournis dans `lib/`. Tous les chemins sont relatifs (site servi sous `/city-map-studio/`). |
| E11 | Écrans | Mobile en priorité, ordinateur en second. Interface en français. |
| E12 | Hébergement | **GitHub Pages**, publié depuis la branche `gh-pages` par GitHub Actions (§ 7.6) : racine = branche `main` (depuis la bascule du 28/11/2026, #104), `/classique/` = version classique (branche `classique`), `/pr-N/` = préversions. |
| E13 | Données | Attribution « © contributeurs OpenStreetMap » (ODbL), complétée de « OpenFreeMap © OpenMapTiles » (schéma CC-BY 4.0) avec le moteur Vectoriel GPU : mention complète active par défaut. Décochée, la case laisse une **mention minimale toujours inscrite** (« © OpenStreetMap », plus « © OpenMapTiles » avec le moteur GPU ; `attributionText`). À l'écran, les sources de la carte sont rappelées en légende discrète **sous l'aperçu**, hors de l'affiche (`#map-credit`, placée par `layoutPreview`) : l'aperçu montre ainsi exactement la mention de l'export. |
| E14 | Vie privée | Aucune ressource de présentation (librairie, polices, styles) n'est chargée depuis un tiers : l'adresse IP du visiteur n'est transmise qu'aux services de données cartographiques nécessaires au fonctionnement, et **seulement après son accord explicite** (§ 2.4). Les polices sont auto-hébergées, conformément à la jurisprudence RGPD sur Google Fonts (LG München, 20/01/2022, 3 O 17493/20). |
| E15 | Sécurité | Politique de sécurité du contenu (CSP) en balise meta : aucun script ni style en ligne, réseau limité aux services cartographiques. Tout état venu de l'extérieur (lien partagé, `localStorage`) est validé champ par champ (`parseDoc`). CDN de secours chargés avec empreinte SRI. |
| E16 | Accessibilité | Fenêtres en `<dialog>` modal (focus retenu, Échap), commandes au clavier, cibles tactiles de 44 px, noms accessibles pour tous les champs, texte de remplacement de l'aperçu. |
| E17 | Hors ligne | Application installable (manifeste) ; en http(s), un service worker garde l'application en cache (réseau d'abord) : démarrage et export du moteur Fichier sans réseau. Aucune ressource tierce mise en cache. Nouvelle version proposée par un bandeau, jamais imposée (§ 7.5). |

---

## 2. Architecture

### 2.1. Briques techniques

| Brique | Choix | Licence |
| :--- | :--- | :--- |
| Langage | HTML5, CSS3, JavaScript ES2020, sans framework | — |
| Moteur vectoriel GPU | MapLibre GL JS **4.7.1**, chargé depuis `lib/` seulement (version figée ; aucun CDN, CSP `script-src 'self'`) | BSD-3-Clause |
| Tuiles vectorielles | OpenFreeMap (`https://tiles.openfreemap.org/planet`, schéma OpenMapTiles, sans clé) | Données ODbL, schéma CC-BY |
| Géocodage | Nominatim (`nominatim.openstreetmap.org`) | GPL / ODbL |
| Polices | 11 familles (§ 4.4) **auto-hébergées** dans `lib/fonts/` (woff2, sous-ensembles latin et latin-ext, `OFL.txt` par famille), déclarées dans `lib/fonts/fonts.css` | SIL OFL 1.1 |
| Rendu de l'affiche | Canvas 2D natif | — |

### 2.2. Moteurs cartographiques

| Moteur | Source | Atouts | Limites |
| :--- | :--- | :--- | :--- |
| **1. Vectoriel GPU (défaut)** | MapLibre + OpenFreeMap | Instantané, monde entier, mers et côtes correctes, fluide sur mobile. | Généralisation des tuiles : certaines petites voies disparaissent aux zooms faibles. |
| **2. Fichier (hors ligne)** | Fichier importé : `.osm` XML, JSON OSM (`{"elements":[…]}`) ou GeoJSON → Canvas 2D | Aucun accès réseau requis ; géométrie OSM brute au niveau de détail maximal, contrôle total du tracé. | L'utilisateur obtient le fichier lui-même (§ 7.3) ; le trait de côte marin n'est pas traité (villes continentales et fluviales). |

* **Chargement de MapLibre** (`src/map/maplibre-loader.ts`, objet `maplibre`) : depuis `lib/` seulement (12 s ; plus aucun CDN de secours depuis 2.0.1, CSP `script-src 'self'`, `style-src 'self'`). Une seule promesse de chargement à la fois ; la version (`getVersion() === ML_VERSION`) est vérifiée avant d'adopter la librairie. Un script arrivé après son délai (qu'on ne peut pas annuler) est adopté s'il arrive après l'échec du chargement (événement `cms:maplibre-ready`).
* **Surveillance des tuiles** : sans tuile reçue au bout de 15 s, `mlFail` affiche le bandeau « Carte indisponible → Diagnostiquer », qui oriente vers le moteur qui fonctionne, et en dernier recours vers le moteur Fichier.
* **Style de la carte interactive** : les épaisseurs suivent le zoom par des expressions (`interpolate` exponentielle de base √2 entre les paliers 12 et 16 du zoom de l'affiche, soit exactement `zoomFactor` borné entre 0,5 et 2) : un geste ne reconstruit pas le style ; seul le disque du quartier en relief est remis à jour par `setFilter`. Le style n'est reconstruit (`mlRestyle`) que si un réglage ou la largeur du cadre change. Les exports gardent des valeurs figées.
* **Contexte WebGL** : MapLibre rétablit seul un contexte perdu ; l'application l'affiche (« Carte GPU suspendue ») et refuse l'export pendant ce temps. Les rendus hors écran (`mlSnapshot` : vue figée, export, tuiles, lecture des pistes `mlQuery`) passent par une file d'attente (`gpuQueue`, un seul contexte hors écran à la fois) et échouent immédiatement si leur contexte est perdu, au lieu d'attendre le délai de 45 s (`SNAP_TIMEOUT`). En moteur Fichier, la carte MapLibre est libérée au bout de 30 s (`ML_RELEASE_MS`) et recréée au retour.
* **Moteur Fichier au démarrage** : les données importées ne sont pas conservées ; un état enregistré avec le moteur Fichier redémarre avec le moteur Vectoriel GPU (`boot`).

### 2.3. Rendu en trois couches (WYSIWYG)

**Noyau de rendu indépendant (#119).** `src/render` est une bibliothèque : elle n'importe que `core` et `content` (règle vérifiée par `tests/node/guards.test.ts`), n'utilise ni `document`, ni `window`, ni le registre `CMS`, et ne lit l'état de l'application que par `src/core/scene.ts` : `st` (le document) et `ui` (réglages du rendu : vignette, relevé d'emprise des textes). Sur la page, `useLive(st, ui)` (posé au démarrage par `src/app/main.ts`) lie le rendu à l'état vivant ; dans un Worker, `withScene({doc, ui}, fn)` le lie à la scène reçue. `composeInto(ctx, {doc, W, H, maps, osm, ui})` (`src/render/compose.ts`) est le seul chemin de composition (cartes MapLibre déjà rendues, ou vecteurs du moteur Fichier tracés par `src/render/vectors.ts`, puis papier) : la page et le Worker l'appellent. Les surfaces sont des canevas de page ou des `OffscreenCanvas` (`src/core/canvas.ts`). La « scène » est donc déclarative au niveau des entrées (document, dimensions, cartes, données, ressources) ; chaque élément reste dessiné par du code, ce qui garantit le rendu identique au pixel près.

Une fonction unique, `drawPoster(ctx, W, H, pass, mapFn)`, dessine l'affiche à n'importe quelle résolution. L'aperçu et l'export partagent donc le même code :

1. **Couche basse** (canvas) : le papier.
2. **Couche carte** : un conteneur placé exactement sur le cadre de la carte, qui accueille MapLibre ou le canvas vectoriel du moteur Fichier. Il est découpé selon la forme des gabarits Médaillon, Cœur et Arche (`clip-path`, même tracé que l'export : `shapeD`).
3. **Couche haute** (canvas, `pointer-events: none`) : fondu, filets, repère, typographie et attribution.

À l'export, les trois couches sont recomposées dans un canvas unique aux dimensions du format (`exportSpec` : 2480 × 3508 px en A4 portrait ; § 5).

Les canevas de l'aperçu sont à la densité de l'écran (`devicePixelRatio`, 3 au plus), suivie aussi sans redimensionnement (fenêtre déplacée vers un autre écran : `surface.watchDpr`) ; ils ne sont réalloués que si leur taille change (`surface.fit`).

### 2.4. Réseau et politiques d'usage

* **Accord préalable (RGPD)** : au premier lancement, **aucune requête n'est émise vers un service tiers**. Un panneau « Afficher la carte ? » explique que l'affichage des tuiles transmet l'adresse IP à OpenFreeMap, et que Nominatim la reçoit aussi, seulement à la demande. Il propose deux choix :
  * **Afficher la carte** : l'accord est mémorisé dans `localStorage` (clé `cms:consent`), la carte s'affiche, et l'action qui a déclenché la demande (recherche, diagnostic, export) s'exécute ;
  * **Travailler hors ligne** : passage au moteur Fichier, sans aucune requête.

  Tant que l'accord n'est pas donné, chaque point d'accès au réseau (`initMaplibre`, `search`, `runDiagnostics`, `exportPoster` avec le moteur Vectoriel GPU) affiche la demande au lieu d'appeler le service. L'onglet Lieu indique l'état de l'accord et permet de le retirer, ce qui recharge la page dans l'état initial.
* **Nominatim** : appel uniquement à la validation de la recherche (jamais à la frappe), 5 résultats, `accept-language=fr`, par `geocoder` (`src/services/geocoder.ts`) : délai de 10 s, au plus une requête par seconde, la plus récente annule la précédente, validation répétée ignorée pendant 300 ms ; 429 / 403 → attente de 60 s (l'en-tête `Retry-After` n'est pas exposé par CORS) sans aucune requête ; 5xx → une relance ; cache des 50 dernières requêtes. Les réponses sont validées (coordonnées finies et dans les bornes Mercator, textes tronqués) puis insérées via `textContent` (aucune injection HTML). Le diagnostic interroge `/status` (aucune recherche consommée) ; si sa réponse n'est pas lisible par la page (en-tête CORS absent, filtre de contenu du navigateur mobile…), un second appel `no-cors` distingue un serveur **joignable** (✓, « état non lisible par la page ») d'un réseau réellement bloqué (✗).
* **Wikipédia** (pistes d'illustration, issue #46) : option « Chercher aussi dans Wikipédia » de l'onglet Illustration, **désactivée par défaut** ; la cocher demande d'abord l'accord général (`needConsent`), et aucune requête ne part avant le bouton « Lieux remarquables (Wikipédia) ». Client `wiki` (`src/services/wikipedia.ts`) : une requête `generator=geosearch` à `fr.wikipedia.org` (100 articles géolocalisés au plus, dans la demi-diagonale de la carte, 1 à 10 km) avec longueur, nombre de langues, description courte et coordonnées ; seules les **coordonnées du lieu** (arrondies à 4 décimales) et le rayon sont transmis, sans cookie ni adresse de la page (`credentials: 'omit'`, `referrerPolicy: 'no-referrer'`). Délai de 10 s (message « Wikipédia ne répond pas », l'interface reste utilisable), la plus récente annule la précédente, cache des 30 dernières requêtes, réponses validées. Hors ligne : bouton grisé, les pistes lues dans la carte restent disponibles.
* **Persistance** : tout accès au stockage est protégé par `try/catch` (navigation privée, stockage plein ou refusé : l'application fonctionne, sans mémoire).

  | Emplacement | Contenu | Remise à zéro par « Réinitialiser » |
  | :--- | :--- | :--- |
  | IndexedDB `city-map-studio` (version 2), magasin `documents`, clé = identifiant d'affiche | Une affiche par enregistrement `{id, name, savedAt, updatedAt, thumbnail?, doc}`, `doc` au format **PosterDoc v2** (§ 8.3, `src/core/doc/schema.ts`). L'affiche en cours (préférence `cms:currentId`) est enregistrée 300 ms après la dernière modification (`saveState` → `state:saved`) ou tout de suite à une étape figée (`state:commit`) ; relue au démarrage par `parseDoc` | oui (valeurs par défaut, pour l'affiche en cours) |
  | même magasin, affiches nommées | Mes affiches (§ 4.12) : toutes les affiches nommées (l'affiche en cours n'en fait pas partie tant qu'elle n'a pas de nom) | non |
  | même base, magasin `history` | Historique annuler / rétablir **de chaque affiche** (#16, #125), clé = identifiant d'affiche : copies complètes en JSON, 50 étapes et 2 Mo au plus ; repris au démarrage et à la restauration d'une affiche s'il correspond au document relu | non |
  | même base, magasin `images` | Illustrations, par empreinte SHA-256 (§ 4.13) | non (nettoyage des images orphelines) |
  | même base, ancien magasin `legacy` | **Supprimé en `2.1.0`** (base version 4) : il contenait les copies brutes des clés `cms3.*` d'avant le #118 et de la base version 1. Plus aucune copie brute n'est écrite : les affiches sont converties directement, une affiche illisible n'est pas reprise | non |
  | `localStorage`, `cms:currentId` | Identifiant de l'affiche en cours (§ 8.3) | non |
  | `cms:consent` | Accord aux services tiers | non |
  | `cms:welcomed`, `cms:wiki` | Proposition d'ambiance déjà vue (§ 4.6) ; option « Chercher aussi dans Wikipédia » (§ 4.13) | non |
  | `cms:uiScale`, `cms:safeZone`, `cms:places` | Taille de l'interface (§ 6), zone de sécurité (§ 5.4), villes cherchées : réglages de l'appareil | non |
  | `cms:more:story`, `cms:more:place`, `cms:more:look`, `cms:more:object`, `cms:themeOpen` | Sections « Plus de réglages » de chaque étape et section Thème ouvertes (§ 6.6) ; les anciennes clés `cms:advOpen`, `cms:styleMoreOpen`, `cms:textMoreOpen` ne sont plus lues | non |
  | `cms:debug` | `'1'` : expose `window.__cms` (§ 8.2) | non |

  **Stockage (#118)** : `localStorage` ne garde que les préférences de l'appareil (`src/core/prefs.ts`) ; tout le reste est dans une seule base IndexedDB (`src/storage/`). Le démarrage attend la relecture de la base (`loadStorage`, avant `boot`). **Reprise des données d'avant le #118** (`src/core/prefs.ts`, `src/storage/migrate.ts`) : l'affiche et Mes affiches (clés `cms3.*`) sont converties en PosterDoc (plus de copie brute depuis `2.1.0`), les préférences reprises sous `cms:*` (au chargement, avant toute lecture), les images manquantes recopiées de l'ancienne base `cms3`. **Rien n'est effacé avant la porte 2** : la version publiée et les préversions partagent l'origine, et la version publiée d'avant la fusion du lot 1 lit encore `cms3.*` ; ouvrir une préversion ne lui retire donc rien. La reprise ne se rejoue que si les clés `cms3.*` ont changé depuis la précédente (empreinte gardée dans `cms:legacy`) : une affiche modifiée ensuite n'est pas écrasée. Un lien partagé ou un fichier d'avant le #118 (état nu, version 0) est converti à l'ouverture (`parseDoc`). **Espace de noms propre (#100)** : la version classique, publiée sous `/classique/` sur la même origine (§ 7.6), garde `cityMapStudio.*` et la base `cityMapStudio` ; cette version ne les lit ni ne les écrit jamais (vérifié par tests/node/prefs.test.ts et le parcours 9).

### 2.5. Villes préréglées

Blois (Loire) · Paris (Seine) · Venise (Lagune) · New York (Manhattan) · Bordeaux (Garonne) · Périgueux (Isle).

L'onglet Lieu indique de la même façon la ville affichée (centre de la carte) et le lieu de rencontre (repère) : nom de la ville proposée la plus proche, à 5 km au plus (« Autre lieu » sinon), précision (région, ou repère dans / hors de la ville affichée) et coordonnées. Le bouton de la ville affichée est en surbrillance (`aria-pressed`).

---

## 3. Moteur géométrique

### 3.1. Projection unique (Web Mercator, tuiles de 512 px)

L'état stocke un **zoom de référence** $Z$, défini pour un cadre de carte large de $W_{\text{ref}} = 800$ px. Pour un cadre de largeur réelle $w$ (en pixels) :

$$S = 512 \cdot 2^{Z} \cdot \frac{w}{800}$$

$$x(\lambda) = x_0 + \frac{w}{2} + S \cdot \frac{\lambda - \lambda_c}{360}
\qquad
y(\phi) = y_0 + \frac{h}{2} - \frac{S}{2\pi}\left[\mathcal{M}(\phi) - \mathcal{M}(\phi_c)\right]$$

avec $\mathcal{M}(\phi) = \ln\tan\left(\frac{\pi}{4} + \frac{\phi\,\pi}{360}\right)$.

Côté MapLibre, le zoom effectif d'un conteneur de largeur CSS $w_{\text{css}}$ vaut $Z + \log_2(w_{\text{css}}/800)$. La convention de 512 px est commune aux deux moteurs : le cadrage est **identique sur un téléphone, sur un ordinateur et à l'export**.

### 3.2. Conversion décimal → DMS

$d = \lfloor |D| \rfloor,\; m = \lfloor (|D|-d)\cdot 60 \rfloor,\; s = \text{round}\big(((|D|-d)\cdot 60 - m)\cdot 60,\ 1\big)$.
Retenue : si $s = 60{,}0$, alors $s \leftarrow 0$ et $m \leftarrow m+1$ ; si $m = 60$, alors $m \leftarrow 0$ et $d \leftarrow d+1$.
Suffixes N/S et E/W. Exemple pour Blois : 47° 35′ 10.0″ N, 1° 20′ 09.2″ E.
Le format **décimal** (par défaut) affiche 7 décimales : `47.5861000, 1.3359000`.

### 3.3. Saisie des coordonnées du repère

`parseCoords` accepte :

| Format | Exemples |
| :--- | :--- |
| Décimal à point ou à virgule | `47.5861, 1.3359` · `40.7484,-73.9857` · `47,5861 ; 1,3359` |
| DMS ou DM avec hémisphère N / S / E / W / O (préfixe ou suffixe) | `47° 35′ 10″ N, 1° 20′ 09″ E` · `47°35'10"N 1°20'9.2"E` · `N 47 35.1667 E 1 20.1533` |
| Lien de carte | Google Maps (`…/@lat,lon,15z`), OpenStreetMap (`?mlat=…&mlon=…`, `#map=z/lat/lon`) |

Sont refusés, avec un message explicite : texte sans nombre, nombre de valeurs incohérent, hémisphère manquant ou dupliqué, minutes ou secondes ≥ 60, latitude au-delà de ±85° ou longitude au-delà de ±180°. Si le point sort du cadre, la carte se recentre dessus.

### 3.4. Hiérarchie des tracés

Épaisseur finale = base × ($w$/800) × $M_{\text{trait}}$ × $f(Z)$, avec $f(Z) = \text{clamp}(2^{0{,}5\,(Z-14)}, 0{,}5, 2)$ et $M_{\text{trait}} \in [0{,}5 ; 2{,}5]$.

| Classe | Valeurs OSM / OpenMapTiles | Base (px) | Couleur |
| :--- | :--- | :--- | :--- |
| Sentiers | footway, path, cycleway, steps, track, pedestrian | 0,45 | Chemins |
| Service | service | 0,55 | Rues secondaires |
| Desserte | residential, living_street, unclassified (`minor`) | 0,9 | Rues secondaires |
| Tertiaire | tertiary | 1,3 | Rues secondaires |
| Secondaire | secondary | 1,8 | Rues principales |
| Primaire | primary | 2,4 | Rues principales |
| Voie express | trunk | 2,8 | Rues principales |
| Autoroute | motorway | 3,2 | Rues principales |
| Voie ferrée | railway=rail | 0,8, en pointillés | Voies ferrées |
| Cours d'eau | river / canal / stream | 3 / 2 / 0,8 × $M_{\text{eau}}$ | Eau |

Les variantes `*_link` suivent la classe de leur axe.

**Ordre d'empilement** : Terre → Parcs → Eau (polygones puis lignes) → Bâtiments → Voies ferrées → Routes (des sentiers vers les autoroutes) → [couche haute] Fondu → Repère → Filets / anneau → Typographie → Attribution.

---

## 4. Personnalisation

### 4.1. Gabarits (marge de 3 à 12 %)

1. **Souvenir (défaut)** : en-tête sur une ligne (ville et date à gauche, coordonnées à droite), carte rectangulaire, pied avec la dédicace en grand, un filet vertical et les noms en italique.
2. **Cadre classique** : carte encadrée d'un double filet, cartouche inférieur centré (titre espacé, sous-titre entre filets, coordonnées, dédicace, noms, date).
3. **Fondu moderne** : carte pleine page fondue vers le papier en bas et sur les bords, typographie posée sur le fondu.
4. **Médaillon** : carte découpée dans un cercle, anneau fin optionnel, cartouche centré dessous.
5. **Cœur** et 6. **Arche** : carte découpée en forme de cœur ou de fenêtre en arche, contour fin optionnel (« Contour de la forme »). La forme découpe aussi la carte interactive de l'aperçu (`clip-path: path()`), à partir du même tracé que l'export (`shapeD`).
7. **Voyage** : carte pleine largeur, ville en très grand alignée à gauche, informations en dessous ; pensé pour une police d'affiche condensée.
8. **Polaroid** : carte carrée, large marge basse, dédicace en tête du texte et lieu en petit.
9. **Deux lieux** (§ 4.7) et 10. **Ciel** (§ 4.8).
11. **Lettres** : le nom de la ville, en capitales géantes, est découpé dans la carte (§ 4.11) ; cartouche dessous, sans le titre.
12. **Carte postale** (#140, pensée pour le 10 × 15 en paysage) : la carte d'un côté, de l'autre le timbre dentelé, le cachet de la poste et ses ondes, le texte du cartouche et trois lignes d'adresse ; en portrait, la carte en haut et la face « adresse » dessous.

**Ajouter ou corriger un gabarit en un fichier (#140).** Un gabarit est un fichier de **données pures** `src/content/layouts/<id>.ts`, et une ligne dans `src/content/layouts/index.ts` (le registre). Rien d'autre à toucher : la liste « Gabarit », le choix du schéma (`picklist`), les Variantes, les notes de l'interface et le dessin en sont déduits. Les 5 compositions Carte + illustration suivent le même modèle (`src/content/compositions/<id>.ts`, registre `compositions/index.ts`).

* **Zones par orientation** (`portrait`, `landscape`) : `zones` est une suite d'entrées évaluées **dans l'ordre écrit** : une *variable* (`d: 'W - 2*m - 0.12*U'`), une *zone* (`map`, `sky`, `box`, `text`, `title`, `aux.<nom>` pour le décor), une *liste* (`rects`, `labels`). Chaque propriété (`x`, `y`, `w`, `h`, `cx`, `maxW`, `y0`, `avail`…) est une **expression en texte**.
* **Expressions** (`src/render/layout-expr.ts`, pur et testé) : nombres (`0.36`, `0.36U` pour `0.36*U`), `+ − * / ( )`, `min()`, `max()`, comparaisons, `&&`, `||`, `!`, `c ? a : b`, mots entre apostrophes. Variables : `U` (petit côté), `W`, `H`, `m` (marge), `land` (1 en paysage), `ex` (hauteur de la deuxième ligne de la dédicace, mesurée seulement si le bloc l'utilise), `shape`, `pos`, `split` (compositions), et toute variable ou zone déjà écrite (`map.y`, `rects.0.h`). Une opération à la fois, de gauche à droite : les arrondis sont ceux d'un calcul à la main (`W - 2*m - 0.36*U` = `(W - 2*m) - 0.36*U`).
* **Traits** : `family` (`map`, `two-places`, `sky` : les Variantes ne proposent que `map`), `ring`, `frame` (`double`, `hairline`, `faint`), `rows`, `only`, `order`, `fade`, `letters`, `noSubtitle`, `fixedOrder`, `arc`. Le code lit ces traits, jamais le nom du gabarit (`tests/node/layout-registry.test.ts` le vérifie sur tout `src/`). Un dessin qui n'est pas une combinaison de traits s'ajoute avec `paint` (`souvenir`, `duo`, `postcard`) et sa fonction dans `src/render/`.
* **Emplacements du code QR** (lot 2, #141) : champ `qr` du type `LayoutDef`, une liste d'emplacements (`id`, `x` et `y` par orientation, en expressions de `q` et `qh`, largeur et hauteur du bloc du code) ; `qrCorners('map')` (`shared.ts`) donne les quatre coins de la carte. Voir § 8.5.
* **Filets de sécurité** : l'**oracle** (`tests/node/layout-oracle.test.ts`) fige, par empreinte, la sortie de `geom()` sur 1 134 cas (gabarits, orientations, formats, marges, retours de dédicace, Deux lieux, compositions) ; `layout.test.ts` fige la géométrie arrondie de chaque gabarit ; `layout-registry.test.ts` évalue chaque définition à huit tailles ; `layout-trial.test.ts` montre qu'un gabarit d'essai tient en un fichier et une ligne ; `journal-layouts.test.ts` fige le journal d'emprises de chaque gabarit dans les deux orientations ; une affiche de référence par gabarit (celle de « Carte postale » reste à produire par le lancement « refs » de la CI).
* **Procédure** : copier un gabarit voisin, adapter les expressions, ajouter la ligne au registre, `npm run test:node` (oracle, registre, instantanés), puis `npm run test:render` et une référence (`tests/fixtures/docs-v1/gabarit-<id>.json`, `npm run test:refs:docker`) ; les images se relisent dans la pull request.

**Orientation** : portrait (2480 × 3508) ou paysage (3508 × 2480) pour tous les gabarits. En paysage, la carte (ou le ciel) occupe la gauche et le texte une colonne à droite, centrée verticalement ; Deux lieux place les cartes côte à côte. Les tailles s'expriment en fraction du petit côté (`U`), si bien qu'un texte garde la même taille physique dans les deux orientations.

### 4.2. Couleurs (12 variables)

Papier · Terre · Eau · Parcs · Bâtiments · Rues principales · Rues secondaires · Chemins · Voies ferrées · Texte · Filets · Repère.

| Thème | Papier | Terre | Eau | Rues princ. / sec. | Repère | Esprit |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Souvenir (défaut)** | `#FFFFFF` | `#F2F2F2` | `#C9D9DE` | `#111111` / `#4A4A4A` | `#D0312D` | Terre gris clair, eau bleu-gris, cœur rouge |
| **Galerie Or & Noir** | `#FFFFFF` | `#FFFFFF` | `#E9DDBF` | `#18181B` / `#3F3F46` | `#C5A059` | Noir et blanc, touches dorées |
| **Prestige Onyx & Or** | `#0F1115` | `#0F1115` | `#2A2415` | `#D4AF37` / `#8C7A3E` | `#F3E5AB` | Tracé doré sur fond noir |
| **Blanc minimaliste** | `#FFFFFF` | `#FFFFFF` | `#E5E7EB` | `#111111` / `#3A3A3A` | `#111111` | Contraste architectural |
| **Crème & Encre** | `#F4EFE6` | `#F4EFE6` | `#D6E0E2` | `#2C2A29` / `#57534E` | `#C5A059` | Papier coton |
| **Nuit boréale** | `#0B192C` | `#0B192C` | `#1E3E62` | `#E2E8F0` / `#94A3B8` | `#D4AF37` | Contemporain |
| **Sépia vintage** | `#EFE6D5` | `#EFE6D5` | `#DFD2B8` | `#433422` / `#6B5A43` | `#8B2635` | Cartographie ancienne |
| **Sauge** | `#EEF1EA` | `#EEF1EA` | `#C8D6CF` | `#34473B` / `#5E6F62` | `#B5654B` | Botanique, naissance, maison |
| **Terracotta** | `#F4EADF` | `#F4EADF` | `#B9CFCB` | `#7A3B26` / `#9C6248` | `#C96A3D` | Méditerranée, été |
| **Rose poudré** | `#F8EEEC` | `#F8EEEC` | `#E2D3D6` | `#5E4447` / `#846A6D` | `#C98A8E` | Mariage, filets dorés |
| **Automne** | `#F2E6D0` | `#F2E6D0` | `#CFD8D3` | `#3B2F2A` / `#6A5A50` | `#C2861F` | Chaleureux, moutarde |
| **Marine** | `#F1ECE2` | `#F1ECE2` | `#D5DCE4` | `#14284B` / `#3E5274` | `#C0392B` | Bord de mer, sobre |
| **Encre de Chine** | `#FFFFFF` | `#FFFFFF` | `#111111` | `#000000` / `#1A1A1A` | `#D0312D` | Noir et blanc graphique, eau en aplat noir |
| **Plan d'architecte** | `#1F3A5F` | `#1F3A5F` | `#2C4F7C` | `#E8F1FA` / `#A9C1DA` | `#FFD166` | Technique, avec la police Mono |
| **Néon** | `#120B24` | `#120B24` | `#1E1440` | `#FF4FD8` / `#9B5DE5` | `#36E3FF` | Urbain, nocturne |
| **Risographie** | `#F3EEE3` | `#F3EEE3` | `#FF6C9C` | `#0078BF` / `#3A8FCB` | `#FF6C9C` | Deux encres d'imprimerie (bleu, rose fluo), pensé pour la surimpression |

Les thèmes se filtrent par catégorie (**Clairs**, **Sombres**, **Couleurs**). Un **contrôle de contraste à l'impression** avertit quand les rues principales ressortent mal sur la terre (contraste < 3), quand le texte manque de contraste avec le papier (< 4,5) ou quand le repère se distingue mal de la carte (< 1,8). Aucun thème fourni ne déclenche l'avertissement ; il sert pour les couleurs personnalisées.

**Couleurs d'après une image** (`palette`, onglet Style, trois types d'affiche ; #77) : une photo ou, sur une affiche illustrée, l'illustration importée. L'image est lue et réduite sur l'appareil (`createImageBitmap`, 80 px au plus grand côté ; ni adresse, ni envoi, ni enregistrement), puis ramenée à six couleurs dominantes par k-moyennes (départ aux quantiles de luminance : même image, même palette). Version **claire** : papier tiré de la couleur la plus claire (fondue à 75 % vers le blanc), encre de la plus sombre ; version **sombre** : l'inverse. L'eau et les parcs prennent les deux couleurs les plus saturées et les plus présentes, fondues dans le papier ; le repère, la plus saturée, assombrie si elle contraste trop peu avec le papier (< 2,6). Seules les 12 couleurs sont gardées ; le changement est annulable et comparable comme un thème.

**Comparer avant / après** (issues #15 et #63) : après un changement « comparable », un bouton « Maintenir pour comparer… » apparaît dans le pied du panneau, au-dessus de la barre d'état : il reste accessible depuis tous les onglets, y compris panneau réduit. Changements comparables : thème ou palette (photo, illustration), ambiance, modèle de texte, effet de tracé et dorure ou riso (`fx.*`), ornement (`orn.*`), plis, papier. Le libellé suit la nature du changement : « … avec « *thème précédent* » », « … : avant l'ambiance « Soirée de gala » », « … : avant le modèle « Mariage » », « … : avant l'effet « Trait crayon » », « … : avant le retrait de l'effet « Lueur » », « … : avant le papier « Kraft » ». Tant qu'il est maintenu (souris, toucher, ou Espace / Entrée au clavier), l'affiche montre l'état d'avant, avec un badge (« Avant · *thème* », « Avant l'ambiance « … » ») ; relâché, l'état courant revient **exactement**. C'est un aperçu seulement : rien n'est enregistré (`saveState` est suspendu) ni ajouté à l'historique.

Seuls les champs modifiés par le dernier changement comparable sont retenus (`COMPARE`, `src/ui/panel.ts`), avec leurs valeurs d'avant et d'après. Le bouton disparaît dès que l'un d'eux change de nouveau (autre choix, couleur retouchée, « Annuler ») ; une autre modification (titre, cadrage) ne l'efface pas et reste affichée pendant la comparaison. Le moteur et le cadrage (centre, zoom, repère, deuxième lieu) ne sont jamais comparés : ils relanceraient des requêtes réseau ou n'apporteraient rien. Reconfirmer le même choix ne crée pas de comparaison.

Chaque variable reste modifiable individuellement. Les actions rapides **« Touche d'or »** appliquent `#C5A059` à l'eau, aux rues principales, au repère ou aux filets.

### 4.3. Repère (10 styles vectoriels), lieux multiples, itinéraire

Cœur géométrique facetté · Point subtil à halo · Cœur lisse (plein ou contour) · Anneau cible · Épingle · Étoile · Maison · Alliances · Ancre · Petits pieds.
Réglages : taille de 10 à 300 % (100 % = 5,5 % de la largeur de l'affiche), couleur, opacité, plein ou contour.

Le repère (point de rencontre) est indépendant du centre de la carte. Il se place :
* au toucher ou au clic, en mode « Placer le repère » ;
* depuis un résultat de recherche ;
* au centre de la carte (« Au centre ») ;
* par **saisie de ses coordonnées** dans l'onglet Lieu (§ 3.3).

**Plusieurs lieux** (onglet Repère) : jusqu'à deux lieux de plus que le repère principal, chacun avec un nom, placé d'un toucher sur la carte. Options : **numéroter** les lieux (pastilles 1, 2, 3 et légende « 1 Rencontre · 2 Mariage » dans le texte de l'affiche) et les **relier** par un trait en pointillés. Les lieux supplémentaires sont dessinés au même style, à 75 % de la taille.

**Itinéraire** : import d'un fichier GPX, ou d'un GPX **collé** (bouton « Coller le GPX », presse-papiers au toucher, ou zone de texte puis « Importer le GPX collé ») : `routeModule.extractGpx` retire les clôtures de code et garde le dernier bloc complet de `<gpx` à `</gpx>`, si bien que la réponse entière d'une IA s'importe ; un texte sans GPX donne un message explicite et ne modifie pas l'affiche. Le GPX (traces `trkpt`, routes `rtept` ou, à défaut, points `wpt`) est simplifié par Douglas-Peucker à 1 500 points au plus, puis cadrage automatique de la carte (zoom borné à 10–18). Couleur (repère, rues ou filets), épaisseur et pointillés réglables. L'itinéraire fait partie de l'état (`st.route`, 5 000 points au plus à la relecture : `ROUTE_MAX_PTS`) ; le lien partagé l'omet au-delà de 400 points (§ 5.6). Un tracé accompagné de points `wpt` nommés garde leurs noms (`st.route.wpts`, 20 au plus, pour de futures étiquettes d'étapes).

**Itinéraire préparé avec une IA** (issue #85, `src/features/route.ts`, `routeModule`) : section repliable « Préparer l'itinéraire avec une IA », sur le modèle du prompt d'illustration, sans aucun appel réseau. Réglages (`st.routePrompt`) : type de parcours (balade à pied, vélo, voiture / road trip, plusieurs villes), lieux de l'affiche à reprendre (cochables), étapes libres (400 caractères), aller simple ou boucle, langue (français, anglais). `buildRoutePrompt` (fonction pure) donne à l'IA la ville, la date, les lieux cochés avec leurs coordonnées à 6 décimales, l'emprise de la carte (`mapBounds` : cadre de la carte de l'aperçu ; le tracé doit y rester, sauf en voiture ou en plusieurs villes, où elle est indicative), 10 étapes au plus ; il demande la liste des étapes et **une validation** avant le GPX, puis un format strict (GPX 1.1, un `wpt` nommé par étape, un `trk` de 50 à 400 points qui suit les voies, le XML seul dans un unique bloc de code) et, en repli, les seules étapes dans un `rte`. Il se met à jour à chaque réglage. Un conseil sous le prompt renvoie, pour un tracé exact, vers un calculateur d'itinéraire qui exporte un GPX (cités sans lien).

**Contrôle de vraisemblance** (`routeChecks`, fonction pure), après tout import (fichier ou collage), sur les points lus avant simplification et par rapport au lieu et à l'emprise d'avant le recadrage : un point à plus de 10 km du lieu principal (vélo : 40 ; voiture : 150 ; plusieurs villes : 3 000), ou, à pied et à vélo, hors de l'emprise élargie de moitié → « Une partie du tracé est loin du lieu de l'affiche… vérifiez les étapes » ; deux points consécutifs à plus de 1 km (vélo : 3 ; voiture : 10 ; jamais pour plusieurs villes) → « Le tracé relie des étapes en ligne droite », avec le bouton **Pointillés**. Le message reste affiché sous l'import (`#route-warn`).

### 4.4. Typographie (6 champs, 11 familles)

Interlettrage : le texte est tracé **graphème par graphème** (`glyphs`, `Intl.Segmenter` ; repli NFC) : un « é » décomposé ou un émoji composé reste d'un bloc ; largeurs mises en cache par police.

Champs : **Titre** (« Blois ») · **Sous-titre** (« Val de Loire • France ») · **Coordonnées** (automatiques ou saisies) · **Dédicace** (« Là où tout a commencé ») · **Noms** (« Prénom & Prénom ») · **Date** (« Le 23 septembre 2023 »).
Familles :

| Famille | Police | Esprit | Réglages |
| :--- | :--- | :--- | :--- |
| **Serif** (défaut) | Playfair Display | Didone à fort contraste, élégante et lisible | — |
| **Sans** | Montserrat | Linéale géométrique, contemporaine | — |
| **Mono** | Space Mono | Machine à écrire, technique | — |
| **Garamond** | Cormorant Garamond | Garalde classique, italique calligraphique, chiffres elzéviriens ; s'accorde avec les thèmes Crème & Encre et Sépia vintage | Graisse 500 et corps × 1,12, pour compenser le petit œil et le trait fin à l'impression |
| **Art déco** | Josefin Sans | Géométrique des années 1920, capitales élancées, esprit affiche de voyage ; s'accorde avec Prestige Onyx & Or et Nuit boréale | Corps × 1,04 |
| **Bodoni** | Bodoni Moda | Didone très contrastée, titres « magazine » | — |
| **Italiana** | Italiana | Capitales fines et élancées | Corps × 1,05 ; pas d'italique |
| **Fraunces** | Fraunces | Serif douce et chaleureuse | — |
| **Jost** | Jost | Géométrique façon Futura | — |
| **Bebas** | Bebas Neue | Linéale condensée en capitales, affiche | Corps × 1,18 ; pas d'italique |
| **Calligraphie** | Great Vibes | Calligraphie anglaise | Corps × 1,4 ; manuscrite (`script`) |
| **Cinzel** | Cinzel | Capitales romaines lapidaires (minuscules en petites capitales) ; titres de cartes anciennes | Pas d'italique |
| **Fell** | IM Fell English | Romain du XVIIᵉ siècle à l'encrage irrégulier, l'écriture des cartes anciennes, avec son italique | Corps × 1,05 ; latin seul |
| **Marcellus** | Marcellus | Capitales évasées des inscriptions romaines, minuscules douces | Pas d'italique |

**Police du titre et police du texte** (onglet **Textes**, section Typographie, #72) : le titre peut avoir sa propre police (« Comme le texte » par défaut) ou le style **Vintage** (première carte, valeur `*vintage` ; voir « Style des textes » ci-dessous). Sept **duos** préassortis : Origine (Playfair), Mariage (Italiana + Calligraphie), Voyage (Bebas + Jost), Classique (Bodoni + Garamond), Moderne (Jost), Chaleureux (Fraunces + Montserrat), Cartographe (Cinzel + Fell). Les cartes de police se filtrent par catégorie (Classiques, Modernes, Manuscrites, Affiche, Gravées) et montrent le titre ou les noms saisis.

**Règle de la police manuscrite** : elle n'est jamais mise en capitales, ni espacée, ni penchée. Elle ne sert qu'aux lignes d'émotion (dédicace, noms, légendes des deux lieux) ; le sous-titre, les coordonnées, la date et la légende prennent alors la police du titre (Playfair si le titre est lui aussi manuscrit).

**Style des textes, commun aux trois types d'affiche (#71, #74)** : `doc.style.typography.illusText` porte le style du titre (`style` : `auto`, `vintage`, `font`), les couleurs des lettres (`color`), de l'ombre (`shadow`) et du contour (`outline`, `''` = aucun) et le décalage de l'ombre (`off`). Les valeurs `auto` sont résolues par `textStyle()` selon le type d'affiche :

| Champ | Carte | Illustration, Carte + illus. |
| :--- | :--- | :--- |
| `style: 'auto'` | police choisie | Vintage |
| `color: 'auto'` | couleur Texte du thème | couleur Texte du thème |
| `shadow: 'auto'` | aucune | couleur du papier |

Choisir une police de titre ou un duo passe `style` à `font` ; une ambiance le remet à `auto`. En mode Carte, `drawPosterAt` pose `ui.textFx` pendant le dessin des lignes du gabarit : `ui.textFx.styled` applique à chaque ligne de texte (option `key` ; la mention des sources n'en a pas) la couleur, l'ombre et le contour proportionnés à son corps (décalage `off × 0,8 %`, contour 3,5 %), et Bebas Neue au titre en Vintage ; `drawRun` (en-tête Souvenir) fait de même, titre et date en deux segments. Taille et place restent celles du gabarit.
**Migration** : un état sans `illusText.v === 2` (antérieur aux valeurs Auto) voit son style Vintage passer à `auto` (même rendu dans chaque mode) ; pour une affiche Carte, lettres, ombre et contour reviennent à `auto` / `''`, car le mode Carte ne les dessinait pas : son rendu ne change pas. Une affiche illustrée garde ses couleurs.

**Position des textes en mode Carte (#75)** : `doc.style.typography.illusText.map = {pos, free, fpos, ffree}`, propre au mode Carte (`posOf()` renvoie l'objet du mode courant) ; `'auto'` = **dans le gabarit** (défaut, rendu inchangé). Un bloc placé sur l'une des 9 positions ou glissé (`mapMoved()`) est retiré du gabarit pendant le dessin (`ui.textHide`, lu par `textLine`), qui le traite comme une ligne masquée sans changer la géométrie : la carte garde sa taille, la zone reste vide. Il est ensuite dessiné sur toute l'affiche par la mise en page des modes illustrés (`textLayout`, `drawMapTexts`), avec les mêmes zones de prise, aimantation (sauf vers « Dans le gabarit ») et commandes clavier (Origine : retour au gabarit). Gabarit Lettres : le titre forme la carte et n'est jamais déplacé.

**Zones et présentations des textes (#86)** : `doc.style.typography.illusText.deco`, `illusText.map.deco` et `illusText.mix.deco` (`{title, foot}`, propres à chaque type d'affiche) donnent la présentation de chaque bloc : `libre` (défaut, rendu inchangé), `cartouche`, `bandeau`, `etiquette`, `filets` (celles du bloc du bas, `FOOT_DECOS`), `capsule` (le `ruban` d'avant #90), `arc`, `cachet`, `vertical` (`DECOS`). `illusText.mix.zone = {title, foot}` (`illus` par défaut, `map`, `poster`) choisit la zone du bloc en Carte + illustration (`zoneArea` : rectangle inscrit dans la forme du médaillon, partie opaque du fondu ; `illus` = la bande en Vignette). `textLayout(ctx, W, H, U, over, env)` met en page chaque bloc avec sa présentation (marges intérieures `PADS`, plaque `box`, rectangle de prise `rect`) ; `drawBlock` la dessine ; `drawBlocks` place chaque bloc dans sa zone. Sur la carte (`env.halo`), « Auto » remplace l'ombre par un contour couleur papier. Plaques : encre `plateInk` (couleur des lettres si contraste ≥ 4,5:1 sur le papier, sinon Texte du thème). Arc et cachet : lettres posées une à une le long d'un cercle (`arcLayout`) ; l'arc suit le cadre de la carte (`env.map`, `arcShape` : médaillon rond ou en arche, gabarits Médaillon et Arche), il est fixe (`hitInfo[k].fixed`) et exclu de l'alerte de débordement. Une présentation sans objet (`decoWhy`) est gardée dans l'état et rendue en texte seul (`decoOf`). `hitInfo` est désormais par bloc (`{title, foot}`, chacun avec sa zone `area` et son type `kind`). Prompt : un bloc qui ne tombe pas sur l'illustration n'y réserve plus de zone (phrase `noTitle`).

**Trait des plaques et ordre des lignes** (Textes, Plus de réglages `#textMore`, ouverte d'office si l'un de ses réglages est actif) : `doc.style.typography.illusText.plate = {line, w, color}` (`PLATE_LINES` : `solid` par défaut, `double`, `dashed`, `dotted`, `none` ; épaisseur × 0,5 à 3 ; `'auto'` = encre de la plaque, papier sur le ruban), commun aux trois types d'affiche, tracé par `plateLine` pour le cartouche (un seul cadre), le bandeau (un filet en haut et en bas) et le ruban (cadre couleur papier rentré dans la banderole). `st.lineOrder` : `null` (ordre du gabarit) ou permutation des six lignes (`order`, `src/content/config.ts` : `norm`, `sort`, `current`). `drawCartouche` trie ses lignes (chacune garde son style et son écart) ; `textLayout` trie titre et sous-titre, `footRows` la dédicace, les noms et la ligne date · coordonnées (rang de la première des deux, `infoLine` dans le même ordre) ; la bande de la vignette suit. Souvenir, Voyage et Deux lieux gardent leur disposition (note `order` de `dependentSettings`).

**Organisation de l'onglet Textes (#88)** : Vos textes (lignes, modèles), Mise en page (mises en page prêtes, une carte `.tcard` par bloc : zone, position, présentation), Typographie (duos dont Vintage, `*vintage` dans `#duos`, coché quand `textStyle().vint` ; taille de tous les textes ; couleur des lettres), puis Plus de réglages (`#textMore`, état mémorisé `cms:textMoreOpen`). La section s'ouvre d'office (`moreActive`, sans mémoriser) quand une police hors duo, l'ombre, le contour, une taille de ligne, `dedWrap`, `coordFormat`, le trait ou l'ordre diffère du défaut. Relecture : groupes `typo` (duo, Vintage, lettres), `fonts`, `textFx`, `lineSizes`, `lineOpts`, `textMore` (ces quatre derniers comptés dans l'en-tête de la section).

**Gabarits du bas, plaques et loupe (#90)** : `ftpl` (objet de positions du mode : `classique` par défaut, `pile` (une information par ligne), `ligne`, `souvenir`, `carnet`, `colonnes`, `FOOT_TPLS`) choisit la mise en forme du bloc du bas ; `footTpl` renvoie ses lignes, chacune avec une abscisse `x` depuis le bord gauche du contenu (`cl`) et son alignement `al`, et ses filets `rules`. Mode Carte : une mise en forme autre que Classique sort le bloc du gabarit ; Vignette : la bande garde Classique (`drawBand`). Présentations : le ruban est retiré (`parseDoc` le change en `capsule`) ; `etiquette` (coins coupés, `chamfer`), `capsule` (`pill`, lettres papier), `filets` (`drawRules`, sans fond, lettres et filets à la couleur des lettres). Marges intérieures `PADS` agrandies et multipliées par `illusText.plate.gap` (× 0,5 à 2,5). Loupe du mode Aperçu (`cleanView`) : transformation CSS de `#poster` (translation et échelle, bornée à l'écran), gestes sur `#clean-exit` (pincer, double toucher, molette, + − 0, flèches ; toucher simple différé de 300 ms pour distinguer le double toucher), rendu net unique par passage (`composePoster` à min(taille d'export, largeur affichée × dpr × 4), image JPEG `#zoomSharp` posée sur l'affiche, libérée à la sortie). Fond des plaques à fond papier (cartouche, bandeau, étiquette) : `illusText.plate.fill` (`'auto'` = papier, ou une teinte) et `plate.alpha` (0 à 1, 0,92 par défaut) ; l'encre des lettres et du trait « Auto » est choisie lisible sur ce fond (`plateInk(col, bg)`).

**Modèles de texte** : Rencontre, Mariage, Naissance, Maison, Voyage, Anniversaire. Un modèle remplace la dédicace ; il ne remplace les noms que s'ils sont encore ceux d'un exemple.

Le coefficient de corps (`scale`) et la graisse par défaut (`weight`) sont définis par famille dans `FONTS`.
Chaque ligne est **optionnelle** : une case à cocher devant chaque champ l'affiche ou la masque, sans effacer le texte saisi (état `show`, persisté). Dans les gabarits à cartouche (Cadre, Fondu, Médaillon), les lignes masquées ou vides sont retirées et les suivantes remontent ; le gabarit Fondu garde le bloc calé en bas. Dans le gabarit Souvenir, une ligne d'en-tête seule occupe toute la largeur, et les noms sans dédicace s'affichent seuls, sans filet.
Les textes trop longs sont réduits automatiquement pour tenir dans leur zone.

**Taille des textes.** Chaque ligne a son curseur de taille (60 à 150 %, état `textScale`), complété d'un curseur global « Tous les textes » (70 à 140 %, `textScaleAll`) ; les deux se multiplient (`tScale(k)`). Le lien « Tailles par défaut » les remet à 100 %, comme « Réinitialiser ». Exception : dans le gabarit Lettres, les lettres du titre prennent toujours la plus grande taille possible (§ 4.11) ; le curseur du titre y est sans effet.
* **Gabarits à cartouche** : quand une ligne grandit, les interlignes suivent (0,8 × l'écart de corps de la ligne, 0,25 × celui de la précédente). Si le bloc dépasse la hauteur disponible, il est réduit en entier pour tenir. Le gabarit Fondu garde le bloc calé en bas et le fait grandir vers le haut, sur la zone en fondu.
* **Gabarit Souvenir** : le titre et la date de l'en-tête gardent chacun leur taille, sur la même ligne de base (`drawRun`). En pied de page, si la dédicace et les noms dépassent la largeur, ils sont réduits du même facteur, ce qui garde le rapport entre les tailles choisies.
* **Réduction signalée** : pendant le rendu de l'aperçu, `drawText`, `drawRun` et `drawCartouche` relèvent les réductions automatiques (`noteFit`). Au-delà de 10 %, l'onglet Textes l'indique (« ↘ Réduit pour tenir dans l'affiche : dédicace (67 %) ») et le curseur de la ligne passe en orange. Si la dédicace réduite tient sur une ligne, l'avertissement propose « Passer la dédicace sur deux lignes ».
* **Dédicace sur deux lignes** (état `dedWrap`, sous le champ : Auto, Une ligne, Deux lignes) : en **Auto**, la dédicace passe sur deux lignes dès que, sur une seule, elle serait réduite de plus de 20 % (`WRAP_AT`, en tenant compte des noms à côté dans le gabarit Souvenir). La coupure se fait à l'espace qui rend la plus longue ligne la plus courte (`splitBalanced`) ; un mot seul n'est jamais coupé. Les mesures se font en unités `U`, à une taille de référence (`dedLines`, mises en cache, recalculées au chargement des polices) : la décision est la même dans l'aperçu, les vignettes et l'export. **La carte fait de la place** : dans le gabarit Souvenir, elle cède la hauteur de la deuxième ligne au pied (`souvenirFoot`), et le filet entre dédicace et noms s'allonge ; dans les cartouches sous une carte qui dépend de la hauteur (Cadre, Arche, Lettres), la carte raccourcit d'autant et le cartouche descend (`cartDed`). Les autres cartouches (Fondu, Médaillon, Cœur, Polaroid, Ciel, Deux lieux, paysage) ont déjà la place et ajoutent simplement la ligne ; le gabarit Voyage garde sa dédicace sur une ligne, à côté de la date. Quand la hauteur de la carte change, l'aperçu replace son cadre (`drawOver` → `layoutPreview`).

### 4.5. Réinitialisation

Le bouton **« Tout réinitialiser »** (`#btn-reset`), en bas de la relecture de l'onglet Export (ci-dessous), rétablit tous les réglages par défaut : lieu et cadrage (Blois), gabarit, thème et couleurs, repère, police, textes et lignes affichées, marge, épaisseurs et calques. Un premier appui affiche « Confirmer ? » pendant 4 s ; un second appui réinitialise (`resetAll`). La confirmation est intégrée à la page, car `confirm()` est bloqué dans les aperçus intégrés.
L'état est remplacé par `DEFAULT_DOC`, moteur compris : l'application revient au moteur Vectoriel GPU (la demande d'accord s'affiche s'il manque). Sont conservés : l'accord aux services tiers, les données déjà importées (en mémoire : un retour au moteur Fichier les retrouve), Mes affiches, les illustrations et les réglages de l'appareil (taille de l'interface, zone de sécurité). La réinitialisation est une étape d'historique (`commitHistory`) : « Annuler » revient en arrière, moteur excepté.

**Relecture : ce qui a changé** (`changesPanel`, `src/ui/changes.ts`). Une table unique de **parties** (repère, plusieurs lieux, itinéraire, cadrage et retouches de l'image, typographie, positions, tailles et lignes des textes, papier et dorure, couleurs, effets de tracé, ornements, ciel du jour J, tracé / calques / mise en page, rendu) dit, pour chacune, quels réglages s'écartent de `DEFAULT_DOC` (pour les couleurs : de la palette du thème choisi) et sait les rétablir. Ne comptent jamais : le lieu, le cadrage, les textes saisis, le type d'affiche, le gabarit et le thème (des choix, pas des écarts). Seules les parties qui agissent dans le type d'affiche courant sont listées (onglet visible, condition propre : ciel avec le gabarit Ciel, positions des textes du type courant…). Trois affichages :
* **pastille** sur l'onglet qui contient un réglage modifié, avec sa description (`aria-describedby`, bulle au survol) : « Réglages modifiés : Itinéraire : GPX actif ; Plusieurs lieux : 3 lieux » ;
* **compte** dans le titre des sections repliables (« Plus de réglages · 4 modifiés », « Personnaliser les couleurs ») ;
* **liste de relecture**, en tête de l'onglet Export : par partie, l'onglet, le nom, les écarts en clair, **Voir** (ouvre l'onglet, la sous-étape et les sections repliées, puis fait défiler jusqu'au réglage) et **Réinitialiser** (cette partie seule). Une réinitialisation partielle est une étape d'historique : « Annuler » la défait.

### 4.6. Ambiances et papier

**Au premier lancement** (issue #59 : non bloquant), une seule fenêtre modale s'ouvre : la demande d'accord (§ 2.4), imposée par la règle « aucune requête externe avant l'accord ». L'affiche par défaut est ensuite visible tout de suite, et une **proposition d'ambiance** (`#wel-strip`, vignettes des 13 ambiances, à défilement horizontal) s'affiche en tête des réglages, sous l'affiche, sans la masquer. Un toucher applique une ambiance (étape d'historique annulable) ; la proposition reste alors affichée pour en essayer d'autres, jusqu'à sa fermeture (✕). Utilisée ou fermée, elle ne revient plus (`cms:welcomed`). Elle ne s'affiche pas si une affiche est déjà enregistrée, ni à l'ouverture d'un lien partagé. Après « Travailler hors ligne », les réglages défilent d'abord jusqu'à l'import de fichier (section Avancé), prioritaire ; la proposition reste au-dessus.

**Ambiances** (en tête de l'onglet Style) : un toucher applique un ensemble assorti de thème, duo de polices, gabarit, repère et papier, en gardant le lieu et les textes. Vignettes rendues avec chaque ambiance ; l'ambiance active est signalée ; « Annuler » revient en arrière.

| Ambiance | Thème | Polices (titre / texte) | Gabarit | Repère | Papier |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Mariage doré | Galerie Or & Noir | Italiana / Calligraphie | Cœur | Alliances | Lisse |
| Naissance sauge | Sauge | Fraunces | Arche | Petits pieds | Grain |
| Carnet de voyage | Terracotta | Bebas / Jost | Voyage | Épingle | Kraft |
| Plan d'architecte | Plan d'architecte | Mono | Cadre | Point | Lisse |
| Nuit en ville | Néon | Bebas / Jost | Fondu | Anneau | Lisse |
| Bord de mer | Marine | Italiana / Jost | Polaroid | Ancre | Toile |
| Encre de Chine | Encre de Chine | Bodoni / Garamond | Médaillon | Cœur géométrique | Aquarelle |
| Carte ancienne | Sépia vintage | Garamond | Cadre | Étoile | Ancien, plis |
| Soirée de gala | Prestige Onyx & Or | Italiana / Garamond | Médaillon | Alliances | Lisse |
| Risographie | Risographie | Bebas / Jost | Voyage | Épingle | Grain |
| Lettres de ville | Crème & Encre | Bebas / Jost | Lettres | Point | Grain |
| Notre quartier | Souvenir | Garamond | Cadre | Cœur | Lisse |
| Souvenir | Souvenir | Playfair | Souvenir | Cœur | Lisse |

Une ambiance fixe aussi ses effets de tracé (§ 4.9), ses ornements et les plis du papier (§ 4.11) ; ceux qu'elle ne cite pas sont désactivés.

**Papier** : Lisse, Grain, Aquarelle, Kraft, Toile, Ancien. Les textures sont générées par le code (bruit pseudo-aléatoire à graine fixe), sans image. La base mesure 1 240 px de large et s'agrandit à la taille voulue : le grain est le même à l'aperçu et à l'export. Fusion `multiply` sur papier clair, `screen` sur papier sombre (texture inversée et désaturée). Dans l'aperçu, un calque `#cv-tex` posé au-dessus de l'affiche reproduit la fusion avec `mix-blend-mode` ; à l'export, elle est appliquée au canvas final.
* **Ancien** : papier jauni, bords roussis (dégradé radial), salissures diffuses et rousseurs (petites taches brunes, isolées ou en grappes).
* **Plis d'une carte dépliée** (case à cocher, avec n'importe quel papier, même Lisse) : trois volets sur la largeur et deux sur la hauteur en portrait (l'inverse en paysage) ; chaque pli est une ombre douce d'un côté, un fin trait de cassure irrégulier, et une usure plus marquée aux croisements. Ils font partie de la texture (même rendu à l'aperçu et à l'export).

### 4.7. Deux lieux

Deux cartes sur la même affiche (par exemple « Notre rencontre » et « Notre mariage »), chacune avec son cadrage et son repère, une légende éditable et ses coordonnées. Une seule carte est interactive à la fois ; l'autre est une **image figée** rendue hors écran (MapLibre ou vecteurs) et redessinée quand ses réglages changent. Le choix du lieu édité se fait dans l'onglet Lieu ou en touchant l'autre carte de l'affiche. L'export rend les deux vues à pleine résolution. Avec le moteur Fichier, la seconde vue n'affiche que les données importées : pour deux lieux éloignés, le moteur Vectoriel GPU est conseillé. Ce gabarit n'affiche qu'un repère par carte (pas de lieux supplémentaires ni d'itinéraire).

### 4.8. Carte du ciel

Gabarit **Ciel** : disque des étoiles visibles au-dessus du repère principal à la date et à l'heure choisies, puis la carte en bandeau et le texte. Données : `lib/sky/sky-data.js` (2 851 étoiles de magnitude ≤ 5,5 et 150 tracés de constellations, époque J2000), issues de d3-celestial (licence BSD-3, compilées depuis XHIP et l'UAI), chargées seulement quand le gabarit est utilisé.
* **Calcul** : temps sidéral moyen de Greenwich, angle horaire, puis hauteur et azimut de chaque étoile ; la précession depuis J2000 est négligée (moins d'un demi-degré sur des décennies). Contrôle : l'étoile Polaire est à une hauteur égale à la latitude, à 1° près.
* **Projection** : stéréographique centrée sur le zénith, l'horizon au bord du disque, nord en haut et est à gauche (vue du ciel en levant les yeux), points cardinaux autour.
* **Réglages** : date et heure locales du lieu (proposées depuis la date du texte, à 22 h), fuseau horaire (celui de l'appareil à cette date, ou de UTC−12 à UTC+14 par demi-heure), constellations, grille.
* **Couleurs** : sur papier clair, disque à l'encre du texte et étoiles couleur papier ; sur papier sombre, disque couleur terre et étoiles couleur texte. L'attribution mentionne la source des données du ciel.
* **Lune** (activée par défaut) : position et phase approchées (longitude moyenne, anomalie et argument de latitude, terme principal de chaque série ; précision de l'ordre du degré, suffisante à cette échelle). Disque grossi pour rester lisible, partie éclairée tournée vers le Soleil, terminateur elliptique selon la fraction éclairée. Dessinée seulement au-dessus de l'horizon.
* **Planètes** (activées par défaut) : Mercure, Vénus, Mars, Jupiter et Saturne, d'après les éléments képlériens moyens du JPL (E. M. Standish, valables de 1800 à 2050 ; équation de Kepler résolue par Newton, puis passage géocentrique et équatorial). Point cerclé et nom en italique, au-dessus de l'horizon.
* **Voie lactée** (désactivée par défaut) : `lib/sky/milkyway.js`, cinq niveaux de densité issus de d3-celestial (`mw.json`, BSD-3, simplifié à 0,35°, 24 Ko), chargé seulement quand l'option est cochée ; chaque niveau est un voile léger qui s'ajoute aux précédents.

### 4.9. Effets de tracé

Effets cumulables (onglet Style), rendus de la même façon par les deux moteurs, à l'aperçu comme à l'export. Toutes les mesures sont exprimées pour un cadre de 800 px, puis mises à l'échelle du cadre.
* **Eau hachurée** : hachures à 45°, au pas de 6 px, sur fond couleur terre ; les traits prennent la couleur de l'eau assombrie de 28 %, pour rester lisibles sur une eau pâle. Sur une eau presque noire (Encre de Chine), les traits sont deux fois plus fins : les hachures ne dominent plus la composition.
  * Moteur Vectoriel GPU : motif `fill-pattern` fourni à la demande (événement `styleimagemissing`). Son identifiant (`pat:<motif>:…`) contient le motif, le pas, la densité de pixels et les deux couleurs, ce qui permet de le recréer sans état. Les trois motifs (hachures, points, hachures croisées) passent par `patTile`.
  * Vecteurs : motif de canvas (`createPattern`) à la même échelle.
* **Bâtiments en contour** : un trait fin (0,35 × l'épaisseur de référence) dans la couleur des rues secondaires, à la place de l'aplat.
* **Trait crayon** : chaque classe de rue est tracée deux fois, décalée de (1,2 ; −0,9) puis (−0,9 ; 1,0) × l'épaisseur de référence, à 72 % de sa largeur et 62 % d'opacité, comme une esquisse reprise au crayon. Côté GPU, deux couches par classe avec `line-translate`. Un tracé « tremblé » a été écarté : le moteur GPU ne peut pas le produire, et l'export ne correspondrait plus à l'aperçu.

* **Lueur** : sous les rues, trois halos de la même couleur, de plus en plus serrés (6 ; 3,4 ; 2 × la largeur du trait, opacités 7, 12 et 20 %). Côté GPU, trois couches par classe avec `line-blur` ; côté vecteurs, trois traits larges et pâles (un `filter: blur()` du canvas aurait été plus doux, mais Safari ne le gère que depuis peu). Pensée pour les thèmes sombres (Néon, Onyx).
* **Lignes d'eau gravées** : cinq contours parallèles autour des rives et des cours d'eau, au pas de 2,4 px, de plus en plus pâles en s'éloignant de l'eau, comme sur les cartes gravées du XIXᵉ siècle. Encre : l'eau assombrie de 32 % (éclaircie sur papier sombre). Côté GPU, chaque ligne est une couche `line` sur le contour de l'eau avec `line-gap-width` : deux traits parallèles, celui côté eau étant recouvert par l'aplat ; côté vecteurs, un trait large à l'encre puis un trait un peu moins large couleur terre, du plus éloigné au plus proche. Elles sont tracées avant les parcs, qui les recouvrent.
* **Bâtiments pointillés** : points en quinconce (pas de 5 px) sur un fond mi-chemin entre bâtiment et terre.
* **Parcs hachurés** : hachures croisées (pas de 7 px) un peu plus sombres que les parcs.
* **Surimpression riso** : l'eau est imprimée comme une plaque à part, décalée de (2,6 ; −1,6) px et posée par-dessus les rues. Vecteurs : fusion `multiply` (`screen` sur papier sombre) à 90 % ; GPU : couches finales `fill-translate` / `line-translate` à 90 % d'opacité (le style MapLibre ne connaît pas les modes de fusion : rendu approché).

**Autour du repère** (rayon réglable de 10 à 60 % de la largeur de la carte, 30 % par défaut) :
* **Halo du souvenir** : dégradé radial couleur papier, transparent jusqu'à 0,8 × le rayon puis presque opaque à 2,6 × ; la ville se dissout en s'éloignant du lieu. Dessiné dans la couche du dessus (`drawPoster`, sous les repères) : identique avec les deux moteurs.
* **Quartier en relief** : les rues du rayon reprennent la couleur du repère, 25 % plus épaisses. Vecteurs : rues retracées dans un disque de découpe, bord net ; GPU : couches filtrées par `within` sur un polygone de 64 côtés autour du repère (seules les rues entièrement dans le disque sont colorées, d'où un bord en escalier). Le style est recalculé quand le repère bouge.

Les ambiances fixent leurs effets : Encre de Chine (eau hachurée), Plan d'architecte (bâtiments en contour), Carnet de voyage (trait crayon), Nuit en ville (lueur), Carte ancienne (lignes d'eau, parcs hachurés), Soirée de gala (lueur, dorure), Risographie (surimpression, bâtiments pointillés), Notre quartier (halo, quartier en relief) ; les autres les désactivent.

### 4.10. Fluidité du moteur Fichier (cache de tracés)

`drawVectors` ne reprojette plus les géométries à chaque image. `vecPaths` construit, pour une taille de monde $S$ donnée (zoom et largeur du cadre), des `Path2D` en pixels « monde » relatifs au centre des données ; un déplacement n'applique qu'une translation.
* **Regroupement** : les surfaces (parcs, eau) gardent un tracé par objet, rempli en `evenodd` (îles) ; les classes nombreuses (bâtiments, voies par classe et par tunnel, cours d'eau, voies ferrées) sont regroupées par carreau de 256 px (`VEC_CELL`). Seuls les carreaux visibles sont tracés, réunis en un seul tracé par appel : un croisement n'est pas peint deux fois avec les tracés transparents (tunnels, trait crayon).
* **Validité** : le cache est rattaché aux données (`WeakMap`) et à $S$ ; un import le remplace, un changement de zoom en construit un autre. Trois tailles au plus sont gardées (aperçu, seconde vue, export).
* **Mesures** (ville synthétique de 30 000 bâtiments, cadre de 1 019 × 1 253 px, Chromium sans GPU) : déplacement au zoom 14 de 173 à 21 ms par image, au zoom 16 de 5,3 à 3,4 ms ; construction du cache, une fois par zoom, 23 à 30 ms.
* **Rendu** : identique à l'ancien tracé au pixel près, pour tous les effets et à la taille de l'export (au plus 1 pixel d'écart d'anticrénelage sur 5,8 Mpx).

### 4.11. Finitions : dorure, ornements, gabarit Lettres

Tous trois sont dessinés par `drawPoster` dans la couche du dessus : même rendu avec les deux moteurs, à l'aperçu et à l'export.
* **Dorure** : les textes, filets, contours et repères prennent un dégradé métallique tiré de leur propre couleur (ombre à −45 %, reflet à +62 %, en bandes diagonales sur toute l'affiche) ; l'or devient feuille d'or, le blanc argent, le terracotta cuivre. Les dégradés sont calculés à chaque rendu (`paint`, `foilGradient`) puis abandonnés : hors de `drawPoster` (vignettes des repères), la couleur reste unie. À l'impression, c'est une illusion de dorure ; un calque séparé pour la dorure à chaud reste à faire.
* **Ornements** (cases à cocher, sur chaque carte de l'affiche) :
  * **Échelle graphique** : longueur ronde (10 m à 50 km) la plus proche de 20 % de la largeur de la carte (26 % dans une forme), calculée au centre de la vue ($40\,075\,017 \cos\varphi / S$ m/px) ; quatre segments alternés sur une plaque de papier, en bas à gauche (centrée en bas dans un médaillon ou un cœur).
  * **Rose des vents** : huit pointes, couronne graduée, nord marqué ; en haut à droite (placée dans la forme pour le médaillon, le cœur et l'arche). Une seule, sur la première carte.
  * **Graduations** : méridiens et parallèles à pas rond (de 15″ à 2°, au plus cinq dans la largeur) en tirets pâles ; dans un cadre rectangulaire, repères au bord et valeurs en degrés et minutes (`1°19,5′E`, `47°35′N`).
* **Gabarit Lettres** : la carte occupe le haut de l'affiche ; un voile couleur papier (90 %) la recouvre, sauf dans les lettres du titre, découpées en `destination-out` sur un canvas intermédiaire de la taille de la carte (libéré aussitôt). Les lettres, en capitales de la police du titre, prennent la plus grande taille possible : sur une ligne, ou un mot par ligne si c'est plus grand ; un filet fin les détoure. La carte reste interactive dans l'aperçu : on la déplace sous les lettres. Le cartouche dessous reprend les autres lignes.

### 4.12. Mes affiches : sauvegarde et restauration de la configuration

La section **Mes affiches** (onglet Export, « Sauvegarde » ; ouverte aussi par `openSaves()`) garde la configuration complète d'une affiche : lieu, cadrage, repères et itinéraire, textes et tailles, gabarit, thème et couleurs, polices, effets, ornements, papier, ciel, type d'affiche et réglages de l'illustration. Ne sont pas inclus le moteur cartographique (choix de l'appareil) ni les données importées du moteur Fichier, trop volumineuses : on les réimporte. Une affiche illustrée garde la **référence** de son image (empreinte SHA-256) ; l'image elle-même est dans IndexedDB (§ 4.13).
* **Dans le navigateur** (IndexedDB, 40 affiches nommées au plus ; § 8.3) : chaque affiche est un **enregistrement** `{id, name, savedAt, updatedAt, thumbnail, doc}`, avec son propre historique. L'affiche en cours en est une aussi (préférence `cms:currentId`) : tant qu'elle n'a pas de nom elle n'est pas dans la liste. Nom proposé : titre et noms. **Enregistrer** donne son nom à l'affiche en cours ; sous le nom d'une **autre** affiche (casse ignorée), une **confirmation** est demandée (« Remplacer » / « Annuler », signal `replace-ask`, `#replace-ask`) ; confirmée, l'affiche du même nom est remplacée par l'affiche en cours (nom saisi, remontée en tête) ; sous son propre nom, l'affiche en cours est simplement mise à jour. Avec Ctrl + S, un nom déjà pris ouvre Mes affiches pour la confirmation. À 35 affiches ou plus, un message signale que la limite de 40 approche ; sous un autre nom alors que l'affiche en cours est déjà nommée, c'est une copie (document et historique), qui devient l'affiche en cours. Vignette JPEG d'environ 150 px (carte réelle avec le moteur Fichier, schématique avec le moteur GPU, dont le canvas n'est pas relisible). **Ctrl + S** (⌘ + S) enregistre l'affiche en cours sous son nom proposé.
* **Restaurer** ouvre l'affiche choisie : elle devient l'affiche en cours, **avec son propre historique** (Annuler et Rétablir portent sur elle seule). L'affiche quittée est enregistrée avec son historique ; sans nom, elle reçoit le nom proposé et entre dans Mes affiches (sauf si elle est restée telle qu'à la création). Supprimer une affiche supprime aussi son historique ; supprimer l'affiche en cours la retire de la liste sans la fermer. Un fichier de configuration ou un lien partagé, eux, passent par `applyConfig` : validation par `parseDoc`, étape d'historique annulable dans l'affiche en cours ; en cas d'échec, l'affiche précédente revient intacte.
* **Fichier de configuration** (« Télécharger l'affiche en cours » ou ⤓ sur une sauvegarde) : `affiche-<nom>.json`, `{format: "city-map-studio/configuration", version: 3, app, name, savedAt, state}`. **Illustrations** : avec la case « Inclure les illustrations dans les fichiers » (cochée par défaut), un fichier dont une affiche est illustrée passe en **version 2** et ajoute `images: {<empreinte>: {data: "data:image/webp;base64,…", name, w, h}}` ; sans la case, ou si l'image n'est plus dans le navigateur, seule l'empreinte voyage (version 1) et l'illustration sera à réimporter. **Sauvegarde complète** : `mes-affiches-<date>.json`, `{format: "city-map-studio/sauvegardes", version: 1, saves: [...]}`. Les deux s'ouvrent avec « Ouvrir un fichier » : une configuration est appliquée, une sauvegarde complète est fusionnée dans la liste (sans doublon : même identifiant et même date ; limite de 40). Un état brut (ancien format, sans enveloppe) est aussi accepté.
* **Sécurité** : tout ce qui est relu (navigateur ou fichier) est traité comme un lien partagé. Taille bornée (1 Mo pour une configuration, 16 Mo pour une sauvegarde complète, 1 000 entrées lues au plus ; avec illustrations, 60 Mo et 400 Mo, 50 images lues au plus, chacune de 40 Mo au plus, décodée puis ré-encodée, refusée si elle est illisible ou si son empreinte n'a pas 64 caractères hexadécimaux, et jamais écrite à la place d'une image déjà présente sous la même empreinte), JSON vérifié, champs connus seulement, `parseDoc` sur chaque état, nom tronqué à 80 caractères et toujours inséré comme texte, vignette acceptée seulement si c'est une image `data:` (JPEG, PNG ou WebP) de moins de 120 Ko. Un fichier non reconnu est refusé sans rien modifier. Un fichier d'une version plus récente est ouvert (réglages inconnus ignorés) avec un avertissement. Navigateur plein : message explicite, rien n'est perdu.

### 4.13. Affiche illustrée (mode Illustration)

Le **type d'affiche** (`st.mode`, sélecteur `#mode-seg` épinglé au-dessus des onglets, § 6) vaut **Carte** (`map`, l'affiche cartographique), **Illustration** (`illus`) : une affiche de voyage façon vintage, faite d'une illustration de la ville et d'un grand titre, ou **Carte + illustration** (`mix`, § 4.14). Changer de mode conserve le lieu, les textes, les polices, le format et l'image.

**Principe** : l'application **ne génère pas l'image**. Elle rédige un **prompt** pour l'IA de l'utilisateur (ChatGPT, Gemini…), qui pose ses questions, propose des thèmes et livre une illustration **sans texte ni marge** ; l'utilisateur l'importe, l'application la cadre, la retouche et pose le titre avec de vraies polices. Aucune clé API, aucune requête réseau, aucun service tiers : la carte n'est pas affichée (`renderMap` ne crée ni ne réveille MapLibre) et aucune mention cartographique n'est inscrite.

* **Onglets** : Lieu, **Illustration**, Textes, Style, Export (pas de Repère : il n'y a pas de carte). Le Lieu reste modifiable (#77), sans placement sur la carte ni zoom (`maponly`) : la ville et le lieu de rencontre donnent le titre, les coordonnées inscrites et les pistes du prompt. Les onglets Textes et Style montrent les mêmes réglages que pour une carte (#71), et chacun y agit de la même façon (#77, § 4.15). Style garde ambiances, thème (papier et couleur Auto des textes), couleurs d'après l'illustration ou une photo, papier (dont « Papier jauni sur l'illustration »), plis et dorure ; les réglages propres à la carte (« Plus de réglages » : gabarits, touche d'or, tracé, effets, ornements, calques, couleurs détaillées) sont masqués (classe `maponly`).
* **Étape 1 · Prompt** (`buildPrompt`, fonction pure) : ville et région (titre et sous-titre de l'affiche), pistes facultatives (8 au plus ; « L'IA propose » par défaut ; saisies, ou trouvées dans la carte, ci-dessous), moment de la journée, saison, palette (proposée par l'IA, couleurs du thème de l'affiche, d'une photo), langue (français ou anglais). Le prompt interdit **tout texte et toute marge** en tête, puis au moment de générer (« no text, no letters, no title, no typography, no border, no frame, full bleed »), et demande à l'IA de **vérifier elle-même** l'image et de la régénérer au besoin (premiers essais : titre ajouté, marge crème). Il impose les proportions du format (A4 et A3 : 1:1,414 ; 50 × 70 : 5:7, avec au moins 4000 px ; sinon 2:3 ; paysage à l'avenant), réserve une zone calme à la position du titre et, si des lignes de pied sont affichées, du côté opposé. Les choix déjà tranchés sortent de la liste des questions. **Copier le prompt** passe par le presse-papiers (repli : texte sélectionné et `execCommand('copy')`).
* **Pistes lues dans la carte** (bouton « Trouver des pistes dans la carte ») : monuments (château, palais, phare, fort, ruines, cathédrale ou basilique — une simple église compte moins —, attraction, musée, point de vue), cours d'eau, plans d'eau, sommets, parcs, et paysages génériques (vignobles, bord de mer, port). Moteur Fichier : éléments nommés gardés à l'import (`osmData.named`, 5 000 au plus, étiquettes utiles seulement). Moteur GPU : carte MapLibre hors écran du lieu (`engines.mlQuery`, même file d'attente que les rendus d'export ; tuiles OpenFreeMap, donc avec l'accord préalable), couches OpenMapTiles `poi`, `waterway`, `water_name`, `mountain_peak`, `park`, `landcover`, `water`. Classement (`rankPistes`, fonction pure) : poids du type, rang OpenMapTiles (importance), distance au centre ; un nom une seule fois ; 6 pistes au plus, proposées en puces (« + nom ») qu'un toucher ajoute au prompt.
* **Pistes Wikipédia** (issue #46, option désactivée par défaut, § 2.4) : articles géolocalisés autour du lieu principal, classés par `wiki.rankWiki` (fonction pure) : 3 × ln(1 + nombre de langues) + ln(1 + longueur en milliers de caractères) − 0,3 × distance en km ; communes, quartiers, divisions administratives, gares, établissements scolaires, voies… écartés d'après la description courte ou le titre, comme la ville de l'affiche elle-même ; « (Blois) » retiré des titres. Blois : Château de Blois, Cathédrale Saint-Louis de Blois, Pont Jacques-Gabriel… Les 6 meilleures passent en tête des puces proposées.
* **Étape 2 · Image** : glisser-déposer (zone ou aperçu), collage (Ctrl + V), bouton **« Coller l'image »** (issue #57 : `navigator.clipboard.read()`, au toucher seulement, proposé si l'API existe ; presse-papiers sans image ou accès refusé : message et renvoi au fichier ; aucun lien vers une IA tierce) ou choix d'un fichier ; sur écran tactile (`pointer: coarse`), le texte d'aide ne parle ni de glisser-déposer ni de Ctrl + V ; **PNG, JPEG ou WebP** (HEIC : issue #47), 40 Mo au plus, 64 px de côté au moins. L'image est décodée (`createImageBitmap`) puis **ré-encodée** dans un canevas : seuls les pixels sont gardés (métadonnées, coordonnées GPS comprises, écartées) ; au-delà de `min(36 Mpx, 0,6 × CANVAS_MAX_PX)`, elle est réduite. Une copie de 1600 px de côté au plus sert à l'aperçu.
* **Conservation** (issue #43) : l'état ne garde que `st.illus.img = {ref, name, w, h}`, où `ref` est l'**empreinte SHA-256** du fichier importé. L'image ré-encodée (WebP 95 %) est rangée dans **IndexedDB** (base `city-map-studio`, magasin `images`, clé : l'empreinte) ; `navigator.storage.persist()` est demandé à la première image. L'image affichée suit toujours la référence de l'état : démarrage, restauration de Mes affiches, fichier, lien, « Annuler » la rechargent depuis IndexedDB. **Introuvable** (effacée par le navigateur, notamment par Safari après 7 jours sans visite d'un site non installé ; navigation privée ; affiche venue d'un lien ou d'un fichier sans image) : message « Illustration introuvable dans ce navigateur : « nom » (L × H px) », emplacement « Illustration à importer » sur l'aperçu, export désactivé, ligne d'état « Illustration à réimporter » ; une seule tentative de chargement par référence. **Réimport** : même empreinte → « Illustration retrouvée », cadrage et retouches conservés ; autre image → signalé, elle remplace l'ancienne (cadrage remis à zéro). Sans IndexedDB : l'image est gardée en mémoire pendant la visite, avec un avertissement. **Nettoyage** : au démarrage et après la suppression d'une affiche, les images que n'utilisent ni l'affiche en cours ni Mes affiches sont effacées (« Retirer » ne les efface pas aussitôt : « Annuler » les retrouve pendant la visite).
* **Lien partagé** : il ne contient que la référence, jamais l'image ; le destinataire voit « Illustration à importer » et le message de copie le rappelle.
* **Qualité d'impression** (`quality`) : ppp effectifs pour A4, A3, 50 × 70 et 10 × 15 cm, selon l'orientation, le cadrage et le zoom ; **bonne** ≥ 200 ppp, **juste** ≥ 140, **insuffisante** en deçà (10 × 15 cm : **300 / 200**, une petite photo étant regardée de près) ; le format courant est mis en avant. Exemple : 1696 × 2528 px → A4 205 ppp (bonne), A3 145 (juste), 50 × 70 86 (insuffisante). **Agrandir ×2** : rééchantillonnage lissé puis léger renforcement des contours, à l'export seulement, borné par la mémoire ; le lissage est crédité de 45 % (aucun détail n'est inventé, ce que dit l'interface).
* **Cadrage** (`st.illus`) : remplir l'affiche ou image entière (bandes de la couleur du fond), zoom de 30 à 300 % de l'ajustement (sous 100 %, l'image rapetisse et laisse voir le papier ; elle reste découpée par sa zone, celle de la composition en Carte + illustration), décalage en fraction de la zone (le centre de l'image y reste, ou ses bords restent atteignables quand elle déborde : `bound`), « Recentrer ». Gestes en Modification, choix Illustration (§ 6.2) : glisser, pincer autour des doigts, molette autour du pointeur, double toucher (ajustée, centrée), aimantation au centre et aux bords de la zone, taille affichée (`#zoom-badge`). **Retouches** point par point (`processPixels`, identiques à toute résolution) : luminosité, contraste, saturation ; **filtre vintage** léger (sépia 18 %) ou marqué (sépia 42 %, contraste + 6 %, saturation − 15 %) ; **aplats** (6 niveaux par couche). **Grain** : bruit fixe d'une base de 1240 px agrandie (même grain à l'aperçu et à l'export) ; **papier jauni** : `#E7D6B0` en produit.
* **Textes** (`doc.style.typography.illusText`, communs aux trois types, § 4.4) : style du titre **Vintage** par défaut (`auto` ; Bebas Neue en capitales, interlettrage 3 %, ombre décalée nette) ou police choisie ; couleurs des lettres (Auto, nuancier ou couleur libre), de l'ombre (Auto : couleur du papier) et du contour (« aucun » possible) ; décalage de l'ombre ; **9 positions** (haut, milieu, bas × gauche, centre, droite). Le sous-titre suit le titre ; dédicace, noms, date et coordonnées se placent du côté opposé, centrés. `drawText` accepte une police imposée (`fk`), une ombre et un contour.
* **Déplacer les textes** (issues #48 et #53) : deux blocs, le **titre** (titre et sous-titre) et le **bloc du bas** (dédicace, noms, date et coordonnées, toujours groupés).
  * Placement : 9 positions prédéfinies (`pos`, `fpos`), « Auto » pour le bloc du bas (à l'opposé du titre, centré : le rendu d'avant, vérifié lettre par lettre), ou **position libre** (`free`, `ffree` : centre du bloc en fraction de la zone des textes, identique à l'aperçu, à l'export et d'un format à l'autre).
  * Glisser sur l'aperçu : des zones de prise transparentes (`#hit-title`, `#hit-foot`, 44 px de haut au moins) couvrent les deux blocs ; partir d'un texte le déplace, ailleurs l'illustration ou la carte bougent comme avant. Comme elles sont au-dessus de la carte, glisser un texte posé sur le médaillon ne la déplace pas. Aimantation sur les axes centraux pendant le geste ; à la fin, retour à la position prédéfinie (ou à « Auto ») la plus proche si le bloc en est à moins de 4 %.
  * Clavier : Tab atteint chaque bloc ; flèches = 1 % de la zone (Maj : 5 %), Origine = retour à la grille (ou à « Auto »), Échap = sortie.
  * Alignement des lignes selon le tiers où se trouve le centre du bloc (gauche, centre, droite).
  * Chevauchement autorisé, signalé dans l'onglet Textes (bloc du bas sur le titre ; texte sur la carte du médaillon).
  * Vignette : les deux blocs se placent à gauche, au centre ou à droite de la bande (déplacement horizontal seulement).
  * Prompt : la zone calme du titre et celle des lignes du bas suivent leur position réelle (la plus proche).
  * Une seule fonction de mise en page (`textLayout`) sert au rendu, aux zones de prise, à l'aimantation et au prompt.
* **Rendu** : `geom` renvoie `g.illus` (aucune vue de carte) et `drawPoster` délègue à `draw` : fond et image dans la passe `under`, textes dans la passe `over`. Aperçu et export restent identiques. Sans image, l'aperçu montre un emplacement en pointillés et l'export est désactivé (message si on le demande). La carte MapLibre, masquée, ne modifie plus le cadrage (son cadre a une largeur nulle : le zoom n'en est pas déduit).

### 4.14. Carte + illustration (mode `mix`)

* **Onglets** : Lieu, Repère, **Illustration**, Textes, Style, Export. Tous les réglages de la carte restent disponibles (moteur, repère, halo, thèmes, effets, ornements, calques, attributions), sauf les ambiances et les gabarits, remplacés par la composition (classes `layoutonly`, `maponly`, `illusonly`, `pureillus`, `mixonly`). Deux lieux, ciel et légendes des deux lieux ne s'appliquent pas.
* **Étape Composition** (avant Prompt et Image ; ouverte d'office tant qu'aucune image n'est importée), `st.mix = {compo, shape, pos, split}` :
  * **Médaillon** (`med`) : l'illustration couvre l'affiche ; la carte est dans une forme de 45 % du petit côté (**rond**, **cœur** à 92 % de hauteur, **arche** à 120 %), centrée en largeur, **en haut** (à 24 % de la hauteur), **au centre** ou **en bas** (12 % au-dessus du bord). Un anneau couleur papier et un filet de la couleur du titre l'entourent. Titre et lignes de pied comme en mode Illustration (9 positions).
  * **Vignette** (`vig`) : la carte encadrée (double filet du gabarit Cadre, marge de l'onglet Style) ; l'illustration dans une **arche** de proportions 3:4 (30 % de la largeur ; 22 % en paysage), en haut à droite de la carte, bordée de papier avec une ombre portée ; une **bande** de 24 % du petit côté sous la carte reçoit titre, sous-titre, dédicace, date et coordonnées, centrés et réduits ensemble pour y tenir (couleur du titre si elle se lit sur le papier, sinon l'encre du thème).
  * **Haut / bas** (`hb`) : l'illustration sur la moitié haute (ou les deux tiers : `split`), la carte en dessous, séparées par un filet couleur papier ; titre et lignes de pied dans l'illustration.
  * **Côte à côte** (`cote`) : l'illustration à gauche, la carte à droite ; la choisir passe l'affiche en paysage. Titre réduit à la largeur de la moitié.
  * **Fondu** (`fondu`) : l'illustration couvre l'affiche ; la carte occupe les 42 % du bas et s'efface vers le haut (opaque à partir de 45 % de sa hauteur) : masque CSS à l'aperçu, carte rendue à part puis masquée (`destination-in`) à l'export. Textes dans le haut.
* **Prompt** : il connaît la composition. Médaillon : zone calme de la forme et à sa position, en plus de la zone du titre. Vignette : sujet unique, centré, lisible de loin, sans zone de titre, proportions 3:4. Haut / bas et côte à côte : place de l'illustration dans l'affiche, et proportions de sa zone (`ratioText` : la plus proche d'une liste usuelle, avec en secours la plus proche de celles des générateurs : 2:3, 3:4, 1:1, 4:3, 3:2, 16:9). Fondu : bas de l'image simple (eau, prairie, chemin). La phrase transmise est affichée dans l'étape Composition.
* **Qualité d'impression** : calculée sur la zone réellement occupée par l'illustration (`region`) ; la vignette demande ~3,3 fois moins de pixels que la pleine page.
* **Couleurs de la carte d'après l'illustration** : onglet Style, « Couleurs d'après une image » (`palette`, § 4.2), source « L'illustration » (copie d'aperçu, `previewImage`). Dans l'autre sens, la palette « Thème de l'affiche » du prompt transmet les couleurs de la carte à l'IA.
* **Marge et contour** (#77) : la marge (passe-partout) agit sur la Vignette, le « Contour de la forme » sur le Médaillon (sans lui, seul le filet couleur papier détache la carte) ; masqués pour les autres compositions (`updateLayoutUI`).
* **Gestes** : médaillon : glisser hors de la carte déplace l'image, dans la carte déplace la carte ; vignette : une zone de prise (`#illustration-hit`) au-dessus de la carte déplace l'image, la carte garde ses gestes ailleurs. Décalage en fraction du cadre de l'illustration. **Calque cadré** (#77, bouton flottant `#bLayer`, illustration importée) : zoom, recentrage et verrou « Toucher pour cadrer » agissent sur la carte (par défaut) ou sur l'illustration (`layer`) ; l'illustration cadrée, la carte est figée (`#app[data-layer=illus] #slot`). Sur téléphone, seul le calque cadré se déplace.

### 4.15. Mêmes capacités d'édition dans les trois types d'affiche (#77)

Règle : un réglage visible agit dans le type d'affiche courant ; sinon il est masqué (§ 6.1). Vérifié par les affiches de référence et `layout.test.ts` ; la parité fine entre types n'est plus testée (`docs/portage-tests-python.md`).

* **Textes** : les modes illustrés (et les blocs sortis du gabarit en Carte, #75) passent par `textLayout`, dont le bloc du bas (`footRows`) suit les mêmes réglages que les gabarits : dédicace sur une ou deux lignes (`dedLines`, réglage `dedWrap`), noms, ligne « date · coordonnées » composée de morceaux à leur propre taille (`infoLine`, `drawLine` : Taille de la date et Taille des coordonnées), légende des lieux numérotés (Carte + illustration ; jamais en Illustration, sans repère). La bande de la vignette reprend ces lignes.
* **Positions des textes** : propres à chaque type (`illusText` pour l'Illustration, `illusText.mix`, `illusText.map`) ; un état antérieur donne à la Carte + illustration les positions jusque-là partagées (`parseDoc`).
* **Pas d'effet de bord** : une ambiance n'applique que ce qui existe dans le type courant (Illustration : thème, polices, papier, plis, dorure ; Carte + illustration : sans gabarit) et le message le dit ; « Côte à côte » rend l'orientation d'avant quand on choisit une autre composition ; le titre « Auto » (Police en Carte, Vintage ailleurs) est expliqué sous les polices du titre (`#title-auto`).
* **Couleur du repère** : puce « Auto » (couleur Repère du thème), et puce de la couleur en cours enfoncée (`aria-pressed`).
* **Cadrage** : les boutons flottants +, − et « Centrer » agissent sur le calque cadré (Illustration : l'image, dès qu'elle est importée ; Carte + illustration : le choix Carte ou Illustration de « Que déplacer ? »), comme la Modification (§ 6.2).
* **Rendu** : `geom` renvoie `g.mix`, `g.map` (une vue), `g.illus` (et `g.band`) ; `drawPoster` délègue à `drawMix` : image du médaillon dans la passe `under`, carte (export), halo, ornements, repères, anneau ou cadre, vignette, textes et attribution OpenStreetMap dans la passe `over`. Export : il faut l'accord réseau (moteur GPU) et l'image.

## 5. Export haute définition

### 5.1. Formats et résolution

* **Formats** (onglet Export, section « Rendu », état `format`, table `FORMATS`) : A4 (2480 × 3508 px à 300 DPI, par défaut), A3, 50 × 70 cm et **10 × 15 cm** (tirage photo chez un labo : 1181 × 1772 px à 300 DPI, sans marge de fond perdu ; la question d'un fond perdu de 3 mm reste ouverte, issue #50), en portrait ou en paysage. A4 et A3 ont le rapport √2 ; 50 × 70 cm, le rapport 7/5 ; 10 × 15 cm, le rapport 3/2 : l'aperçu, les vignettes et la mise en page suivent (tailles en `U`). Le format ne change pas le contenu de la carte : une affiche plus grande montre la même zone, plus détaillée. L'export est un **recalcul intégral** à pleine résolution, jamais un agrandissement de l'aperçu.
* **Résolution et limites des canevas** (`exportSpec`) : 300 DPI si le canevas tient dans `CANVAS_MAX_PX`, sinon la plus haute résolution qui tient, par pas de 10 DPI. La limite est de 16,7 Mpx sur iPhone, iPad et Android (au-delà, Safari iOS rend un canevas vide) et de 40 Mpx ailleurs (mémoire). La résolution abaissée est annoncée sous le choix du format, sur le bouton d'export et dans le résultat de l'export.

  | Format | Ordinateur | iPhone, iPad, Android |
  | :--- | :--- | :--- |
  | A4 | 2480 × 3508 px, 300 DPI (8,7 Mpx) | identique |
  | A3 | 3508 × 4961 px, 300 DPI (17,4 Mpx) | 3391 × 4795 px, 290 DPI (16,3 Mpx) |
  | 50 × 70 cm | 5315 × 7441 px, 270 DPI (39,5 Mpx) | 3346 × 4685 px, 170 DPI (15,7 Mpx) |
  | 10 × 15 cm | 1181 × 1772 px, 300 DPI (2,1 Mpx) | identique |

  170 DPI suffisent pour une affiche de 50 × 70 cm regardée à plus d'un mètre.
* **Mémoire** : en A4, 8,7 Mpx, sous la limite de 16,7 Mpx de Safari iOS, et un canvas WebGL d'environ 2160 × 2500 px, sous la limite de 4096 px. Les grands formats restent sous ces limites grâce à `exportSpec` et au rendu en tuiles (§ 5.3) ; le canevas de l'affiche est libéré dès l'image encodée, avant d'assembler le fichier final.

### 5.2. Fichiers produits

* **Type** (« Image PNG » ou « Document PDF », état `fileType`) : le PNG est sans perte et porte sa résolution (`pHYs`). Le PDF (`pdfFromJpeg`, écrit sans bibliothèque : six objets, table `xref` exacte) contient une page à la taille exacte d'impression (mm → points PostScript, `MediaBox` et `TrimBox`), où l'affiche est une image JPEG qualité 0,95 (`DCTDecode`) aux dimensions de l'export, sans rééchantillonnage ; titre en UTF-16 (accents). jsPDF n'a pas été retenu : 350 Ko à embarquer pour une seule image par page. Noms : `affiche-carte-[ville]-300dpi.png` en A4, `affiche-carte-[ville]-a3-300dpi.png`, `affiche-carte-[ville]-50x70-270dpi.pdf`, `affiche-carte-[ville]-10x15-300dpi.png` (page PDF de 100 × 150 mm, soit 283,46 × 425,20 pt)… ; en mode illustré, `affiche-illustration-…`

### 5.3. Étapes de l'export (`exportPoster`)

1. Attente du chargement des polices (`document.fonts.load`), puis contrôle par `document.fonts.check` : si une variante manque, l'export se fait avec une police de secours et le signale dans le résultat de l'export.
2. Création d'un canvas aux dimensions du format (2480 × 3508 en A4) et dessin de la couche basse.
3. Carte :
   * **MapLibre** : instance hors écran de 800 px CSS de large, `pixelRatio` = largeur du cadre / 800 (environ 2,7 en A4), `preserveDrawingBuffer`, `maxCanvasSize` 8192, attente de l'événement `idle` (45 s au plus), puis `drawImage` dans le cadre. Au-delà du côté maximal d'un canevas WebGL (`glMax` : 4096 px au plus, moins si l'appareil l'impose), la carte est rendue **en tuiles** : même zoom, centres décalés en Mercator (tuiles de 512 px), chaque tuile débordant de 8 px CSS sur ses voisines puis découpée au recollage, ce qui évite tout effet de bord sur les traits et les motifs. Le rendu en 2 × 3 tuiles est identique au rendu d'un seul tenant (l'ancien test `maplibre.py`, retiré) ;
   * **Fichier** : re-projection directe des géométries dans le cadre, à pleine résolution (cache de tracés propre à cette taille, cf. § 4.10).
4. Couche haute (repère, filets, textes) à la même échelle.
5. `toBlob('image/png')`, injection d'un chunk **`pHYs`** (11 811 px/m = 300 DPI) pour que les logiciels ouvrent le fichier à la bonne résolution, puis téléchargement de `affiche-carte-[ville]-300dpi.png` (en PDF : `toBlob('image/jpeg', 0.95)` puis `pdfFromJpeg`). Sur mobile, le partage natif (`navigator.share`) est proposé quand il est disponible ; si le téléchargement est bloqué, l'image reste enregistrable par appui long.

Préalables : accord réseau avec le moteur Vectoriel GPU, données importées avec le moteur Fichier, illustration présente dans les modes illustrés, contexte WebGL disponible ; sinon l'export est refusé avec un message.

**Export en Worker (#119).** Quand le navigateur sait lancer un Worker module et crée des `OffscreenCanvas` (et que la page est servie en http), `exportPoster` confie la composition et l'encodage à `js/render.worker.<empreinte>.js` (`src/render/worker.ts`, adresse injectée par le build, listée dans `sw.js`) : la page prépare les polices de la page et les cartes MapLibre (`prepareCompose`), transfère les cartes en `ImageBitmap`, puis reçoit le fichier final. Données transférées : le document (copie JSON), les cartes (transférées sans copie), les données du moteur Fichier (copiées une fois par jeu de données, ensuite seulement leur identifiant), l'illustration (`ImageBitmap`) et les données du ciel (une fois). Le Worker déclare les polices depuis `lib/fonts/fonts.css` (`FontFace`), compose, applique le papier, encode le PNG (chunk `pHYs`) ou le PDF (JPEG dans une page) et renvoie le fichier ; il est libéré après 30 s d'inactivité. **Repli** : sans Worker module ni `OffscreenCanvas`, ou si le Worker échoue (script introuvable, erreur), l'export se fait sur le fil principal, sur un `OffscreenCanvas` quand il existe : un canevas de page et un `OffscreenCanvas` rastérisent légèrement différemment les remplissages sous un masque de découpe à bords fractionnaires (quelques niveaux sur des bords de tracé), donc les deux chemins d'export produisent **exactement le même fichier** (vérifié par le parcours 7, octet pour octet). Les références d'image (§ 9.4) comparent le rendu du canevas de page (`composePoster`), inchangé.

**Essais de performance (#135)** (`src/features/perf-scenario.ts`, rapport dans `src/core/perf-report.ts`, procédure dans `src/ui/perf-guide.ts`, fenêtre « À propos et dépannage » : `src/ui/about.tsx`) : le bouton « Lancer les essais » enchaîne, sur des affiches de démonstration tenues en mémoire (un document et une Série de 6 villes), la grille de 9 vignettes (`startGrid`), la Série de 6 vignettes (`startThumbs`), les exports A4 et 10 × 15 (`exportInWorker`, sans téléchargement), le réglage visible (`changed({all: true})` jusqu'à la mesure `reglage`) et un geste simulé (événements de pointeur ou de souris, intervalle entre images mesuré ; essai « non joué » si la carte n'a pas bougé). 3 passages par essai : médiane (jugée au budget) et pire cas. L'affiche de l'utilisateur n'est pas touchée : `lendDoc` (src/core/doc/store.ts) prête le document de démonstration sans révision ni historique, `ui.comparing` bloque l'enregistrement différé, et tout est rétabli à l'identique à la fin (ou en cas d'annulation ou d'erreur). Le rapport est un texte Markdown (version, appareil, écran, moteur, tableau mesure / résultat / budget / ✓✗) ; les 5 derniers rapports se gardent sur l'appareil (`cms:perf:reports`, 30 000 caractères au plus), effaçables d'un bouton. Budgets ajoutés à `src/core/perf.ts` : grille de 9 vignettes ≤ 2,5 s, première vignette ≤ 0,5 s, Série de 6 vignettes ≤ 3 s. Analyse d'automatisation (options, limites, recommandation) : `docs/analyse-automatisation-essais.md`. L'ancien « Essai des Variantes » (`src/view/variants-trial.ts`, porte 2) est retiré.

### 5.4. Zone de sécurité (impression maison)

Issue #60 ; onglet Export, section « Rendu ». Les imprimantes de bureau n'impriment pas jusqu'au bord (3 à 5 mm). Une case affiche un **trait pointillé à 5 mm du bord** (`#safe-guide`, élément posé sur l'aperçu : il n'est jamais exporté), calculé selon la largeur imprimée du format et l'orientation. Pendant le rendu de l'aperçu, les textes (`drawText`, `drawRun`, boîte de la ligne de base à 75 % de la taille, jambages ignorés) et les repères sont relevés (`fitSink`, transformation courante appliquée) ; ceux qui entrent dans la bande sont nommés dans une alerte, avec le conseil d'augmenter la marge. La mention des sources est placée à 0,38 × la marge du bas : elle entre dans la bande en dessous d'une marge d'environ 6 % (A4, A3), et toujours en 10 × 15 cm (moins de 5 mm même à 12 %) : l'alerte conseille alors d'imprimer sans marge ou de confier le tirage à un laboratoire photo. Réglage de l'appareil (`cms:safeZone`), hors de l'état de l'affiche. Un conseil près du bouton d'export rappelle d'imprimer en « Taille réelle / 100 % », et non « Ajuster à la page ». Pas de fond perdu ni de traits de coupe (impression maison). l'ancien test `safezone.py`, retiré.

### 5.5. Composition commune et aperçu au mur

* **Composition commune** (`composePoster`) : la même fonction produit l'export, l'aperçu au mur et les vues des deux lieux ; elle rend chaque vue (une ou deux), puis l'affiche et enfin le papier.
* **Aperçu au mur** (onglet Export, section « Rendu ») : l'affiche rendue à 1 100 px environ, dans un cadre (chêne, noir, blanc, doré) avec ou sans passe-partout, sur un mur au choix (blanc cassé, sauge, terracotta, béton, nuit), avec une ombre portée. L'image se télécharge en PNG.

### 5.6. Partage par lien

Onglet Export, section « Sauvegarde ». L'état de l'affiche, sans le moteur cartographique, est compressé (`CompressionStream('deflate-raw')`, préfixe `z` ; sans cette API, JSON brut, préfixe `j`), encodé en base64url dans l'ancre de l'adresse (`#a=…`). Rien n'est envoyé à un serveur ; le lien contient le lieu et les textes, ce que l'interface rappelle. À l'ouverture, l'ancre est lue (64 Ko au plus, 512 Ko une fois décompressée : `SHARE_MAX_CHARS`, `SHARE_MAX_BYTES`), l'affiche reconstituée par `applyConfig` (validation `parseDoc`), l'ancre effacée, et « Annuler » retrouve l'affiche précédente. Un itinéraire de plus de 400 points n'est pas inclus, et c'est signalé ; l'illustration n'y figure jamais (seule sa référence, § 4.13).

---

## 6. Interface (mobile en priorité)

L'usage de chaque commande est décrit dans le [guide de l'utilisateur](../USER_GUIDE.md) ; cette section fixe les règles de mise en page et de comportement.

### 6.1. Réglages dépendants d'un autre choix (issue #58)

Règle unique, appliquée par les composants des étapes (`src/ui/step-story.tsx`, `step-place.tsx`, `step-look.tsx` : notes `DepNote` et sections masquées ; l'ancienne table `src/ui/dependent-settings.ts` est supprimée) : un réglage qui **n'a aucun sens** dans le contexte est **masqué** ; un réglage **activé mais empêché** par un autre choix reçoit une **note d'une ligne** sous lui, avec un **bouton** qui fait la bascule. La bascule passe par les mêmes chemins que l'interface : elle entre dans l'historique et s'annule. Inventaire (vérifié par rendu : chaque réglage comparé avec et sans, pour chaque gabarit) :

| Réglage | Condition | Comportement |
| :--- | :--- | :--- |
| Contour de la forme | gabarits Médaillon, Cœur, Arche ; composition Médaillon (Carte + illustration) | masqué ailleurs |
| Marge (passe-partout) | Carte ; composition Vignette (Carte + illustration) | masquée pour les autres compositions |
| Ciel du jour J | gabarit Ciel | masqué ailleurs |
| Lieux 1 et 2, noms des lieux | gabarit Deux lieux | masqués ailleurs ; note fixe « un repère par carte » |
| Rayon autour du repère | Halo du souvenir ou Quartier en relief | **masqué** sans l'un d'eux |
| Numéroter les lieux, Relier les lieux | au moins deux lieux, hors Deux lieux | **masqués** sinon |
| Parcs hachurés | calque Parcs | note + « Afficher les parcs » |
| Bâtiments en contour | calque Bâtiments | note + « Afficher les bâtiments » |
| Bâtiments pointillés | calque Bâtiments, sans Bâtiments en contour (qui l'emporte) | note + « Afficher les bâtiments » ou « Retirer le contour » |
| Lueur | thème sombre (luminance du papier < 0,3) ; reste visible, mais faiblement, sur fond clair | note + « Voir les thèmes sombres » (filtre des thèmes) |
| Sous-titre | gabarits autres que Souvenir et Polaroid | note + « Passer au gabarit Cadre » |
| Itinéraire GPX | gabarits autres que Deux lieux | note + « Passer au gabarit Souvenir » |
| Décalage de l'ombre (titre illustré) | une ombre | masqué sans ombre |
| Réglages de la carte en mode Illustration ou Carte + illustration | mode | sections masquées (`maponly`, `mixonly`…) |
| Taille du titre | gabarits autres que Lettres (lettres à la plus grande taille possible, § 4.11) | note + « Passer au gabarit Cadre » |
| Taille d'une ligne, coordonnées saisies | ligne affichée (case cochée) | note + « L'afficher » quand la taille diffère de 100 % (ou que des coordonnées sont saisies) sur une ligne décochée |
| Couleur, épaisseur et pointillés de l'itinéraire | « Afficher l'itinéraire » coché | **masqués** sinon |

Aucun réglage ne dépend du moteur : les effets de tracé, motifs, calques, ornements, halo et dorure sont rendus à l'identique par le moteur Vectoriel GPU et le moteur Fichier ; seule la mention « © OpenMapTiles » suit le moteur (note fixe). La marge, les ornements, la dorure, les plis et les effets agissent dans tous les gabarits (les parcours (l'ancien test `deps.py` est retiré)).

### 6.2. Disposition

* **Mobile portrait** : aperçu de l'affiche en haut, **panneau coulissant** en bas : type d'affiche, onglets, zone défilante des réglages, barre d'actions. Trois crans (`sheetHeights`, `setSheet`) :
  * **réduit** (`peek`) : onglets et pied seuls (le type d'affiche est dans l'étape 1 depuis le lot 2 de l'Horizon 2) ; sa hauteur est calculée sur ces éléments et sur les bandeaux affichés ;
  * **mi-hauteur** (`half`, 55 % de la hauteur, par défaut ; 120 px de réglages au moins) ;
  * **déplié** (`full`, 84 %) : l'affiche réduite à une vignette.

  On glisse la poignée (aimantation au cran le plus proche, avec une préférence pour le sens du geste), ou on la touche pour passer d'un cran à l'autre (flèches haut et bas au clavier). Toucher un onglet depuis le cran réduit ouvre la mi-hauteur ; toucher l'onglet actif bascule entre mi-hauteur et déplié. Le panneau se déplie pendant la saisie d'un texte, puis reprend sa place.
* **Deux colonnes** (`TWO_COL` : largeur ≥ 900 px, ou paysage et largeur ≥ 560 px) : panneau à gauche (`min(400px, 46vw)`), table lumineuse à droite. Pas de poignée ; Lecture et Modification comme sur mobile (souris : glisser, molette).
* **Lecture et Modification** (#82 ; mobile et ordinateur) : en **Lecture** (par défaut), rien ne bouge sur l'affiche : un calque transparent (`#shield`) la couvre entièrement ; les zones de texte et de vignette sont inertes au pointeur (le clavier reste possible). Une invitation visible (« ✎ Toucher pour modifier », « Cliquer pour modifier » à la souris) s'affiche aux deux premières utilisations (`cms:editUses`). Le bouton **Modifier** de la barre d'actions (`#btn-edit`), ou un toucher sur l'affiche, ouvre la **Modification** (`ui.framing`) : sur mobile, panneau réduit ; indication en haut de la scène (`#frame-bar`) ; sélecteur « Que déplacer ? » dans le pied ; Modifier devient **Terminer**, et Comparer et l'étape suivante laissent la place. « Placer le repère » (onglet Lieu) reste possible en Lecture : il réduit le panneau et le rétablit une fois le repère posé (`stageMode`). « Modifier » est inactif quand rien ne peut bouger (Illustration sans image importée) ; une Modification où plus rien ne peut bouger (image retirée) revient en Lecture. « Modifier le lieu 2 » (Deux lieux) reste au-dessus du verrou : choisir le lieu édité ne déplace rien.
* **« Que déplacer ? »** (`editIntent`, `src/ui/edit-intent.ts` ; `#intent-bar`) : en Modification, **un seul choix est actif à la fois**, parmi **Carte · Repère · Illustration · Textes** (boutons radio ARIA, flèches au clavier, cibles de 44 px). Ce qui est choisi reçoit les gestes ; le reste est inerte (CSS `#app[data-intent]` ; gestes de l'image dans `src/ui/illustration.ts`). Les choix suivent le type d'affiche :

  | Type | Choix proposés |
  |---|---|
  | Carte | Carte · Repère · Textes (seulement s'il y a un bloc de texte déplaçable : position choisie ou glissée, § 4.4) |
  | Illustration | Illustration · Textes |
  | Carte + illus. | Carte · Repère · Illustration (image importée) · Textes |

  Choix de départ (`initial`) : placement en cours → Repère ; onglet **Repère** → Repère ; onglet **Illustration** → Illustration ; sinon la **zone touchée** (`enterAt` : l'illustration hors de la carte → Illustration, sinon Carte) ; sinon le calque cadré. **« Textes » n'est jamais choisi d'office** ; c'est un interrupteur : le toucher quand il est actif revient au choix d'avant. « Repère » lance le placement : un toucher sur la carte pose le repère, puis le choix revient à « Carte » ; « Terminer » arrête aussi le placement. Illustration et Carte choisissent le calque cadré de `src/ui/illustration.ts` (`setLayer`). Un choix devenu impossible (bloc de texte remis dans le gabarit) est remplacé (évènement `hits:placed`). Choix Illustration : contour en pointillés de sa zone (`#illustration-frame`, celle de la composition), gestes de l'image (§ 4.13). Le choix (`ui.intent`) n'est ni enregistré ni dans l'historique. `editIntent.open(choix)` ouvre la Modification sur un choix (console, tests).
* **Boutons flottants** (zoom, centrer ; Cadrer, Repère et Calque sont remplacés par Modifier et « Que déplacer ? ») : à droite ou en bas de l'aperçu, selon ce qui laisse l'affiche la plus grande ; masqués quand l'aperçu n'est qu'une vignette. En mode Illustration, sans image importée, aucun ne reste (« Aperçu » est dans la barre d'actions) ; l'image importée, zoom et « Centrer » agissent sur elle (#77). En Carte + illustration, le calque cadré se choisit par « Que déplacer ? ».
* **Voir l'affiche seule** (`cleanView`, issue #56) : referme la Modification ou le placement en cours, masque tout ce qui recouvre l'aperçu (boutons flottants, `#shield`, « Modifier le lieu 2 », badge de comparaison, légende des sources, zone de prise de la vignette) et le panneau des réglages, sur mobile (`--sheetH` à 0) comme sur ordinateur (une seule colonne) ; l'affiche occupe tout l'écran là où le navigateur le permet (API Fullscreen, `navigationUI: 'hide'` ; pas sur iPhone, où la fenêtre suffit), et quitter le plein écran par le navigateur quitte aussi ce mode. Le voyant d'état est masqué. Une couche transparente (`#clean-exit`) reçoit le toucher de sortie : il ne déplace pas la carte et ne pose aucun repère. Sortie aussi par Échap ou par le bouton retour du système (entrée d'historique `pushState`, sans changer l'adresse). Le panneau revient à son cran et le focus au bouton. Aucun état de l'affiche n'est modifié.
* **Barre d'actions** (pied du panneau, `.actbar`) : **Aperçu** (`#btn-clean`, affiche seule), **Modifier / Terminer** (`#btn-edit`, ci-dessus), **Annuler**, **Rétablir**, **Comparer** (maintenir ; présent après un changement comparable, § 4.2 ; description complète au survol et pour les lecteurs d'écran) et un bouton principal (`actionBar`) : **Suivant : <onglet>** mène à l'onglet visible suivant (même parcours que les boutons « Étape suivante »), et sur le dernier onglet **Exporter** lance l'export (désactivé avec le bouton d'export). Elle reste visible depuis tous les onglets, y compris au cran réduit (l'export ou l'onglet suivant ouvre alors la mi-hauteur). Libellés « Aperçu », « Comparer » et « Suivant : » quand la barre est assez large (requête de conteneur) ; icônes seules sinon, toutes à 44 px. **A− / A+** est dans la section Avancé de l'onglet Lieu, « Tout réinitialiser » dans la relecture de l'onglet Export (§ 4.5).
* **Superpositions** : la demande d'accord est un `<dialog>` modal en bas d'écran, avec un texte court et un repli « En savoir plus ». Le bandeau d'action (`#banner` : « Carte indisponible → Diagnostiquer », « Aucun fichier importé → Importer ») et celui des mises à jour (`#upd-banner`, § 7.5) s'affichent en tête du panneau, hors de l'affiche. Les bulles d'information (`#toast`) apparaissent au-dessus du panneau.
* **États visibles** (voyant `#st-pill` en haut à gauche de la scène, `setStatus`) : moteur actif, chargement, attente d'accord et mode hors ligne (pastille orange), erreurs réseau en clair. « Prêt » se réduit à la pastille (texte au survol et pour les lecteurs d'écran) ; un message sans gravité (fichier importé) s'efface au bout de 4 s ; chargement, attente et erreur restent écrits tant qu'ils durent.

### 6.3. Type d'affiche et onglets (remplacés par les quatre étapes depuis le lot 2 de l'Horizon 2 : voir § 6.6)

* **Type d'affiche d'abord** (#62) : le choix **Carte / Illustration / Carte + illus.** est une barre unique (`#mode-seg`), épinglée au-dessus des onglets sur tous les écrans, y compris au cran réduit. Les onglets en découlent (`applyMode`, `src/ui/illustration.ts`) :

  | Type | Onglets |
  |---|---|
  | Carte | Lieu · Repère · Textes · Style · Export |
  | Illustration | Lieu · Illustration · Textes · Style · Export (pas de Repère : il n'y a pas de carte ; #77) |
  | Carte + illus. | Lieu · Repère · Illustration · Textes · Style · Export |

  Changer de type ne perd rien (état, textes, illustration). L'onglet actif est conservé s'il existe dans le nouveau type, sinon on passe à Illustration (modes illustrés) ou à Lieu (retour en Carte). Sur téléphone, jusqu'à six onglets se partagent la largeur ; l'onglet « Illustration » s'affiche « Illus. » (nom accessible complet) : rien n'est tronqué ni ne défile à 360 px.
* **Parcours guidé** : les onglets suivent l'ordre de création ; chaque onglet se termine par un bouton « Étape suivante » (`data-next`), et l'onglet Export par le bouton d'export.
* **Onglet Lieu** : recherche, « Ma position actuelle », villes, lieu de rencontre et cadrage. Le moteur cartographique, l'import de fichier, le diagnostic, l'accord aux services tiers et la version (§ 7.5) sont dans la section repliable **« Avancé »** (`#adv`) : état mémorisé (`cms:advOpen`), ouverture d'office quand elle devient utile (moteur Fichier, « Travailler hors ligne », diagnostic lancé depuis le bandeau).
* **Onglet Style : Essentiel et « Plus de réglages »** (#62) :
  * **Essentiel**, visible d'office dans les trois types (#73) : ambiances, thème, papier, plis et dorure. Les **polices** sont dans l'onglet Textes (section Typographie, #72), avec le style, les couleurs et la position des textes.
  * **« Plus de réglages »** (`#styleMore`, Carte et Carte + illus.) : gabarit (cartes, marge, contour, ciel du jour J), palette d'une photo, touche d'or, tracé, effets de tracé, halo et quartier, ornements, calques, couleurs détaillées (section repliable « Personnaliser les couleurs »), mention des sources. État mémorisé (`cms:styleMoreOpen`).
  * **Ouverte d'office, sans mémoriser**, dès qu'un réglage qu'elle contient diffère du défaut (`moreActive` : effet de tracé, ornement, calque masqué, épaisseur du tracé ou des cours d'eau, mention des sources) : aucun effet appliqué n'est caché. Contrôle à chaque saisie dans la section et à chaque resynchronisation de l'état (`state:synced` : annuler, restauration, ambiance). Elle ne se referme jamais seule. Les couleurs ne comptent pas (tout thème les modifie), ni le gabarit (l'ambiance le choisit déjà).
  * Hauteur de l'Essentiel à 360 px : environ 2,1 écrans de téléphone, mesurée à la main (l'ancien test `flow.py` est retiré) (objectif de #62 : 2).
* **Onglet Export** (#51 ; devenu l'étape L'objet, § 6.6 : tous les formats, l'aperçu au mur y est visible ; la zone de sécurité, le fichier de configuration, la sauvegarde complète et le partage par lien sont sous « Plus de réglages » ; dernier onglet, dans les trois modes) : quatre sections, sans fenêtre modale.
  * **Relecture : ce qui a changé** : réglages modifiés par partie, « Voir », « Réinitialiser », « Tout réinitialiser » (§ 4.5).
  * **Rendu** : orientation, format d'impression, type de fichier (PNG ou PDF), résolution annoncée (et abaissement éventuel), zone de sécurité, aperçu au mur.
  * **Sauvegarde** : Mes affiches (§ 4.12), fichiers, illustrations incluses ou non, partage par lien (§ 5.6). À l'ouverture de l'onglet (événement `tab:export`), le nom proposé est rempli et la liste mise à jour.
  * **Export** : conseil d'impression « Taille réelle », bouton d'export (dimensions, format, DPI, PDF) ; après l'export, un encart (`#result`) montre l'aperçu, les informations du fichier (nom, taille d'impression, pixels, DPI, poids) et les avertissements (tuiles manquantes, police de secours), avec « Télécharger », le partage natif et « Masquer l'aperçu ». L'onglet Export s'ouvre et le focus va sur « Télécharger ».

### 6.4. Commandes

* **Recherche d'adresse** : uniquement à la validation (`debounceSubmit` : validation répétée ignorée pendant 300 ms), une seule à la fois (bouton inactif pendant la requête). Pas d'autocomplétion, que la politique d'usage de Nominatim interdit. Chaque résultat affiche le nom en tête et l'adresse en dessous, avec deux actions : « Carte + repère » et « Repère seul ». « Carte + repère » reporte aussi la ville (`addressdetails` : city, town, village…, à défaut le nom du lieu) dans le titre et « région • pays » dans le sous-titre, sauf texte personnalisé (seuls un texte vide, celui d'une ville proposée ou celui posé par la recherche précédente sont remplacés).
* **Ma position actuelle** : `navigator.geolocation` (haute précision, 15 s au plus ; permission demandée par le navigateur, page sécurisée requise). Elle place le repère et y centre la carte, à un zoom d'au moins 15.
* **Villes préréglées** : un toucher pose le repère, remplit le titre et le sous-titre, recadre la carte et retire les données importées du moteur Fichier (`osmData = null`).
* **Date** : un bouton calendrier, couvert par un champ `date` natif transparent pour fonctionner aussi sur iOS, remplit le champ au format de l'affiche (`frDate` : « Le 1er juillet 2023 ») et réaffiche la ligne si elle était masquée. Le texte reste modifiable, et le calendrier s'ouvre sur la date déjà saisie quand elle est reconnue (`isoFromFr`).
* **Polices** : cartes à défilement horizontal, chacune montrant le titre (police du titre) ou les noms (police du texte) saisis.
* **Clavier** : la carte du moteur Fichier est atteignable par Tab (rôle « application », consignes dans son nom) : flèches = déplacement de 10 % du cadre (Maj : 50 %), + / − = zoom de 0,5, Entrée = repère au centre en mode placement. Résultats de recherche en liste : focus sur le premier bouton, chaque bouton décrit par son lieu (`aria-describedby`), seule la phrase « N résultats pour « … » » est annoncée (zone d'état séparée), Échap ferme la liste et rend le focus au champ. Ctrl/Cmd + S enregistre dans Mes affiches (§ 4.12).
* **Annuler / Rétablir** (`hist`, `src/ui/panel.ts`) : jusqu'à 50 étapes (`HIST_MAX`), une par enregistrement de l'état (300 ms de calme), avec les boutons ou Ctrl/Cmd + Z et Ctrl/Cmd + Maj + Z (ou Ctrl + Y) hors des champs de texte, qui gardent leur annulation native. Les actions ponctuelles (ambiance, modèle, restauration, lien, réinitialisation) figent l'étape en cours avant d'agir (`commitHistory`) : elles s'annulent en une fois. Le moteur cartographique n'entre pas dans l'historique, et les petits recentrages de la carte qui suivent un retour arrière, une réinitialisation ou un changement de moteur sont ignorés. L'historique n'est pas conservé après un rechargement.

### 6.5. Accessibilité et lisibilité

* **Accessibilité** : fenêtres en `<dialog>` modal (`openDialog` / `closeDialog` : focus placé et retenu, Échap via `dlgCancel`, focus rendu) ; onglets selon le motif ARIA (`tablist`, `tab`, `tabpanel`, `aria-selected`, flèches, Début, Fin) ; segments et vignettes en `aria-pressed`, polices en `radio` ; focus clavier visible ; cibles tactiles d'au moins 44 px, barre d'actions comprise (poignée : 28 px de haut sur toute la largeur) ; texte de remplacement de l'aperçu qui suit les réglages ; transitions courtes, coupées si `prefers-reduced-motion`.
* **Contrastes de l'interface** (WCAG 2.2, critères 1.4.3 et 1.4.11, mesurés sur le rendu réel (l'ancien test `contrast.py` est retiré : `docs/portage-tests-python.md`), mobile et ordinateur, à l'agrandissement A+ compris) : textes 4,5:1 au moins (`--txt` 13:1, texte secondaire `--mut` 5,4:1 sur les panneaux, avertissement de réduction 9,7:1, texte d'erreur `--danger` 4,8:1) ; composants 3:1 (bordure des champs `--field` 3,3:1, pastilles d'état 5,3 à 10,8:1, icônes des boutons). Les boutons inactifs, exemptés par les WCAG, sont tenus à 3:1 (opacité `--off` .65) : lisibles, et nettement plus pâles que les boutons actifs. Une ligne masquée sur l'affiche garde un champ modifiable : sa bordure reste à 3:1, et seul son texte passe en couleur secondaire.
* **Taille du texte de l'interface** : les tailles sont en `rem`. L'interface suit le réglage du système (taille de police d'Android ; Dynamic Type d'iOS via `font: -apple-system-body`). A− / A+ propose 87,5 à 137,5 % (`UI_SCALES`), mémorisé dans l'appareil (`cms:uiScale`), hors de l'état de l'affiche ; « Réinitialiser » ne le modifie pas. Sous 900 px de large, les champs de saisie font au moins 16 px pour éviter le zoom automatique d'iOS.

### 6.6. Interface en quatre étapes (Horizon 2, lot 2, #126)

**Parcours.** Les six onglets techniques (Lieu, Repère, Textes, Style, Illustration, Export) sont remplacés par quatre étapes narratives : **1. L'histoire** (`story`), **2. Le lieu** (`place`), **3. L'allure** (`look`), **4. L'objet** (`object`). Chaque étape montre l'essentiel et range le reste dans « **Plus de réglages** » (`details[data-more="<étape>"]`, `src/ui/more-sections.ts`) : replié par défaut, état mémorisé par appareil (`cms:more:<étape>`, `src/ui/more-memory.ts`), ouvert d'office sans mémorisation quand un réglage qu'il contient s'écarte des valeurs par défaut (aucun effet appliqué n'est caché). Le type d'affiche se choisit en tête de l'étape 1 (`src/ui/kind-picker.tsx`, `#mode-seg`, décision #130, option C) ; l'étape 3 en affiche le rappel avec « Changer » (`#btn-kind-change`), qui ramène à l'étape 1. Ce qui est technique (moteur, import de fichier, diagnostic, accord, taille du texte, mesures, version, crédits) est dans la fenêtre « À propos et dépannage » (`#about`, ouverte par le lien au bas du panneau). La liste de chaque commande et sa place est dans `docs/inventaire-interface.md` (critère de fusion : 100 % cochées).

**Sections selon le type.** Les sections dépendantes du type d'affiche sont masquées par les classes `maponly`, `layoutonly`, `illusonly`, `mixonly`, `pureillus` (§ 6.1) : repère, lieux multiples et itinéraire sans la carte (Illustration), section Illustration seulement dans les types illustrés. Les quatre étapes restent toujours affichées.

**Preact et signals.** `preact` et `@preact/signals` (MIT) ; esbuild en `jsx: 'automatic'` avec `jsxImportSource: 'preact'` (`scripts/build.mjs`), `tsconfig` en `react-jsx`. Preact ne gère que l'interface autour de l'affiche : le rendu (canevas, `src/render`, `src/view/preview.ts`) ne change pas, et les 57 affiches de référence sont identiques. État d'interface en signals dans `src/ui/state.ts` (`step`, `stepNotes`) ; le document garde son signal `revision` (`src/core/doc/store.ts`). Composants dans `src/ui/` : `step-bar.tsx` (barre des étapes en onglets ARIA, bouton « Étape suivante »), `inspector.tsx`, et `src/ui/components/` (`Section`, `MoreSettings`, `Slider`, `ChoiceGrid`, `ColorField`, `Toggle`, `Segmented`, testés dans `tests/browser/components.test.ts`). La garde contre le réglage accidentel au défilement (#92) est dans `src/ui/slider-guard.ts` et s'applique à tout champ « range » du panneau. **Migration en cours** : toutes les étapes sont des composants ; plus aucun contenu n'est « hébergé » : `index.html` ne garde que la coquille (aperçu, panneau, barre d'actions, `<dialog>` vides et points de montage `#…-root`). « À propos et dépannage » est `about.tsx`, la proposition d'ambiance `welcome.tsx`, les couleurs d'après une image `image-colors.tsx`, les fenêtres d'accord et d'aperçu au mur `dialog-contents.tsx` (signals `welcomeShown`, `imagePalette`, `mockView`). **Étape 1** : `step-story.tsx` (lit les signals par partie `parts` et l'ajustement des lignes `fitState`, `src/core/fit.ts`). **Étape 2** : `step-place.tsx`, `place-search.tsx` (recherche, position, pose du repère ; état dans le signal `searchView` de `panel-search.ts`), `route-panel.tsx` (liste des lieux, import du GPX, préparation avec une IA ; avertissement `routeWarning`), signal `envWarning`. **Étape 3** : `step-look.tsx`, `look-pickers.tsx` (sélecteurs visuels ; vignettes redessinées quand l'étape est affichée, 120 ms après le dernier changement ou quand `thumbEpoch`, `src/core/thumbs.ts`, change), `step-illustration.tsx` (version `illusRev`, `src/core/illustration-signals.ts`, hors du noyau de rendu : le Worker n'embarque pas les signals), `step-text-layout.tsx` (mise en page, ombre, contour, plaques). **Étape 4** : `step-object.tsx` (format, orientation, fichier) et `object-panels.tsx` (relecture, export et résultat `exportResult`, Mes affiches `savesState`, fichiers, lien `shareUrl`). Les champs liés restants passent par `src/ui/field.ts`. **Sections repliables** (composant `Fold`, `src/ui/components/section.tsx`) : comme « Thème », elles sont **repliées par défaut**, rappellent le choix courant sur la ligne (`#<id>-cur`) et mémorisent l'état déplié par appareil (`cms:fold:<id>`) : Gabarit et Typographie (étape 3), Style du repère (étape 2), Rendu, Relecture et Mes affiches (étape 4). L'inspecteur et « Voir » de la relecture les rouvrent par `openMoreAround`. Dans les parcours, `tab(page, nom)` ouvre ces sections (`{folded: true}` pour tester le repli). **État d'interface réactif** : `ui` (`UiState`) et `IS` (état de l'illustration) restent des objets simples dans le noyau (le Worker d'export n'embarque pas les signals) ; au démarrage de la page, `makeReactive` (`src/core/reactive.ts`) transforme chacun de leurs champs en accesseur adossé à un signal. Lire `ui.champ` ou `IS.champ` dans un composant l'abonne ; écrire une valeur différente le prévient. Les objets et tableaux sont remplacés, jamais modifiés sur place. Le compteur `illusRev`, les signals `engineSignal` et `placing` et `syncImage` n'existent plus. **Identifiants** : tous en kebab-case anglais, avec un préfixe de rôle (`btn-…` bouton, `slider-…` curseur, `out-…` valeur affichée, `h-…` titre de section, `sw-…` pastille de couleur) ; les suffixes `-seg` (choix segmenté), `-label`, `-note`, `-hint`, `-root` (point de montage d'un composant) sont constants. Deux exceptions volontaires : `coordsManual` et `routeColor`, qui portent le nom du champ du document qu'ils règlent. **À propos et dépannage** : `src/ui/about.tsx` (moteur, diagnostic `diagLines`, accord `consentOn`, taille du texte `uiScaleView`, version `versionInfo`, mesures `perfRows`). **Types** : les sacs d'options du texte (`TextOpts`, `RunOpts`, `MarkerOpts`, `TextBlocks`, `LayoutEnv`…) sont nommés dans `src/core/text-types.ts` ; `PosBag` et `TextStyle` dans `src/core/doc/schema.ts`. **Accessibilité** : `tests/e2e/11-accessibilite.spec.ts` vérifie sur les quatre étapes le nom accessible de chaque commande visible, le texte de remplacement des images, l'unicité des identifiants, le contraste du texte (4,5 : 1, 3 : 1 pour le grand texte) et la barre d'étapes au clavier (un seul arrêt de tabulation, flèches) ; ce n'est pas un audit complet (lecteur d'écran, zoom, mouvement réduit restent à vérifier à la main). **Commandes de `src/core/port.ts`** retirées : `syncOutputs`, `syncZoomUI`, `updateMarkerTxt`, `updateEngineUI`, `refreshCards`, `refreshColors`, `syncFonts`, `syncInputs` (remplacée par l'événement `state:synced`) ; **reste** `applySheet` (hauteur du panneau : un calcul, pas un état à déduire). L'import, la mémoire des images et les gestes sur l'aperçu restent impératifs (`src/ui/illustration.ts`).

**Journal d'emprises** (`src/render/layout-journal.ts`, signal `journalEntries` dans `src/core/journal.ts`). Pendant le dessin de l'aperçu (passe `over`), `ui.journal` est un tableau où chaque élément inscrit `{key, kind, bbox, section}` : boîte en pixels du canevas, genre, section qui le règle (« étape.section », par exemple `story.title`). Genres : `title`, `subtitle`, `dedication`, `names`, `date`, `coords`, `marker`, `map`, `illustration`, `plate`, `ornament`, `sky`, plus `attribution`, `legend` et `text` que lit la zone de sécurité. Les textes et les repères s'inscrivent là où ils se dessinent (ancien `ink`) ; la carte, l'illustration, le ciel, la plaque du gabarit et les ornements viennent de la mise en page (`journalLayout`) ; la plaque d'un bloc de texte s'inscrit dans `drawBlock`. Rien n'est dessiné ni déplacé : les références sont identiques. La zone de sécurité (§ 5.4) lit ce journal. Les ornements sont inscrits avec le cadre de la carte (leur emprise exacte n'est pas relevée).

**Inspecteur contextuel** (`src/ui/inspector.tsx`). En mode Modifier, un toucher court (moins de 8 px de mouvement, moins de 300 ms, un seul doigt) sur l'aperçu choisit dans le journal l'élément le plus haut sous le doigt (`pickEntry` : textes, puis repère, plaque, ornement, ciel, carte et illustration ; à rang égal, la plus petite boîte), quitte la Modification, ouvre l'étape et déplie la section qui règlent l'élément (`TARGETS`), donne le focus au champ concerné et dessine un contour bref. Les gestes de cadrage, le déplacement des textes (« Que déplacer ? », #82) et la pose du repère gardent la priorité : le toucher n'inspecte ni pendant la pose, ni pendant un glissement ou un pincement. Le toucher qui inspecte ne « clique » pas ensuite sur le verrou de Lecture (500 ms). Couche d'accessibilité : un bouton par élément du journal, posé sur l'aperçu sans capter le toucher (`pointer-events: none`), nommé « Titre : Blois, toucher pour modifier » ; le clavier et les lecteurs d'écran l'activent comme le toucher.

**Budgets de poids** (`tests/node/site.test.ts`) : l'issue (#126) prévoyait + 15 Ko sur le script pour Preact et signals (20,8 Ko brut, 8,2 compressés). Le balisage de l'interface est passé de `index.html` (65,8 → 15,4 Ko bruts) au script (334,8 → 401,7 Ko), si bien que le script seul n'est plus la bonne mesure. **Décision du propriétaire (29/11/2026)** : plafonner le démarrage compressé (page + script + feuille) à 165 Ko (mesuré 158,8 ; 147,4 avant le lot 2) et le total brut page + script + feuille à 460 Ko (mesuré 453,2 ; 435,6 avant), sans plafond sur le script seul ; `index.html` ne garde qu'un plafond de coquille (20 Ko bruts, 6 compressés). Pistes de réduction, si le budget se resserre : charger la section Illustration à la demande, ce qui suppose un build en modules ES découpés et un cache hors ligne adapté.

**Budgets de poids : décision Q2 du propriétaire (30/11/2026, #139).** Les budgets de la porte 3 sont **gardés** : **185 Ko compressés au démarrage** (page, script de démarrage avec ses morceaux statiques, feuille de style) et **520 Ko bruts au total** (mêmes fichiers) ; on ne les relève plus : ce qui ne sert pas au premier affichage se charge à la demande (règle de l'Horizon 3 : Illustration, code QR, « Décrire en mots »). Application de la règle à la section **Illustration** de L'allure (`src/ui/step-illustration.tsx` : composition, prompt, image ; `src/features/illustration-prompt.ts` : pistes et rédaction du prompt) : `ensureIllustrationSection()` charge ce morceau au premier passage à un type d'affiche illustré (`applyMode` : ouverture d'une telle affiche, choix du type, Annuler, lien partagé) ; une affiche cartographique ne le télécharge jamais. Mesuré au build : démarrage **172,0 Ko compressés** (178,5 avant) et **484,9 Ko bruts** (510,5 avant), soit **25,6 Ko bruts** et 6,5 Ko compressés de moins au démarrage ; morceau à la demande : 32 Ko bruts (12 compressés). Le gain est inférieur aux 50 à 60 Ko estimés : les gestes, les modes et l'import d'image (`src/ui/illustration.ts`, `illustration-hits.ts`, `illustration-text.ts`) sont appelés par l'inspecteur, la barre d'actions, le sélecteur de type et l'aperçu, et le rendu (`src/render/illustration-*.ts`) sert l'export : ils restent au démarrage. `tests/node/site.test.ts` mesure le démarrage par la fermeture des imports statiques du script d'entrée, et vérifie que le texte de la section n'y figure pas et figure dans un morceau séparé ; le parcours 10 vérifie que ce morceau est précaché hors ligne.

---

## 7. Contextes d'exécution et diagnostic

### 7.1. Contextes qui bloquent le réseau

Les services distants (tuiles OpenFreeMap, Nominatim, Wikipédia en option) sont appelés depuis la page ; MapLibre vient de `lib/`. Plusieurs contextes d'ouverture **bloquent tout accès réseau** :
* l'aperçu de fichier intégré à certaines applications (messageries, assistants, gestionnaires de fichiers), qui charge la page dans une iframe sandboxée avec une politique CSP restrictive et bloque souvent les téléchargements ;
* certaines visionneuses HTML des gestionnaires de fichiers Android (`content://`) ;
* un réseau d'entreprise ou un bloqueur qui filtre certains domaines ;
* un appareil hors ligne.

### 7.2. Contre-mesures

1. **Détection du contexte** au démarrage (iframe, protocole, `navigator.onLine`), avec un avertissement explicite dans l'onglet Lieu.
2. **MapLibre embarqué** dans `lib/` (aucun CDN).
3. **Surveillance des tuiles** : un échec réseau, ou l'absence de tuile au bout de 15 s, affiche « Carte indisponible → Diagnostiquer ».
4. **Diagnostic réseau en un clic** : teste la librairie, OpenFreeMap et Nominatim, puis recommande un moteur.
5. **Moteur Fichier**, qui fonctionne sans aucun accès réseau.
6. **Enregistrement de secours** de l'export par appui long sur l'image.

### 7.3. Obtenir un fichier pour le moteur Fichier

| Source | Format | Limite / point d'attention |
| :--- | :--- | :--- |
| openstreetmap.org/export (lien de l'application) | `.osm` (XML) | Refus « too many nodes » au-delà d'environ 50 000 nœuds : zone d'environ 1,5 km de côté au maximum en centre-ville. |
| Autre outil d'extraction OSM | `.osm`, JSON OSM ou GeoJSON | Le JSON doit contenir un tableau `elements` (nœuds, chemins et relations, géométrie fournie ou par références de nœuds). |

### 7.4. Modes de déploiement

| Mode | Moteurs disponibles | Remarque |
| :--- | :--- | :--- |
| **GitHub Pages** (E12, § 7.6) | 1, 2 | **Recommandé**, surtout sur mobile : URL HTTPS stable, application installable, téléchargements fiables. |
| Serveur local (`npm run dev` : build puis `node scripts/serve.mjs dist 8000`) | 1, 2 | Pour développer. |
| Aperçu intégré d'une application ou visionneuse | 2 uniquement | Réseau et téléchargements bloqués. |
| Entièrement hors ligne | 2 uniquement | Après une première visite en http(s) (application en cache, § 7.5). Le moteur 1 exige le réseau : l'adresse des tuiles est fixe (`OFM_URL`) ; des tuiles autohébergées (extraction PMTiles, par exemple) demanderaient une évolution. |

### 7.5. Application installée et mises à jour (issue #65)

L'application installée (Chrome, Android, iOS) est le site dans une fenêtre dédiée : tout repose sur `sw.js` (cache) et `manifest.webmanifest` (icône, nom). Le navigateur voit une nouvelle version quand `sw.js` change d'au moins un octet ; d'où la constante `VERSION`, **générée au build** (§ 7.8) : `cms-AAAA-MM-JJ-<empreinte du contenu>`, donc nouvelle à chaque changement publié. Dans les sources, elle vaut `cms-dev`.

* **Stratégies de cache** : application (HTML, CSS, JS, manifeste, icônes) en **réseau d'abord**, avec une requête `cache: 'no-cache'` : le navigateur revalide auprès du serveur (304 peu coûteux) et ne sert jamais une copie périmée de son cache HTTP (GitHub Pages répond `Cache-Control: max-age=600`, sans possibilité de changer les en-têtes). `lib/` (versions figées) en cache d'abord. Le worker est enregistré avec `updateViaCache: 'none'`.
* **Détection** : `reg.update()` au démarrage, puis au retour au premier plan (`visibilitychange`), au plus une fois par heure : une PWA peut rester des jours en arrière-plan sur mobile.
* **Pas d'activation sans accord** : le nouveau worker reste en attente (`waiting`, pas de `skipWaiting()` à l'installation). Si la page est déjà contrôlée (donc pas à la première installation), un bandeau `#upd-banner` affiche « Nouvelle version disponible » / **Mettre à jour** (✕ pour plus tard). Le bouton envoie `{type:'SKIP_WAITING'}` au worker ; `controllerchange` recharge alors la page **une seule fois**. Pas de rechargement automatique : un export ou un import d'illustration peut être en cours. L'état de l'affiche, enregistré en local, est retrouvé après le rechargement. Si un autre onglet a déjà activé la nouvelle version, le bandeau propose simplement de recharger.
* **Version visible** : onglet Lieu, section Avancé, sous le diagnostic (`#app-version`). La page porte sa propre version (`build.version`, `src/core/cms.ts`), copie exacte de `VERSION` : elle est donc connue partout (`file://`, première visite, hors ligne, tests), au format SemVer (« Version : 2.0.0-alpha.1 (3522713) » pour `2.0.0-alpha.1+3522713` ; les anciens identifiants datés `cms-2026-11-28-3522713` restent lisibles : « 28/11/2026 (3522713) »). La version du worker actif est demandée en plus (`{type:'GET_VERSION'}` sur un `MessageChannel`) ; si elle diffère (mise à jour activée dans un autre onglet, copie hors ligne en retard), elle est ajoutée : « · copie hors ligne : 23/11/2026 (c) ». Identifiants bruts dans `data-version` et `data-sw`. Le diagnostic (« Diagnostiquer la connexion ») commence par une ligne **Version** : page, copie hors ligne à jour ou en retard (« Mettre à jour » ou recharger).
* **Identité** : le manifeste fixe `"id": "./"` (identique à l'identité dérivée de `start_url`) : changer un jour `start_url` ne créera pas une seconde application.
* **Garde-fous** : `tests/node/site.test.ts` vérifie que tout fichier `.js` et `.css` de `js/`, `css/` et `lib/` (hors `lib/sky/`, chargé à la demande) figure dans `APP` et que tout élément de `APP` existe ; les polices woff2 sont mises en cache à leur premier usage. `VERSION`, la version de la page (`build`) et la liste `APP` sont produites ensemble par le build : plus de mise à jour à la main ni de contrôle en CI (l'ancien `tests/node/site.test.ts` est retiré) ; `tests/node/site.test.ts` vérifie toujours leur égalité et la liste.
* **Plusieurs copies sur la même origine** (#97) : la racine et les préversions `/pr-N/` partagent le stockage des caches du navigateur. Chaque worker nomme son cache `VERSION@dossier` (ex. `2.0.0-alpha.1+3522713@/city-map-studio/pr-121/`) et, à l'activation, ne purge que les anciens caches de son propre dossier : une préversion ne vide jamais le cache hors ligne de la version classique (vérifié par `tests/node/site.test.ts`). La version classique figée (`v1-classique`) garde l'ancien nommage, sans `@`.
* **Hors de notre contrôle** : la mise à jour de l'icône et du nom de l'application installée par Chrome est asynchrone (WebAPK sur Android) ; elle se vérifie sur l'URL publiée, pas par test automatique.

### 7.6. Publication (#97, #117)

Depuis la bascule du 28/11/2026 (#104), la nouvelle version est la seule qui évolue ; la version classique est figée. Le job `publish` de `.github/workflows/tests.yml` lance `.github/scripts/pages.sh` après des tests réussis, et écrit la branche `gh-pages`, source de GitHub Pages :

| Adresse | Contenu | Mise à jour |
| :--- | :--- | :--- |
| `/city-map-studio/` | Branche `main`, construite | À chaque push sur `main` |
| `/city-map-studio/classique/` | Branche `classique` (étiquette `v1-classique`), figée : ni évolution, ni correctif, ni tests ; aucune compatibilité avec la nouvelle version | Recopiée telle quelle à chaque publication |
| `/city-map-studio/pr-N/` | Pull request N (commit de fusion testé) | À chaque push sur la pull request ; lien posté dans la pull request ; retirée à sa fermeture |

* Seuls les fichiers servis sont copiés ; les autres préversions publiées sont conservées.
* Une seule écriture de `gh-pages` à la fois (`concurrency: gh-pages`) ; aucune publication pour une pull request venue d'un fork.
* Chaque copie a son propre service worker, limité à son dossier, et son propre cache (§ 7.5). La version classique publiée sous `/classique/` nomme son cache `VERSION@dossier` et n'efface que les siens (adaptation faite à la publication par `pages.sh`, sa branche restant figée). Ses données (`cityMapStudio.*`) ne sont jamais lues ni modifiées par la nouvelle version (tests/node/prefs.test.ts et le parcours 9).
* **Version** : SemVer, source unique `version` de `package.json` ; à la publication de `main`, la CI pose l'étiquette `vX.Y.Z` si elle n'existe pas (§ 7.8).
* Essai local : `REMOTE=<dépôt> PUSH=0 bash .github/scripts/pages.sh` (variables `PR`, `PR_DIR`, `PR_CLOSE` décrites en tête du script).

### 7.7. Mesures de performance (#101)

L'application relève ses propres temps (`perf`, `src/core/cms.ts`), en mémoire seulement : rien n'est enregistré ni envoyé. Lieu › Avancé › « Mesures de performance » affiche la dernière mesure de chaque type, son budget et ✓ / ✗ ; « Copier les mesures » copie la version, l'appareil (navigateur, écran, densité) et les mesures, à coller dans une issue.

| Mesure | Début → fin | Budget |
| :--- | :--- | :--- |
| Ouverture jusqu'à l'aperçu | Début du chargement de la page → premier `idle` de la carte GPU (ou premier aperçu, sans carte GPU) | 3 s |
| Réglage visible | `changed()` → aperçu redessiné (`drawOver`), ou carte GPU au repos pour un réglage qui la restyle | 0,4 s (porté de 0,2 à 0,4 s le 28/11/2026) |
| Export A4, Export 10 × 15 (et A3, 50 × 70 sans budget) | Clic sur Exporter, après l'accord → fichier PNG ou PDF prêt | 6 s, 3 s |
| Geste sur la carte | Doigt ou souris enfoncé sur la carte → relâché : 95e centile de l'intervalle entre deux images (10 images au moins) | 20 ms (60 images/s, gigue tolérée) |

Une mesure en attente qui n'aboutit pas en 10 s est abandonnée. Un seul appareil de référence (décision du 28/11/2026) : l'**Appareil S2x**, téléphone à écran 412 × 892 à densité 3,5, Chrome 159 sous Android.

**Relevés de référence du 28/11/2026** (Appareil S2x ; deux relevés par adresse quand ils existent) :

| Mesure | `/nouvelle/` (sources, lot 3) | Site construit (lot 4a, préversion #108) | Sans nom global (lot 4b-1, `94dda97`) | TypeScript (lot 5, `d158d94`) | Rendu pur et Worker (lot 2, relevé 1, `c0ff7cf`, 29/11) | Porte 2 (relevé 2, `25209cf`, 29/11) | Budget |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Ouverture | 1,8 s · 467 ms | 614 ms · 813 ms | 460 ms | 447 ms | 1,1 s | 435 ms | 3 s ✓ |
| Réglage visible (thème, carte) | 352 ms · 370 ms | 360 ms · 380 ms | 345 ms | 344 ms | 14 ms (aperçu) | 343 ms (carte) | 400 ms ✓ |
| Export A4 (PNG) | 851 ms · 784 ms | 558 ms · 583 ms | 2,1 s | 2,9 s · 2 s | 860 ms (Worker) | 560 ms (Worker) | 6 s ✓ |
| Export 10 × 15 (PNG) | 1,1 s | 437 ms | 510 ms | 709 ms | 799 ms (Worker) | 681 ms (Worker) | 3 s ✓ |
| Geste sur la carte | 17 ms (59 images/s) | 18 ms (55 images/s) | 8 ms (119 images/s, écran 120 Hz) | 17 ms (60 images/s) | 17 ms (28 images) | 17 ms (46 images) | 20 ms ✓ |

Relevé 1 du lot 2 (29/11/2026, Appareil S2x, préversion de la pull request #122) : les cinq budgets sont tenus. L'export part dans le Worker (A4 860 ms, 10 × 15 799 ms). Deux lectures à ne pas comparer telles quelles aux colonnes précédentes : le « réglage visible » a été mesuré sur l'aperçu seul (14 ms) et non sur le redessin de la carte GPU (`idle`), et l'ouverture (1,1 s contre 447 ms au lot 5) est en hausse, sans doute une première visite à froid : à reprendre au relevé 2 de la porte 2.

Relevé 2, porte 2 (29/11/2026, Appareil S2x, préversion de la pull request #123, moteur Vectoriel GPU, réseau) : les cinq budgets sont tenus ; l'ouverture (435 ms) revient au niveau du lot 5, le 1,1 s du relevé 1 était une première visite à froid. **Essai des Variantes** (9 vignettes de 300 × 424 px) : une carte GPU par thème, 3,2 s au total (9 rendus GPU en 3,1 s, soit environ 350 ms chacun ; Worker 15 ms ; une tâche longue de 65 ms) ; carte partagée (polices), 1,3 s (1 rendu GPU en 374 ms ; Worker 790 ms, dont le chargement de 9 polices ; une tâche longue de 61 ms). Lecture pour l'Horizon 2 (#127) : le coût est dans le rendu GPU, pas dans la composition ; une grille qui mêle 3 variantes à carte propre (thèmes, ambiances) et 6 à carte partagée (polices, gabarit, papier) tient sous 2,5 s, avec affichage progressif (première vignette vers 0,4 s) ; la tâche longue unique (61 à 65 ms) vient de la création du contexte WebGL hors écran.

Le build ne fait rien régresser. Le budget du réglage visible a été porté à 400 ms le 28/11/2026 : la mesure d'un thème inclut le redessin complet de la carte GPU (`idle`), toutes les tuiles comprises. L'export A4 varie d'un relevé à l'autre (0,6 à 2,9 s), toujours en deçà de son budget : il recharge les tuiles de la carte par le réseau. Après le lot 5 (28/11/2026, relevés de 14 h 40), ouverture, réglage, export 10 × 15 et geste sont égaux ou meilleurs que la référence du lot 3 ; l'export A4 (2,9 s puis 2 s) est plus lent que les relevés du lot 3 (0,8 s), du même ordre que celui du lot 4b-1 (2,1 s). Comparaison directe le même jour, sur l'Appareil S2x, avec le moteur GPU : environ 2 s pour la version classique comme pour `/nouvelle/` ; sans réseau (moteur Fichier, Chromium sur ordinateur), l'export A4 a la même durée dans les deux versions (médianes 85 à 106 ms et 88 à 102 ms). L'écart avec le lot 3 tient au chargement des tuiles, pas au code : point « temps au moins égaux » validé (§ 9.4).

### 7.8. Construction du site publié (#102)

`npm run build` (`scripts/build.mjs`, esbuild) produit `dist/` à partir des sources, sans les modifier :

* les modules ES, à partir de `src/app/main.ts`, réunis par esbuild en un **script de démarrage** `js/app.<empreinte>.js` (module ES, balise `<script type="module">`), minifié, avec des **morceaux** `js/chunk.<empreinte>.js` : ceux que le script importe statiquement (code partagé) font partie du démarrage ; ceux que seul un `import()` dynamique atteint sont **chargés à la demande** (#139 : la section Illustration, `src/ui/illustration-section.ts`). **Aucun nom n'est global** sur le site publié (en mode `?test` seulement : `window.__cms` et la façade de test) ;
* le Worker d'export (`src/render/worker.ts` et ses imports : `core`, `content`, `render`), en module ES minifié `js/render.worker.<empreinte>.js` ; son adresse est injectée dans le script de la page (`__RENDER_WORKER__`) et listée dans `sw.js` ;
* `css/app.css` minifiée en `css/app.<empreinte>.css` ;
* `VERSION` (`sw.js`) et `version` de `src/core/build.ts` : SemVer (#118), `<version de package.json>+<empreinte du contenu>`, par exemple `2.0.0-alpha.2+3522713` ; la version de `package.json` est la seule à changer à la main : `2.0.0-alpha.N` pendant l'Horizon 1, `2.0.0` à la porte 2, puis mineure pour une fonction, correctif pour une correction ; la CI pose l'étiquette `vX.Y.Z` à la publication de `main` ; liste `APP` de `sw.js` : les fichiers réellement publiés, morceaux à la demande compris (précachés à l'installation : le hors ligne n'en manque aucun) ;
* `lib/`, `icons/`, `manifest.webmanifest`, `.nojekyll` copiés.

Les noms de fichiers à empreinte changent avec leur contenu : jamais de copie périmée d'un ancien script. La CI construit puis teste `dist/` ; `.github/scripts/pages.sh` construit `main` et chaque pull request avant de les publier (la version classique, sans build, est copiée telle quelle). Le site se sert en http(s) (modules ES et service worker) : l'ouverture de `dist/index.html` en `file://` n'est plus prise en charge.

---

## 8. Organisation du code

### 8.1. Arborescence

```
city-map-studio/
├── index.html              # balisage, CSP, métadonnées ; charge css/ et src/app/main.ts (sources ; dist/ = site construit, § 7.8)
├── css/app.css             # feuille de styles de l'application
├── src/                    # modules ES par couche (#118, § 8.2), point d'entrée app/main.ts
│   ├── content/            # données pures (config.ts)
│   ├── core/               # cms.ts (mode test), events.ts (bus typé), build.ts, perf.ts, dom.ts, port.ts, path.ts, position.ts, color.ts, text.ts, scene.ts, canvas.ts, order.ts, osm-types.ts, illustration-state.ts ; doc/ (schema, lenient, poster-doc, migrations/, state, store, history) ; geo/
│   ├── render/  services/  # noyau de rendu (layout, poster-*, illustration-*, vectors, paper, compose, encode, fonts, worker) ; géocodeur, Wikipédia, accord préalable (consent), PWA, réseau
│   ├── storage/            # IndexedDB : une affiche par enregistrement (documents), historique par affiche, images, migrations de base
│   ├── map/  view/         # moteurs cartographiques (map-state : carte et données importées) ; aperçu et vignettes
│   ├── features/           # lieux, GPX, itinéraire IA, partage, Mes affiches, export, ambiances, palette, comparaison, illustration
│   ├── ui/                 # panneau et contrôleurs d'interface (dialogs : fenêtres modales)
│   ├── app/main.ts         # démarrage, façade de test
│   └── types.d.ts          # noms globaux : MapLibre, données du ciel, réglages des tests
├── sw.js                   # service worker (cache de l'application, http(s) seulement ; VERSION et liste APP générées au build)
├── package.json            # build : npm run build (scripts/build.mjs, esbuild) → dist/ ; npm test
├── manifest.webmanifest    # application installable
├── icons/                  # icône SVG, PNG 192 / 512 / maskable / apple-touch, image d'aperçu des liens (og-image.jpg)
├── .github/workflows/      # tests.yml : suite de bout en bout à chaque pull request et push sur main
├── lib/                    # dépendances embarquées
│   ├── maplibre-gl.js/.css # MapLibre GL JS 4.7.1 (licence BSD-3)
│   ├── fonts/              # polices woff2 + fonts.css + OFL.txt par famille (11 familles)
│   └── sky/                # données du ciel (sky-data.js, milkyway.js) + licence BSD-3 de d3-celestial
├── .nojekyll               # GitHub Pages : fichiers servis tels quels
├── LICENSE                 # MIT (code de l'application) + rappel des licences tierces
├── README.md               # présentation
├── USER_GUIDE.md           # guide de l'utilisateur
├── CONTRIBUTING.md         # règles de développement et commandes
├── docs/
│   ├── dossier-technique.md
│   └── evolution-overpass.md   # proposition : réintroduire le moteur Overpass, retiré en novembre 2026
└── tests/                  # tests automatisés (§ 9)
    ├── node/               # Vitest sous Node : logique, instantanés de mise en page, garde-fous du site (layers.max : plafonds de la règle des couches)
    ├── browser/            # Vitest en navigateur : rendu, 57 affiches de référence (refs/)
    ├── e2e/                # Playwright : parcours mobiles sur dist/, captures du panneau (16) et garde-fou CSP
    └── fixtures/           # données de test versionnées : osm.json (ville synthétique), wiki_blois.json
```

### 8.2. Fichiers et sections du script

Le script est découpé en fichiers `src/<domaine>/*.ts` (#118), eux-mêmes organisés en sections balisées `// ---------- Titre ----------`.
Ce sont des **modules ES** (#102), rangés par couche (#118) : chaque fichier importe ce qu'il utilise et exporte ce que les autres utilisent ; plus aucune portée partagée. **Une couche n'importe que des couches inférieures** : `content` (données pures) < `core` < `render`, `services`, `storage` < `map` < `view` < `features` < `ui` < `app` (`scripts/check-layers.mjs`, `tests/node/guards.test.ts`, plafonds à 0 dans `tests/layers.max`). Une couche basse s'adresse à une couche supérieure par une **demande nommée du port** (`src/core/port.ts` : `applySheet`, `showTab`, `showBanner`, `setPlacing`, `renderMap`, `placeAt`… ; événement synchrone `ui:<nom>`, réalisé par le module propriétaire abonné avec `onUi`) ou par un événement du bus. Le registre `late` de l'Horizon 0 (49 appels à rebours) a disparu au lot 1 de l'Horizon 1 (#118). **L'état ne s'écrit que par le magasin** (`update`, `src/core/doc/store.ts`) : `tests/node/guards.test.ts` refuse toute écriture directe de `st` hors de `src/core/doc/` (affectation, `Object.assign`, `delete`, méthode de liste), et en mode test (`?test`) l'état est enveloppé dans un Proxy qui lève une erreur de page à toute écriture faite hors d'`update`, y compris par un alias de sous-objet : chaque test de bout en bout vérifie ainsi la règle. `CMS_DEBUG_BUILD=1 npm run build` produit un script non minifié, pour lire les fonctions en cause. Une variable partagée ne se réaffecte que dans son module, les autres passent par un setter (`setMlMap`, `setOsmData`, `setFitSink`…). `define('nom', () => {…})` range des fonctions testées seules sous `nom`. Les fichiers se parlent aussi par des événements synchrones (`on` / `emit`) :

| Événement | Émis par | Écouté par |
| :--- | :--- | :--- |
| `state:saved` | `saveState` (`src/storage/documents.ts` : 300 ms après la dernière modification ; l'affiche est alors enregistrée) | historique, comparaison, réglages dépendants, prompts de l'illustration et de l'itinéraire |
| `state:synced` | remplacement de l'état (annuler, restaurer, partage, démarrage ; listes et papier relus) | modes illustrés, « Plus de réglages », réglages dépendants |
| `tab:export` | `showTab('export')` | Mes affiches (nom proposé, liste) |
| `illus:input` | champs liés `illustration.*` / `style.typography.illusText.*` | `src/ui/illustration.ts` |
| `illus:loaded` | `src/ui/illustration.ts` (image rechargée depuis IndexedDB) | — (point d'accroche) |
| `state:save`, `state:commit` | historique (`src/core/doc/history.ts`) | enregistrement (`src/storage/documents.ts`) : différé, ou immédiat à une étape figée |
| `history:applied` | `applySnap` (`src/core/doc/history.ts` : annuler, rétablir, relecture) | interface : champs, aperçu, vue (`src/ui/panel.ts`) |
| `history:changed` | historique (piles modifiées) | boutons Annuler / Rétablir |
| `ui:<nom>` | demandes du port (`src/core/port.ts`) | module propriétaire de la fonction (`onUi`) |

`tests/unit/` teste les fonctions pures sous Node, sans navigateur (Vitest, projet `node` : `tests/node/`). **TypeScript** (#103) : tous les modules sont en TypeScript, vérifiés en mode strict (`tsconfig.json`, `noEmit`) ; les imports gardent l'extension `.js`, esbuild compile les `.ts` au build ; `npm run typecheck` lance `tsc`, échoue à la moindre erreur et refuse tout `.js` dans `src/`. TypeScript refuse aussi les noms non importés et les imports réaffectés (contrôles d'ESLint jusqu'au lot 5, retiré). Types partagés : `PosterState`, `Colors`, `Route`, `Font`, `Theme` (`src/content/config.ts`), `Rect`, `View`, `Geom`, `ExportSpec` (`src/core/geo/geo.ts`), `OsmData`, `Feature` (`src/map/engines.ts`), `LatLon` (`src/core/doc/state.ts`) ; noms globaux (`src/types.d.ts`) : `CMS`, `maplibregl`, `SKY_DATA`, `SKY_MW`, façade de test. Les modules définis par `define` sont réexportés depuis la valeur rendue (`const GEO = define('geo', …)`), donc typés partout. **Poids** : `tests/node/site.test.ts` borne le script, la feuille de style, la page, MapLibre et le site entier (brut et compressé, § 9.2).

| Fichier | Couche | Contenu |
| :--- | :--- | :--- |
| `src/content/config.ts` | content | Constantes : formats, polices, thèmes, gabarits, repères, ambiances, villes, hiérarchie routière ; `enums.ts` : listes des valeurs enregistrées du document. |
| `src/core/cms.ts`, `events.ts`, `build.ts`, `perf.ts`, `path.ts`, `position.ts` | core | `TEST_HOOKS` ; bus d'événements typé (`on`, `emit`, `EventMap`) ; version (`build`) ; mesures (`perf`) ; chemins pointés ; positions « ligne-colonne » des blocs de texte. |
| `src/core/dom.ts` | core | Socle navigateur, sans import : `$`, `h` (éléments sans `innerHTML`), `pressed`, `setSeg`, `setStatus`, `toast`, `loadScript`. |
| `src/core/port.ts` | core | Demandes vers les couches supérieures (`ui:<nom>`, `onUi`). |
| `src/core/color.ts`, `src/core/text.ts` | core | Couleurs (luminance, contraste, teintes) ; textes (`slug`, `frDate`, `isoFromFr`). |
| `src/core/doc/schema.ts`, `lenient.ts`, `poster-doc.ts`, `migrations/`, `state.ts`, `store.ts`, `history.ts` | core | Schéma PosterDoc v2 (types, défauts, validation), lecture indulgente, document versionné et migrations ; document vivant `doc` et état de l'interface `ui` ; seul point d'écriture `update` ; historique par affiche. |
| `src/core/doc/store.ts` | core | **Magasin** (#118) : seul point d'écriture de l'état, `update(d => …)` (sa valeur est rendue) ; `revision` (signal `@preact/signals-core`) ; `replaceState`, `snapshotDoc`, `withState` (état modifié le temps d'un rendu de vignette, sans révision). |
| `src/core/doc/history.ts` | core | Historique annuler / rétablir (instantanés ; événements `history:*`). |
| `src/core/geo/geo.ts` | core | `geo` : Mercator, formes (`shapeD`), `exportSpec`, rayon du halo. |
| `src/render/layout.ts` | render | `geom` : rectangle ou cercle de la carte et zone des textes selon le gabarit. |
| `src/render/poster.ts` | render | Typographie (`glyphs`), zones d'encre (`fitSink`), cartouche, repères, ciel, `drawPoster`. |
| `src/render/fonts.ts` | render | Chargement et vérification des polices de l'affiche. |
| `src/services/geocoder.ts`, `wikipedia.ts`, `network.ts` | services | `geocoder` (Nominatim), `wiki` (Wikipédia), messages d'erreur réseau. |
| `src/map/maplibre-loader.ts`, `engines.ts` | map | Chargement résilient de MapLibre (`maplibre`) ; données OSM, moteur Fichier, effets de tracé, MapLibre, rendus hors écran (`engines`). |
| `src/view/preview.ts`, `thumbnails.ts` | view | Aperçu (`surface`, `changed`, `composePoster`, gestes, papier, aperçu au mur) ; vignettes. |
| `src/features/places.ts`, `gpx.ts`, `route.ts` | features | Lieux multiples, `goTo`, `setMarker` ; itinéraire GPX importé ; itinéraire préparé avec une IA (`routeModule`). |
| `src/features/share.ts`, `saves.ts`, `export.ts` | features | Partage par lien et `applyConfig` ; Mes affiches ; export PNG et PDF, diagnostic, import de fichier (`EXPORT`). |
| `src/features/presets.ts`, `palette.ts`, `compare.ts` | features | Ambiances, modèles, gabarit, orientation, format ; couleurs d'après une image ; comparer avant / après (`COMPARE`). |
| `src/ui/illustration.ts`, `illustration-text.ts`, `illustration-hits.ts` | ui | `src/ui/illustration.ts` : modes Illustration et Carte + illustration (§ 4.13 et 4.14) ; réglages des textes ; zones de prise des textes (découpage de l'ancien fichier unique, #119). |
| `src/features/illustration-prompt.ts` | features | Prompt du mode illustré et pistes lues dans la carte ou dans Wikipédia. |
| `src/render/illustration-image.ts`, `illustration-text.ts`, `illustration-draw.ts` | render | Cadrage et retouches de l'image ; mise en page des textes ; dessin des plaques, des blocs et de la composition Carte + illustration. |
| `src/storage/illustration-images.ts` | storage | Conservation des illustrations (IndexedDB), empreinte SHA-256, export et import avec les fichiers de configuration. |
| `src/core/illustration-state.ts` | core | `IS` : état partagé de l'illustration (image importée, étape, pistes, zones de prise) ; `hooks.note` : crochet du rendu vers l'aperçu. |
| `src/ui/panel.ts` | ui | Taille de l'interface, coordonnées, `buildUI`, relecture après remplacement de l'état,  recherche (`SEARCH_UI`), moteur. |
| `src/ui/sheet.ts`, `shell.ts`, `action-bar.ts`, `edit-intent.ts`, `clean-view.ts` | ui | Panneau coulissant ; repère à placer et bandeau ; barre d'actions ; « Que déplacer ? » (`editIntent`) ; affiche seule et loupe (`cleanView`). |
| `src/ui/changes.ts`, `dependent-settings.ts`, `safe-zone.ts`, `welcome.ts`, `consent.ts` | ui | Réglages modifiés (`changesPanel`) ; réglages dépendants (`dependentSettings`) ; zone de sécurité (`safeZone`) ; ambiance du premier lancement ; réponse à la demande d'accord. |
| `src/app/main.ts` | app | `boot`, application installable et mises à jour (`pwa`), façade de test. |

Principales sections :

| Section | Fonctions clés | Rôle |
| :--- | :--- | :--- |
| Constantes | `THEMES`, `ROADS`, `HW_CLASS`, `ML_BASE`, `PRESETS` | Paramétrage. |
| Document | `PosterDocSchema`, `parseDoc`, `update`, `saveState` | Document unique `doc` (PosterDoc v2), enregistré dans IndexedDB, une affiche par enregistrement (§ 8.3). |
| Accord préalable | `needConsent`, `giveConsent`, `declineConsent`, `withdrawConsent` | Aucun appel tiers avant l'accord de l'utilisateur. |
| Mathématiques | `merc`, `project`, `unproject`, `viewBounds`, `dms` | Web Mercator 512 px, zoom de référence pour un cadre de 800 px. |
| Gabarits | `geom` | Rectangle ou cercle de la carte selon le gabarit. |
| Rendu de l'affiche | `drawPoster`, `drawCartouche`, `drawMarker`, `drawText` | **Fonction unique pour l'aperçu et l'export** (passes `under` / `over` / `all`). |
| Moteur 2 : données | `normalizeElements`, `stitch`, `parseOsm`, `vecPaths`, `drawVectors`, `checkDataBanner` | Données OSM → cache de `Path2D` → Canvas 2D. |
| Moteur 1 | `loadMaplibre`, `buildStyle`, `initMaplibre`, `renderMaplibreOffscreen`, `mlFail` | MapLibre + OpenFreeMap ; export hors écran. |
| Interface | `parseCoords`, `placeMarkerFromInput`, `setMarker`, `goTo`, `setEngine`, `askReset`, `resetAll` | Commandes de l'atelier. |
| Contexte et diagnostic | `ENV`, `showEnvWarning`, `runDiagnostics`, `netMsg` | Détection d'iframe ou de blocage réseau, tests des services. |
| Moteur 2 : import | `osmXmlToElements`, `geojsonToElements`, `importText`, `importFile` | Import de fichier, avec recadrage automatique. |
| Export | `exportPoster`, `withDpi`, `crc32`, `pdfFromJpeg` | PNG ou PDF au format choisi (`exportSpec`) ; A4 : 2480 × 3508 px à 300 DPI. |
| Débogage | `window.__cms` | Accès à l'état et aux fonctions depuis la console et les tests ; exposé seulement avec `?test` dans l'adresse ou `localStorage['cms:debug']='1'`. |


### 8.3. Document d'affiche (PosterDoc v2) et stockage (Horizon 2, lot 1, #125)

**Une seule source des types et de la validation** : le schéma Valibot `PosterDocSchema` (`src/core/doc/schema.ts`) porte les valeurs par défaut (`v.optional(…, défaut)`), les bornes (`minValue`, `maxValue`) et les listes (`picklist`) ; le type `PosterDoc` s'en déduit (`v.InferOutput`). Remplace `DEFAULT_STATE`, `PosterState` et `normState`. Un document venu de l'extérieur (lien, fichier, stockage) est lu par `parseLenient` (`src/core/doc/lenient.ts`) : chaque champ en erreur est retiré et retrouve sa valeur par défaut, un élément de liste invalide est écarté, un objet dont un champ obligatoire manque (point sans longitude, itinéraire de moins de deux points) est retiré en entier ; jamais de rejet en bloc ; en mode `?test`, chaque correction est journalisée. Une valeur hors bornes reprend sa valeur par défaut (elle n'est plus ramenée à la borne) ; un texte trop long est tronqué.

Le document est découpé pour qu'une Série (lot 3) partage son style et fasse varier ses lieux et ses dates (`schemaVersion: 2` en tête) :

| Partie | Contenu | Partagé dans une Série |
| :--- | :--- | :--- |
| `kind` | `'map'`, `'illustration'`, `'map-illustration'` | Oui |
| `places` | `center`, `zoom`, `marker`, `markerLabel`, `place2`, `active`, `markers2`, `numbered`, `linkMarkers`, `route`, `routePrompt`, `sky.when`, `sky.tz` | Non |
| `texts` | `title`, `subtitle`, `dedication`, `names`, `date`, `label1`, `label2`, `coordsManual` | Non |
| `style` | `layout`, `theme`, `colors`, `margin`, `stroke`, `waterScale`, `ring`, `attribution`, `layers`, `texture`, `folds`, `effects`, `focusRadius`, `ornaments`, `markerStyle`, `markerFill`, `markerSize`, `markerOpacity`, `routeStyle`, `sky` (`lines`, `grid`, `moon`, `planets`, `milky`) | Oui |
| `style.typography` | `font`, `fontTitle`, `show`, `textScale`, `textScaleAll`, `coordFormat`, `dedWrap`, `lineOrder`, `illusText` (style, couleurs, ombre, contour, positions, présentations, plaques, gabarit du bas, par type d'affiche) | Oui |
| `illustration` | cadrage (`fit`, `zoom`, `ox`, `oy`), retouches, `vintage`, `img` `{ref, name, w, h}`, `prompt` (`hints`, `moment`, `season`, `palette`, `lang`), `mix` (composition carte + illustration) | Image : non ; `mix` : à trancher au lot 3 |
| `output` | `format`, `orientation`, `fileType` | Oui |

**`engine` n'est plus dans le document** : le moteur cartographique est un état de la session (`ui.engine`, en mémoire seulement depuis le lot 2 de l'Horizon 2 : le moteur Fichier ne survit pas à une session, ses données importées étant perdues, et le moteur GPU démarre à chaque ouverture ; l'ancienne préférence `cms:engine` est effacée au démarrage, décision #126) ; il est transmis au rendu avec la scène (`composeInto`, travail du Worker), jamais enregistré, partagé ni mis dans l'historique. Les valeurs enregistrées sont en **anglais kebab-case** (`map-illustration`, `top-left`, `side-by-side`, `watercolor`, `heart-geo`, `road-major`…), les libellés affichés restent en français ; les tables `content/` prennent les mêmes clés. Le document vivant s'appelle `doc` partout (`src/core/doc/state.ts`, `src/core/scene.ts` pour le rendu) ; le rendu lit `doc.style.effects.hatch` et non plus `st.fx.hatch`.

**Migrations** (`src/core/doc/migrations/`) : `MIGRATIONS[n]` passe un contenu de la version n à n + 1 ; `0` : l'état nu d'avant #118 rangé dans une enveloppe (identité) ; `1` : `v1ToV2` (`v1-to-v2.ts`) redistribue les champs v1 dans les parties ci-dessus, les renomme (`waterMult` → `waterScale`, `fx` → `effects`, `focusR` → `focusRadius`, `orn` → `ornaments`, `orient` → `orientation`, `mode` → `kind`, `prompt.pistes` → `hints`, `prompt.saison` → `season`) et convertit les valeurs par des tables exhaustives (`ENUM_MAPS`). Elle reprend aussi les corrections que `normState` faisait à la lecture : ruban → capsule, style Vintage et couleurs Auto d'avant #74, positions du mode Carte + illustration héritées de l'Illustration (#77). Une version future (> 2) est refusée (« document d'une version plus récente »). Le document v2 s'écrit à plat (sans enveloppe `poster`) ; les liens partagés, fichiers de configuration (version 3) et sauvegardes sont relus en v0, v1 et v2.

**Stockage** (`src/storage/`) : base IndexedDB `city-map-studio`, `DB_VERSION = 4`. Magasin `documents` : une affiche par enregistrement (clé = identifiant, `crypto.randomUUID()`), valeur `{id, name, savedAt, updatedAt, thumbnail?, doc}` ; l'affiche en cours est celle de la préférence `cms:currentId`. Lecture par `getAll` au démarrage, **écriture d'une seule affiche à la fois** (`saveCurrent`). Magasin `history` : clé = identifiant d'affiche, valeur `{id, cur, past, future}` (copies complètes du document en JSON), **au plus 50 étapes et 2 Mo par affiche** (`trimHistory` retire les plus anciennes) ; l'historique suit l'affiche quand on la restaure depuis Mes affiches. Magasin `images` (par empreinte SHA-256) ; le magasin `legacy` (copies brutes) est supprimé à la version 4 (`2.1.0`). **Migration 1 → 2** à l'ouverture (`onupgradeneeded`, `src/storage/migrate-db.ts`) : un enregistrement par affiche (documents convertis en v2, affiche en cours sans nom), historique converti et rattaché à l'affiche en cours, anciennes clés retirées ; une affiche illisible n'est pas convertie ; rejouable (une mise à niveau avortée laisse la version 1 intacte). Les données d'avant #118 (`cms3.*`) sont reprises directement en enregistrements (`src/storage/migrate.ts`).

**Plus de registre global** : `globalThis.CMS` et ses 25 modules (`CMS.define`) sont supprimés. Un module se lit par import direct (couche inférieure ou égale) ; une couche basse s'adresse à une couche supérieure par le bus typé `src/core/events.ts` (`on`, `emit`, table `EventMap` : nom → type du détail) ou par les demandes nommées de `src/core/port.ts` (qui passent sur ce bus). `CMS.build` et `CMS.perf` sont devenus `src/core/build.ts` et `src/core/perf.ts`. `scripts/check-layers.mjs` compte les « CMS. » restants (plafond 0 : `tests/node/layers.max`). Le document n'a plus de portage vers un objet global : en mode `?test` seulement, `window.__cms` (façade de test) expose l'application.

**Ménage de `state.ts`** : la validation est dans `schema.ts` ; les fenêtres modales (`openDialog`, `closeDialog`, `initDialogs`, `setBusy`) dans `src/ui/dialogs.ts` (demandes de port pour les couches basses) ; l'accord préalable dans `src/services/consent.ts` ; les liens de la carte (`ml-map`, `osmData`, état de MapLibre) dans `src/map/map-state.ts`, typés (`MlMap`, `MlLib` : plus de `any`) ; `getPath` et `setPath` dans `src/core/path.ts` ; l'enregistrement (`saveState`) dans `src/storage/documents.ts`.

### 8.4. Variantes, parcours Express et Séries (Horizon 2, lot 3, #127)

**Variantes.** `src/features/variants.ts` (pure, testée sous Node) génère neuf correctifs `Partial<PosterDoc['style']>` : trois à carte propre (`needsOwnMap` : ambiances et thèmes) et six à carte partagée (polices, gabarit au cadre de même proportion, papier, repère, ornements, dorure). Jamais l'état courant, jamais deux fois le même résultat, déterministe par document et tirage (graine, mulberry32 sur l'empreinte du document) ; `Deux lieux` et `Ciel` ne sont jamais proposés ; illustration seule : ni carte, ni gabarit, ni repère. `src/features/variants-grid.ts` rend les vignettes une par une, cartes partagées d'abord (une seule carte GPU), puis les cartes propres ; composition dans le Worker (`thumbsInWorker`) ; annulable. `mlReuse` (src/map/engines.ts) garde **une seule carte MapLibre hors écran** pour toute la grille (`setStyle` + `jumpTo` entre deux rendus de même taille : un seul contexte WebGL, tuiles gardées). Les polices sont préchargées dans le Worker (`warmWorker`) et le Worker est gardé tant que L'allure ou L'objet (Séries) est ouverte (`holdWorker`, au lieu des 30 s de repos). Cache des deux dernières grilles par révision du document et tirage (`src/ui/step-variants.tsx`). Adopter = `adoptVariant` (src/features/adopt-variant.ts) : un `update` du style, `setLayout` pour le gabarit, une étape d'historique.

**Express.** `src/ui/express.tsx` : fenêtre plein écran `#express`, contenu monté seulement pendant le parcours ; n'enchaîne que `pickWithCity`, `applyField`, `adoptVariant`, `setFormat`, `exportPoster`. Le même composant, en mode « add », sert l'ajout d'un lieu à une Série (deux gestes).

**Séries.** `src/core/doc/series.ts` : schéma Valibot `Series = {id, name, shared: {kind, style, output, mix}, items: [{id, places, texts, illustration?}], order}` (sous-schémas repris de PosterDoc, lecture indulgente) ; `posterOf(series, itemId)` ; `splitPoster` répartit le document ouvert entre le style commun et l'affiche ; 12 affiches et 20 Séries au plus. Stockage : magasin `series` (`DB_VERSION = 3`, aucune conversion : le magasin est créé à l'ouverture), un enregistrement par Série ; historique sous la clé `series:<id>` du magasin `history`. `src/features/series-session.ts` : ouvrir une affiche = remplacer le document en cours (`replaceState(posterOf(…))`) ; un effet sur `revision` répartit chaque geste ; l'affiche courante de l'utilisateur n'est jamais écrasée (`setSeriesSlot` : `saveCurrent` est suspendu, l'historique rangé sous la Série) et reprise à la sortie. Historique : celui du document ouvert, remis à zéro à chaque changement d'affiche. Export (`src/features/series-export.ts`) : chaque affiche prend la place du document en cours le temps de `exportInWorker` (même chemin que l'export d'une affiche, donc aucune nouvelle image de référence), noms `serie-<nom>-<n>-<ville>.<ext>`, progression, annulation entre deux affiches ; archive ZIP sans compression (`src/core/zip.ts`, CRC-32 par tranches). Fichier de configuration : `{format: 'city-map-studio/serie', version: 1, series}`, relu par le schéma, 1 Mo au plus.

**Budgets de poids (lot 3).** Démarrage compressé ≤ 175 Ko, feuille ≤ 40 Ko, page + script + feuille ≤ 500 Ko bruts (mesuré : 489 Ko ; 453 Ko avant le lot) ; relevés ensuite à **185 Ko** et **520 Ko** (#135, #127) et **confirmés par le propriétaire le 30/11/2026** (décision Q2, #139 : budgets gardés, section Illustration chargée à la demande ; voir § 6.6).

**Mode Modifier compact (#131).** `applySheet` pose `#app.compact` quand `ui.framing` ou `ui.placing` est actif sur mobile (`isSheet()`) : la barre des étapes et le rappel de la Série passent en `display: none` (hors du flux et du clavier), donc `sheetHeights()` ne les compte plus dans le cran « peek » ; en quittant, le focus revient à l'étape affichée (sauf pendant une saisie). Le type d'affiche est déjà dans L'histoire (#130). Deux colonnes : inchangé.

**Tests.** Node : `tests/node/variants.test.ts`, `series.test.ts` (modèle, validation, ZIP). Playwright : parcours **13** (Variantes et Express) et **14** (Série) ; l'issue les nommait 11 et 12, déjà pris (accessibilité, fenêtres).

**Critère « 9 vignettes » entériné (#139, 30/11/2026).** Neuf vignettes de Variantes en **2,5 s au plus en CI** (moteur Fichier, Chromium de l'image Docker) : `stats.totalMs ≤ 2500` au parcours 13, qui échoue au-delà. La **première vignette en 0,5 s** reste une mesure sur l'Appareil S2x (`stats.firstMs`, rapport des essais de la fenêtre « À propos et dépannage »), non un test de CI.

**Captures du panneau (#139, étape 1 de #132).** Parcours **16** (`tests/e2e/16-captures-panneau.spec.ts`) : captures Playwright (`toHaveScreenshot`, tolérance nulle) des quatre étapes en mode Carte, sections repliées et dépliées, des trois sous-étapes de la section Illustration (mode Carte + illustration) et de L'allure en mode Illustration, du mode Modifier et de la fenêtre « À propos et dépannage », à 412 × 892 et en deux colonnes (1 100 × 760). L'aperçu, les canevas du panneau et la galerie de Variantes (tirée au hasard, calculée en différé) sont masqués : ils sont couverts par les 57 références. Le texte étant en `system-ui`, les images ne valent que pour le Chromium et les polices de l'image Docker de la CI : elles se produisent par `npm run test:captures:docker` ou par le lancement manuel de la CI (option « refs », artefact `captures-panneau`), dans `tests/e2e/16-captures-panneau.spec.ts-snapshots/`, et se relisent dans la pull request. Tant que ce dossier est absent, le parcours est ignoré (message explicite) ; une fois les images committées, tout écart d'un pixel fait échouer la CI. Elles servent de filet avant la réorganisation de `css/app.css` (#132) et avant les interfaces des lots 2 et 3 de l'Horizon 3 : une évolution visuelle voulue se déclare dans la pull request et régénère les images.

### 8.5. Code QR : Son et souvenir (Horizon 3, lot 2, #141)

**Modèle.** Champ `qr` de PosterDoc v2, sans migration (`schema.ts`) : `{content (300 car. au plus), kind: 'url' | 'text', caption (60), pos: 'auto' | emplacement, size (mm, 20 à 50, défaut 22), color: 'auto' | #rrggbb}`. Un document sans `qr` se lit avec ses défauts (lecture indulgente). Un code est propre à l'affiche : dans une Série, il est rangé avec les lieux et les textes de l'affiche (`SeriesItem.qr`), et `applyQrToAll` (`series.ts`, « Appliquer à toute la Série ») le copie dans toutes. Le contenu suit le lien partagé, Mes affiches et le fichier de configuration (documents entiers).

**Contenu (`src/core/qr-model.ts`, pur).** `qrPayload` : lien `https:` seulement (URL analysée ; `http:`, `javascript:`, `data:`, adresses sans schéma, espaces refusés) ou message libre ; vide ou plus de 300 caractères refusés. Un contenu refusé n'est jamais corrigé ni encodé : rien n'est dessiné. `qrReadability` : taille d'un module en mm (≥ 0,5 mm) et part du petit côté prise par le bloc (≤ 40 %), par format.

**Encodeur.** `src/render/qrcodegen.ts` : copie de *QR Code generator* de Project Nayuki (MIT ; en-tête de licence conservé, commentaires retirés, `export` ajoutés). Correction d'erreur moyenne (M), choix automatique de la version et du masque.

**Dessin (`src/render/poster-qr.ts`).** Carré classique seulement. Taille demandée en mm → pixels par le petit côté du format (`U`) ; à l'export, modules entiers (`ceil`, jamais plus petits que demandé : un symbole de 29 modules à 22 mm donne 9 px par module en A4) ; en aperçu (moins de 4 px par module), modules fractionnaires. Marge de 4 modules aux couleurs du papier, légende dans le même panneau. Couleurs (`qrInk`) : couleur choisie (celle du texte par défaut) si son contraste avec le papier est ≥ 4,5:1, sinon noir (blanc sur papier très sombre) ; papier sombre : panneau clair, modules sombres. Aucune dorure, texture ni transparence : le code est dessiné **après** le papier (`composeInto` : `applyTexture`, puis `paintQrAfterPaper`) ; l'aperçu le dessine dans la passe « over » et évide le calque de texture à son emprise (`holeUnderQr`, `preview.ts`) et il a une entrée `qr` au journal d'emprises (le toucher ouvre « Son et souvenir »).

**Emplacements.** Chaque gabarit déclare `qr: QrSlot[]` (`layouts/shared.ts` : `qrCorners('map')`, quatre coins de la carte à 0,02 × U du bord, en expressions de `q` et `qh`, largeur et hauteur du bloc) ; les affiches illustrées prennent les coins de l'affiche (`QR_PAGE`). `auto` : premier emplacement qui ne couvre ni repère, ni cartouche, ni carnet de texte. Un emplacement inconnu du gabarit courant vaut `auto`. Identifiants permis : `QR_POS` (`enums.ts`, garde-fou testé).

**Position libre (#146, 2.2.0-alpha.4).** Champ `qr.free` : `null` (défaut, sans migration) ou `{x, y}`, centre du bloc en fraction de l'affiche (0 à 1, même modèle que `free` et `ffree` des textes). Posé, il l'emporte sur `pos` ; `pos` est conservé (il revient en vigueur à « Revenir à un emplacement », `free = null`). `qrPlacement` : `x = round(free.x × W − w/2)`, idem `y`, rangés entre la marge de sécurité (`QR_SAFE_MM` = 5 mm, `qr-model.ts`) et le bord opposé, **affichée ou non** (l'export ne dépend jamais d'un réglage de vue) ; si la marge ne laisse pas de place, le bloc est centré. Taille et modules entiers inchangés (le bloc est calculé avant la position). Identifiant d'emplacement renvoyé : `free`. Aimantation : `qrSnapSlot` (pur) rend l'emplacement du gabarit à moins de `QR_SNAP` = 0,03 (fraction de l'affiche, distance euclidienne entre centres) ; le geste écrit alors `pos = emplacement`, `free = null` ; Alt maintenu : pas d'aimantation. **Geste** : `src/ui/qr-hit.ts` (script de démarrage, ne charge pas l'encodeur) ; zone `#hit-qr` posée sur le code, active au seul choix « Code QR » de `edit-intent.ts` (`available()` l'offre si `qrInfo.v` existe ; les styles du choix actif sont posés par `qrIntent` : la feuille de style est à son budget de 9 Ko compressés). L'emprise vient de `qrInfo` (`qr-hook.ts`) : `paintQr` y relève, à l'aperçu seulement (`ui.journal`), l'emprise du bloc, les bornes du centre et les centres des emplacements (fractions de l'affiche) ; `drawOver` (`preview.ts`) garde l'ancienne valeur pendant le dessin (`fresh`) puis émet `qr:placed`. Un `update` par déplacement, `saveState()` au relâchement : l'historique ne crée qu'une étape par geste. Avertissement de recouvrement (repère, cartouche, carnet de texte) : `overlap` de `qrInfo`, lu par `step-sound.tsx`. Tests : Node (`qr.test.ts` : schéma, matrice 12 gabarits × 2 orientations × 2 formats × avec ou sans légende × 5 positions, marge de sécurité, taille inchangée, aimantation, Séries), navigateur (`tests/browser/qr.test.ts` : exports A4 et 10 × 15 d'un code libre au milieu et poussé dans le coin), Playwright 17 (glisser, annuler, rétablir, bord, « Revenir à un emplacement », clavier). Les 61 références ne changent pas : `free` vaut `null` par défaut.

**Chargement à la demande (Q2).** Page : `src/render/qr-hook.ts` (crochet `qrPainter`, `ensureQr`) est dans le démarrage ; l'encodeur, le dessin et la section (`src/ui/step-sound.tsx`) forment des morceaux chargés à l'ouverture de la section, à la première saisie ou au premier dessin d'une affiche qui porte un code. Worker d'export : contient l'encodeur (`worker.ts` importe `poster-qr.ts`). Budgets : démarrage inchangé ; total du site relevé de 2 600 à 2 650 Ko (`site.test.ts`).

**Tests.** Node : `tests/node/qr.test.ts` (contenu, schéma, emplacements, couleurs, lisibilité, matrice 12 gabarits × 2 orientations × 2 formats × avec ou sans légende, Séries). Navigateur : `tests/browser/qr.test.ts` (A4 et 10 × 15 à 300 dpi, trois types d'affiche et une affiche à papier, plis et effets : chaque module relu dans les pixels = celui de l'encodeur, marge claire intacte, modules entiers, taille ≥ demandée) ; références `qr-carte`, `qr-illustration`, `qr-carte-illustration` (tests/fixtures/qr/). Playwright : parcours **17** « Son et souvenir » (`17-son-et-souvenir.spec.ts` ; l'issue le nommait 16, pris par les captures du panneau ; le lot 3 prendra le 18).

### 8.6. Décrire en mots (Horizon 3, lot 3, #142)

**Principe.** L'IA reste externe : l'application rédige un prompt, l'utilisateur colle la réponse (texte brut). Rien n'est appliqué avant « Adopter » ; l'application ne contacte aucun service. Décisions de la revue du 30/11/2026 : liste blanche « style et textes » (Q10), jusqu'à trois propositions en vignettes (Q11), pas d'entrée dans Express (Q12), réponses de test pour ChatGPT et Gemini (Q13). Décisions du lot : propositions dans un tableau `proposals` (un objet `{explanation, changes}` seul reste lu), prompt limité au **style** (ni lieu, ni titre, ni noms, ni date, ni dédicace), valeur refusée signalée et le reste appliqué.

**Règles (`src/features/describe-rules.ts`, pur).** Une seule source de la liste blanche : `RULES` (chemin pointé, nom français, types d'affiche concernés, famille d'affichage). Types, listes de valeurs et bornes ne sont écrits nulle part : `leafOf` les lit dans les sous-schémas Valibot de `PosterDocSchema` (`picklist`, `boolean`, `number` avec `min_value` et `max_value`, couleur par `regex`), et `schemaAccepts` est le dernier contrôle (strict : aucune valeur arrondie, bornée ni remplacée). Hors liste : `kind`, `places`, `texts.title`, `names`, `date`, étiquettes, `qr`, `output`, `illustration`, `style.attribution`. Types d'affiche : `all`, `mapish` (carte et carte + illustration), `map` (gabarit, marge) ; l'illustration seule n'a ni carte, ni thème, ni ambiance, ni repère.

**Prompt (`src/features/describe-prompt.ts`, pur, 6 Ko au plus).** Demande (400 caractères au plus, espaces repliés), état utile (valeurs actuelles des réglages permis, aux chemins de la réponse ; couleurs du thème et tailles à 100 % non répétées), vocabulaire tiré du catalogue (`THEMES`, `FONT_LIST`, registre des gabarits sans Deux lieux ni Ciel, `TEXTURES`, `MARKERS`, `AMBIANCES`, effets, ornements, calques, bornes lues dans le schéma), règles et contrat de réponse : un seul bloc JSON `{"proposals":[{"title","explanation","changes":{chemin: valeur}}]}`, en français ou en anglais. Le test Node vérifie la taille avec la demande la plus longue, que tout réglage permis y figure et qu'aucune donnée personnelle n'en sort.

**Lecture (`src/features/describe-parse.ts`, pur).** 1. `extractJson` : premier objet JSON équilibré (chaînes et échappements comptés, temps linéaire), même entouré de texte ou de blocs de code ; virgules traînantes tolérées ; réponse de plus de 20 Ko, coupée, invalide ou sans objet : message dédié. L'objet qui porte `proposals` ou `changes` l'emporte sur un exemple vide. 2. `flatten` : `changes` à plat (les objets imbriqués sont aplatis), `__proto__`, `constructor`, `prototype` et segments vides refusés, 120 clés et 6 niveaux au plus. 3. `check` : chaque valeur est contrôlée par le sous-schéma (liste, type, bornes, format `#rrggbb`, texte de 200 caractères au plus sans caractère de contrôle) ; Deux lieux et Ciel refusés (état propre) ; réglage sans effet sur le type d'affiche refusé. Chaque refus devient une phrase du rapport. 4. `resolve` : une ambiance d'abord (`ambiancePatch`), puis le thème (il pose ses couleurs), puis les autres réglages dans l'ordre écrit ; le résultat est un `StylePatch` complet (sous-objets entiers, comme une Variante) et un `TextPatch` (sous-titre, dédicace). Rapport : lignes « avant → après » par famille, valeurs ignorées, remarques (contraste texte / papier inférieur à 3:1, ligne masquée). Jusqu'à trois propositions ; les suivantes sont signalées.

**Application.** `adoptVariant(v, 'une description')` (`src/features/adopt-variant.ts`) : même chemin que l'adoption d'une Variante, `Variant` portant en plus `texts` ; un `update`, une étape d'historique, `setLayout` pour le gabarit, comparaison « Avant une description ». `applyVariant` applique aussi les textes. Annuler rend un document identique.

**Interface.** `src/ui/describe-fold.tsx` (script de démarrage : hôte de la section, repliée, sous les Variantes) charge `src/ui/step-describe.tsx` à la première ouverture (morceau de 22 Ko bruts, 9 Ko compressés, précaché pour le hors ligne ; plafond du site entier porté de 2 650 à 2 680 Ko). La réponse reste dans un signal et se relit à chaque révision du document. Vignettes : `startThumbs` (`src/features/variants-grid.ts`) pour l'affiche et chaque proposition, mesure `decrire-vignettes` ; adoption mesurée `decrire-adoption`. Accord aux services de carte : comme les Variantes.

**Tests.** Node : `tests/node/describe.test.ts` (règles, prompt, extraction, 43 réponses de `tests/fixtures/describe/` : style ChatGPT, style Gemini, hors vocabulaire, hostiles, avec leurs attentes relues dans `cases.json` ; pour chacune : aucune exception, document d'origine intact, prototype intact, aucun champ modifié hors liste blanche, résultat valide pour le schéma). Deux réponses réelles (une de chaque IA) s'ajoutent à `tests/fixtures/describe/` à la porte 4. Playwright : parcours **18** « Décrire en mots » (`18-decrire-en-mots.spec.ts` : chargement à la demande, prompt, réponses tronquée, hostile, propre, textes, valeurs refusées ; Adopter puis Annuler rend un document identique).

---

## 9. Tests et critères d'acceptation

### 9.1. Organisation des tests (Horizon 1, lot 3, #120)

Une pyramide en trois étages, tous en TypeScript, sans Python (le retrait des 66 anciens tests est détaillé dans `docs/portage-tests-python.md`) :

| Étage | Outil | Dossier | Ce qui est vérifié | Durée |
| :--- | :--- | :--- | :--- | :--- |
| Base | Vitest sous Node (projet `node`) | `tests/node/` | Logique pure : `core/doc` (schéma, migrations, magasin, historique), `core/geo`, préférences, ordre des lignes, mesures, normalisation de l'état, prompts et GPX, fichiers d'export (PNG, PDF), **géométrie de chaque gabarit comparée à un instantané** (`layout.test.ts`, mesure de texte factice) ; garde-fous : règle des couches (`guards.test.ts`), budgets de poids, structure et CSP, liste du service worker, manifeste (`site.test.ts`, sur `dist/`) | quelques secondes |
| Milieu | Vitest en navigateur, Chromium (projet `browser`) | `tests/browser/` | **Rendu** (`src/render`, appelé directement par `composeInto`, polices et ciel réels, ville de test `tests/fixtures/osm.json`) : les **57 affiches de référence** (`references.test.ts`) ; fenêtres modales, accord, socle DOM | environ 5 s |
| Sommet | Playwright (`@playwright/test`) | `tests/e2e/` | **Dix parcours mobiles** (émulation de l'Appareil S2x : 412 × 892 px, densité 3,5, tactile) sur `dist/`, réseau coupé hors du site : 1 premier lancement et accord ; 2 recherche, lieu et gestes ; 3 ambiance, thème, police ; 4 textes et plaques ; 5 illustration (et onglets par type) ; 6 itinéraire GPX ; 7 export A4 et 10 × 15, PNG et PDF ; 8 Mes affiches et partage ; 9 annuler / rétablir après rechargement et migration `cms3.*` ; 10 hors ligne et mise à jour. Plus un garde-fou transversal (aucune violation de la CSP) | environ 30 s |

* **Références d'image** : une affiche par chemin de code du rendu (12 gabarits, 3 gabarits en paysage, 9 repères, 6 papiers, 11 effets, ornements, calques, textes, lieux, itinéraire, 2 thèmes, le format 10 × 15, une ambiance, 7 compositions illustrées). Thèmes, formats et ambiances sont des données : toutes leurs entrées sont vérifiées sous Node (`tests/node/catalog.test.ts`). Chaque affiche est composée par le chemin de l'export à sa taille de référence (petit côté 310 px, proportions du format et de l'orientation), puis comparée pixel à pixel, sans tolérance, à `tests/browser/refs/*.png` (4,8 Mo). Les références ne valent que pour le Chromium de l'image Docker de la CI (`mcr.microsoft.com/playwright:v1.65.1-noble`) ; changer de version est une pull request à part. Un changement visuel voulu : `npm run test:refs:docker` (ou la CI lancée à la main, option « refs »), images relues dans la pull request.
* **Documents v1 réels** (#125) : les 57 scénarios des références sont enregistrés tels que 2.0.0 les produit (`tests/fixtures/docs-v1/`, PosterDoc v1 ; `doc-v1-default.json` : le document par défaut). Les références sont comparées **après migration** (`parseDoc` : v1 → v2) : aucune image n'a été régénérée dans le lot 1 de l'Horizon 2. `tests/node/migrations.test.ts` vérifie que chaque valeur d'énumération v1 a une correspondance reconnue par le schéma (exhaustivité), que les 57 documents migrent sans la moindre correction du schéma, et la chaîne v0 → v1 → v2 ; `tests/node/schema.test.ts` : valeurs par défaut, bornes, correction champ par champ ; `history.test.ts` : 50 étapes et 2 Mo. Le parcours 9 rejoue la migration de la base IndexedDB v1 → v2 sur une base remplie comme 2.0.0 le faisait (affiche en cours, Mes affiches, historique) et vérifie que le magasin `legacy` a disparu ; le parcours 8 vérifie l'historique propre à chaque affiche restaurée.
* **Couverture** (`npm run coverage`, V8) : au moins 80 % des lignes de `src/core` et de `src/render`, chacun (seuils dans `vitest.config.ts`). Mesure du lot 3 : `core` 94,7 %, `render` 86,5 %.
* **Réseau** : les parcours coupent tout accès hors du site (`tests/e2e/support.ts`) ; la recherche de lieu (Nominatim) est simulée dans le parcours qui l'utilise. Le moteur Fichier (`tests/fixtures/osm.json`, versionné) tient lieu de carte.
* **Crochets de test** : les tests ouvrent la page avec `?test` (sinon `window.__cms` n'existe pas) ; `__cmsTestConfig` abaisse certains délais (géocodeur). Le service worker n'est pas enregistré pendant les tests, sauf avec `?test&sw` (parcours 10).
* **Sous Node**, l'interface, la vue et le moteur cartographique (qui exigent un DOM) sont remplacés par des modules vides (`vitest.config.ts`) ; `tests/node/setup.ts` fournit `localStorage`, `location` et un `OffscreenCanvas` factice. Ce qui touche au DOM se teste en navigateur.
* **Visibilité** : un parcours vérifie l'affichage réel d'un élément (`toBeVisible`), pas son attribut `hidden`. Beaucoup de réglages sont dans des sections repliées (`<details>`) : les parcours les ouvrent comme le ferait l'utilisateur.

Commandes : `npm test` (types, construction, couverture, parcours : environ 45 s en local) ; `npm run test:node`, `npm run test:render`, `npm run test:e2e`, `npm run test:refs`. La CI tourne dans l'image Docker de Playwright (navigateur et bibliothèques fixés) ; `npm run test:refs:docker` régénère les références dans la même image.

**CI** (`.github/workflows/tests.yml`) : types, construction, `npm run coverage`, `npm run test:e2e`, puis publication ; objectif et limite : 10 minutes.

### 9.2. Catalogue et critères d'acceptation

| Fichier | Domaine | Critères vérifiés |
| :--- | :--- | :--- |
| `node/doc.test.ts`, `store.test.ts`, `history.test.ts`, `state.test.ts` | Document, état | Enveloppe versionnée et migrations, version future refusée ; `update`, révisions, instantanés, `withState` ; étapes d'historique regroupées, bornées à 50, rétablies avec le moteur courant ; normalisation (bornes, valeurs forgées, états d'avant les versions) |
| `node/geo.test.ts`, `layout.test.ts` | Géométrie | Mercator, `zoomFactor`, `dms`, `exportSpec` (A4, paysage, grand format borné) ; géométrie des 12 gabarits en portrait et paysage, de l'illustration et des 5 compositions Carte + illustration ; `layout-oracle.test.ts` (1 134 cas, égalité stricte), `layout-expr.test.ts`, `layout-registry.test.ts`, `layout-trial.test.ts` (gabarits déclaratifs, #140) |
| `node/illus.test.ts`, `route.test.ts`, `wiki.test.ts` | Contenus | Qualité d'impression, placement, retouches, prompts et pistes ; prompt d'itinéraire, `extractGpx`, contrôle de vraisemblance ; pistes Wikipédia (réponse validée, classement) |
| `node/prefs.test.ts`, `cms.test.ts`, `order-text.test.ts`, `encode.test.ts` | Socle | Reprise des préférences `cms3.*` (l'effacement est fait par `src/storage/migrate.ts`, parcours 9) ; bus, version, mesures de performance ; ordre des lignes, dates, noms de fichier ; PNG avec `pHYs` et PDF d'une page |
| `node/guards.test.ts`, `site.test.ts` | Garde-fous | Règle des couches dans les plafonds de `layers.max` ; budgets de poids (démarrage ≤ 185 Ko compressés, page + script + feuille ≤ 520 Ko bruts, section Illustration absente du démarrage…) ; aucun script ni style en ligne, CSP sans `unsafe-*` et limitée aux hôtes prévus ; liste `APP` de `sw.js` complète, version identique à celle de la page, manifeste |
| `browser/references.test.ts` | Rendu | 57 affiches identiques aux références, au pixel près |
| `node/catalog.test.ts` | Catalogue | Thèmes complets et valides ; réglages des 13 ambiances tous reconnus |
| `browser/dialogs.test.ts`, `dom.test.ts` | Navigateur | Fenêtres modales (focus, Échap), écran d'attente, accord préalable ; `h`, sélecteurs, état, messages, chargement de script |
| `e2e/01` à `10`, `e2e/transverse-csp.spec.ts` | Parcours | Voir § 9.1 |

Ce que la pyramide ne vérifie plus par elle-même (accessibilité, ergonomie mobile, géocodeur, moteur Vectoriel GPU, bords des gestes…) est listé dans `docs/portage-tests-python.md`.

### 9.3. Validations sur appareil réel

Validées sur l'URL GitHub Pages :

| Élément | Référence |
| :--- | :--- |
| MapLibre avec les vraies tuiles OpenFreeMap (aperçu, déplacement et zoom, export, rendu Souvenir) | [#5](https://github.com/thiryyan/city-map-studio/issues/5) |
| Diagnostic réel (MapLibre, OpenFreeMap, Nominatim), sur mobile | [#4](https://github.com/thiryyan/city-map-studio/issues/4) |
| Téléchargement sur iOS Safari et Chrome Android (bouton, partage natif, appui long, 2480 × 3508 et 300 DPI conservés) | [#7](https://github.com/thiryyan/city-map-studio/issues/7) |

Restent à valider (⏳), faute de pouvoir les automatiser :

| Domaine | Validation à mener |
| :--- | :--- |
| Rendu réel | Deux lieux, aperçu au mur, pistes artistiques, Carte + illustration et pertinence des pistes avec les vraies tuiles OpenFreeMap ; mêmes mesures de fluidité sur un téléphone réel et sur un vrai extrait OSM. |
| Impression | Export A3 et 50 × 70 sur un iPhone réel ; PDF chez un imprimeur ; dorure et riso imprimés ; marges réelles d'une imprimante de bureau ; A4 d'une illustration. |
| Gestes tactiles (iOS Safari, Chrome Android) | Panneau coulissant, Lecture et Modification (« Que déplacer ? », pincement de l'illustration), appui long de la comparaison, glisser des textes, du médaillon et de la vignette, bouton retour de l'affiche seule, collage et glisser-déposer d'une illustration (demande d'autorisation). |
| Fonctions natives | Géolocalisation et calendrier natif sur iOS et Android ; diagnostic réel sur ordinateur. |
| Stockage | Quota de Safari iOS (Mes affiches, téléchargement des fichiers) ; effacement réel des illustrations par Safari après 7 jours ; quota en navigation privée. |
| Lecteurs d'écran | VoiceOver (iOS) et TalkBack (Android). |
| Application installée | Installation, hors ligne et mise à jour après un vrai déploiement, Chrome Android et ordinateur, iOS ([#65](https://github.com/thiryyan/city-map-studio/issues/65)). |
| Prompt | À éprouver sur ChatGPT et Gemini avec d'autres villes. |
| Aperçu des liens | `https://thiryyan.github.io/city-map-studio/icons/og-image.jpg` suppose la publication à cette adresse ; à adapter en cas de domaine personnalisé. |

### 9.4. Références d'image (#117, #118, #120)

Entre deux portes, aucune validation manuelle : chaque pull request recompose les 57 affiches de `tests/browser/references.test.ts` et les compare, au pixel près, aux références versionnées (`tests/browser/refs/*.png`), dans l'image Docker de Playwright fixée par la CI. Deux régimes : une refonte reste identique au pixel près ; un changement visuel voulu est déclaré dans la pull request, avec les images régénérées dans la même image Docker et relues.
