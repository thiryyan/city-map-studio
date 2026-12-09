# City Map Studio

Atelier web de création d'affiches cartographiques souvenir : tracé minimaliste des rues et des cours d'eau, repère discret sur le lieu d'une rencontre, export PNG ou PDF aux formats d'impression usuels, en haute résolution.

- **100 % open source** : MapLibre GL JS, tuiles OpenFreeMap, Nominatim, polices SIL OFL auto-hébergées. Aucune clé API, aucun appel à Google.
- **Deux moteurs** : Vectoriel GPU (par défaut) et Fichier (hors ligne, tracé vectoriel au détail maximal : `.osm`, JSON OSM, GeoJSON). **Cartes hors ligne** : une zone se garde sur l'appareil en objets (GeoJSON) et/ou en tuiles (PMTiles), se télécharge, se recharge.
- **Une mise en page à son goût** : gabarits en portrait ou paysage, thèmes et ambiances prêts à l'emploi, palette tirée d'une photo, repères, polices, papiers et plis de carte dépliée.
- **Effets artistiques** : lueur, lignes d'eau gravées, motifs (eau hachurée, bâtiments pointillés, parcs hachurés), surimpression riso, trait crayon ; halo du souvenir et quartier en relief autour du lieu ; dorure ; échelle, rose des vents et graduations.
- **Affiche illustrée** : un mode Illustration pour une affiche de voyage façon vintage, et un mode Carte + illustration (carte en médaillon sur l'illustration, ou illustration en vignette sur la carte). L'application rédige le prompt à coller dans votre IA, puis importe l'image obtenue, la cadre, la retouche (filtre vintage, grain) et pose un grand titre ; indicateur de qualité d'impression par format.
- **Plus que la carte** : chronologie de plusieurs lieux datés, numérotés et reliés, itinéraire GPX, carte du ciel du jour J (Lune en phase, planètes, Voie lactée), aperçu au mur, lumière sur l'affiche (mur noir, eau, lumières de la ville, ambiance nuit ou jour), vidéo en boucle MP4, partage par lien et lien Présentoir pour offrir l'affiche.
- **Du premier geste à la série** : parcours Express guidé, Histoires (une occasion préremplit textes et ambiance), Variantes, « Décrire en mots » (l'IA reste la vôtre), Mes recettes (allures à réutiliser, partageables par lien ou fichier), code QR et onde sonore tirée d'un MP3, tracé d'itinéraire à la main, Séries d'affiches au style commun, écriture directe sur l'affiche, palette de commandes (Ctrl + K) pour retrouver un réglage.
- **Mes affiches** : affiches enregistrées dans le navigateur (avec vignette) : Enregistrer, Enregistrer sous, mise à jour d'une affiche existante, corbeille de 30 jours ; fichier d'affiche (export de l'affiche ouverte, d'une sélection ou de tout, import avec choix Remplacer / Garder les deux / Ignorer) à garder ou à ouvrir sur un autre appareil ; Ctrl + S.
- **Simple à développer** : HTML, CSS et TypeScript (`index.html`, `css/`, `src/`), interface en Preact (signals) ; le site publié est construit par `npm run build` (un script et une feuille minifiés), pensé d'abord pour le mobile ; interface en quatre apparences (Sombre, Clair, Papier, Minuit).
- **Sûre, accessible, hors ligne** : politique de sécurité du contenu stricte, liens partagés validés, fenêtres et commandes accessibles au clavier ; installable, et utilisable sans réseau après une première visite (moteur Fichier).

## Utilisation
Ouvrir la version publiée sur GitHub Pages, ou construire et servir le site localement. La version courante est publiée à l'adresse habituelle ; la version d'origine reste accessible sous `/classique/` (ses affiches y sont gardées), et chaque pull request est publiée sous `/pr-N/` (dossier technique, « Publication et versions »).

```bash
npm ci && npm run dev   # construit dist/ puis le sert : http://localhost:8000
```
Les sources (modules ES en TypeScript) passent par le build : `dist/` se sert en http(s) ; `file://` n'est pas pris en charge.

## Tests
Une pyramide en TypeScript (Vitest sous Node et en navigateur, Playwright), sans Python :
```bash
npm test               # types, construction, Vitest (avec couverture), parcours mobiles Playwright
npm run test:refs:docker  # régénère les affiches de référence (image Docker de la CI) après un changement visuel voulu
```
Le détail (niveaux, oracles, CI, flux d'une évolution, validation sur appareil) est dans la [stratégie de test et plan d'IVV](docs/strategie-tests-ivv.md).

## Documentation
- [Guide de l'utilisateur](USER_GUIDE.md) : toutes les fonctions, leurs options et des astuces.
- [Dossier technique](docs/dossier-technique.md) : baseline de référence : exigences, architecture, modèle de données, rendu, export, budgets.
- [Stratégie de test et plan d'IVV](docs/strategie-tests-ivv.md) : tests, CI, processus d'une évolution, validation.
- [Issues](https://github.com/thiryyan/city-map-studio/issues) : évolutions prévues et validations à mener.
- [Contribuer](CONTRIBUTING.md) : règles de développement, conventions et commandes de test.

## Licences
- Code de l'application : [MIT](LICENSE) © Contributeurs de City Map Studio.
- MapLibre GL JS (`lib/`) : BSD-3-Clause (`lib/LICENSE-maplibre-gl.txt`).
- Code QR : encodeur *QR Code generator* © Project Nayuki, MIT (`src/render/qrcodegen.ts`, copie dont l'en-tête de licence est conservé) ; « QR Code » est une marque de DENSO WAVE. Décodeur de test en dépendance de développement : voir `package.json`.
- Données : © contributeurs OpenStreetMap, licence ODbL.
- Schéma des tuiles vectorielles : © OpenMapTiles, CC-BY 4.0 (tuiles servies par OpenFreeMap).
- Polices (`lib/fonts/`) : SIL Open Font License 1.1, auto-hébergées (`OFL.txt` dans chaque dossier). Aucun appel à Google Fonts.
- Données du ciel (`lib/sky/`) : d3-celestial © Olaf Frohn, BSD-3-Clause (`lib/sky/LICENSE-d3-celestial.txt`), compilées depuis XHIP et les tracés de l'UAI ; Voie lactée d'après `mw.json` du même projet.

Les affiches produites doivent porter l'attribution « © contributeurs OpenStreetMap », complétée de « OpenFreeMap © OpenMapTiles » avec le moteur Vectoriel GPU. L'application l'ajoute par défaut.
