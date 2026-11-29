# Retrait des tests Python (#120, lot 3)

Table fichier par fichier : ce que chacun des 66 fichiers de `tests/*.py` devient. À relire avant fusion : la colonne **Statut** dit
ce qui garde une vérification automatique et ce qui n'en a plus.

- **Porté** : une vérification équivalente existe dans la nouvelle pyramide.
- **Partiel** : l'essentiel du parcours est couvert ; le détail cité ne l'est plus.
- **Retiré** : plus de vérification automatique (raison donnée) ; proposé en suite du lot, à ouvrir en issue si le comportement compte.
- **Outil** : script d'appui, pas un test.

Nouvelle pyramide : `tests/node` (Vitest sous Node), `tests/browser` (Vitest en Chromium, rendu), `tests/e2e` (Playwright TS, dix parcours
mobiles et un garde-fou CSP, sur `dist/`).

| Fichier Python | Statut | Équivalent ou raison |
| --- | --- | --- |
| `unit.py`, `tests/unit/*.mjs` | Porté | `tests/node/*.test.ts` (imports directs des sources, plus de contexte `node:vm`) |
| `typecheck.py` | Porté | `npm run typecheck` (étape de la CI) |
| `layers.py`, `layers.max` | Porté | `tests/node/guards.test.ts`, `tests/node/layers.max` |
| `poids.py` | Porté | `tests/node/site.test.ts` (budgets de poids) |
| `csp.py` | Porté | `tests/node/site.test.ts` (structure, CSP) et `tests/e2e/transverse-csp.spec.ts` (aucune violation à l'exécution) |
| `pwa.py` | Porté | `tests/node/site.test.ts` (liste `APP`, manifeste, version) et parcours 10 (service worker, mise à jour, hors ligne) |
| `offline.py` | Partiel | parcours 10 (hors ligne, export) ; l'aperçu intégré dans une iframe et le diagnostic hors ligne ne sont plus testés |
| `references.py` | Porté | `tests/browser/references.test.ts` (89 affiches, empreinte pleine taille et PNG demi-taille), `matrix.test.ts` (11 gabarits × 16 thèmes) |
| `worker.py` | Partiel | parcours 7 (export par le Worker : PNG, PDF, dimensions, résolution) ; le repli sans Worker, l'absence de tâche > 50 ms et le transfert des bitmaps ne sont plus testés |
| `formats.py` | Partiel | parcours 7 (A4, 10 × 15, PNG, PDF) + `encode.test.ts` ; A3, 50 × 70 cm et les orientations ne sont plus exportés en test (leurs dimensions restent dans `geo.test.ts`) |
| `welcome.py`, `consent.py` | Porté | parcours 1 |
| `geocoder.py` | Partiel | parcours 2 (recherche, résultat, repère) ; limites de débit, 429/503, délais, cache et diagnostic réseau ne sont plus testés |
| `gestures.py` | Partiel | parcours 2 (Lecture, Modification, glisser, molette, poser le repère) et 5 (glisser, pincer l'image) ; « Que déplacer ? », double toucher, bordures, textes déplaçables ne sont plus testés |
| `flow.py` | Partiel | parcours 5 (onglets par type d'affiche, conservation) ; l'Essentiel de Style en deux écrans à 360 px n'est plus testé |
| `design.py`, `compare.py` | Partiel | parcours 3 (ambiance, thème, police, annuler) ; catégories de thèmes, gabarits et comparer avant/après ne sont plus testés |
| `texts.py`, `textsize.py`, `textstab.py`, `dedication.py` | Partiel | parcours 4 (saisie, lignes, taille, date) ; retour à la ligne de la dédicace, ordre des lignes, organisation de l'onglet ne sont plus testés |
| `textdeco.py`, `textfoot.py`, `illustext.py`, `maptext.py` | Partiel | parcours 4 (plaque du titre) et `layout.test.ts` ; positions libres, gabarits du bas, loupe, mêmes réglages dans les trois types ne sont plus testés |
| `illus.py`, `illusmix.py` | Partiel | parcours 5 (prompt, import, qualité, cadrage, Carte + illustration) + `illus.test.ts` ; chaque composition (Médaillon, Vignette, Côte à côte, Fondu) est couverte par les affiches de référence, pas par un parcours |
| `illuspaste.py` | Retiré | collage depuis le presse-papiers : navigateur simulé (`navigator.clipboard`), peu fiable à porter ; l'import par fichier est testé |
| `illustore.py` | Partiel | parcours 5 (image conservée après rechargement) ; quota, effacement par le navigateur, message « image manquante » ne sont plus testés (#67) |
| `routeai.py` | Porté | parcours 6 + `route.test.ts` (prompt, `extractGpx`, vraisemblance) |
| `saves.py` | Partiel | parcours 8 (enregistrer, restaurer, supprimer en deux temps, sauvegarde complète, partage) ; Ctrl + S, import de configuration et de sauvegarde, fichiers malformés ne sont plus testés |
| `history.py` | Porté | parcours 9 (annuler / rétablir après rechargement, migration unique des données `cms3.*`) |
| `storage.py` | Retiré | stockage séparé de la version classique : la version classique est figée (ni tests ni compatibilité) ; les préférences sont couvertes par `prefs.test.ts` |
| `parity.py` | Retiré | contrôle de parité avec la version classique figée : sans objet |
| `reset.py` | Retiré | « Tout réinitialiser » : plus de test (la remise à zéro de l'état passe par `replaceState`, testé dans `store.test.ts`) |
| `mesures.py`, `perf.py` | Partiel | `cms.test.ts` (module de mesures) ; les budgets sont tenus au relevé sur l'Appareil S2x (porte 2), plus par une mesure automatique sur machine de CI |
| `a11y.py`, `keyboard.py`, `contrast.py`, `sliderguard.py`, `ux.py`, `mobile.py` | Retiré | accessibilité (clavier, ARIA, contrastes WCAG 2.2), curseurs protégés au toucher, ergonomie mobile : à porter en suite (axe-core sous Playwright est le candidat) |
| `security.py`, `attribution.py`, `fonts.py` | Partiel | CSP : voir `csp.py` ; l'échappement de contenus hostiles, les attributions et la présence des polices ne sont plus testés (polices : références de rendu) |
| `changes.py`, `deps.py`, `safezone.py`, `coords.py` | Retiré | pastilles des onglets, réglages dépendants, zone de sécurité, saisie des coordonnées : à porter en suite |
| `art.py`, `city.py`, `vectors.py`, `run.py` | Partiel | rendu du moteur Fichier : affiches de référence ; ville réaliste (`city.json`), cache des tracés et parcours de référence ne sont plus testés |
| `maplibre.py`, `mlloader.py`, `webgl.py` | Retiré | moteur Vectoriel GPU (MapLibre, tuiles simulées, perte de contexte WebGL) : à porter en suite ; le chargement de MapLibre sous CSP est vérifié par `transverse-csp.spec.ts` |
| `wiki.py` | Partiel | `wiki.test.ts` (validation, classement) ; l'interface (accord, délais, désactivation hors ligne) n'est plus testée |
| `run_all.py`, `seed.py`, `jswait.py`, `fixture.py`, `make_formats.py` | Outil | remplacés par Vitest, Playwright et `tests/fixtures/osm.json` (versionné) |
| `make_city.py`, `make_og.py` | Outil | `icons/og-image.jpg` reste versionnée ; son générateur n'est pas porté (à réécrire en TypeScript si le rendu change) |
| `layouts.py` | Outil | captures des gabarits, hors suite : remplacées par les références PNG de `tests/browser/refs/` |

Les scripts Python de migration de l'Horizon 1 (`scripts/*.py`) sont retirés avec eux : ils ne servent plus.
