# Porte 2 de l'Horizon 1 (#117, #120)

Ce que la pull request du lot 3 prépare, et ce qui reste à faire par le propriétaire avant la version `2.0.0`.
La pull request porte la version `2.0.0-alpha.3` : la porte 2 n'est franchie qu'après les validations ci-dessous.

## Critères de fusion du lot 3 (#120)

| Critère | État | Où |
| :--- | :--- | :--- |
| CI sous 10 minutes | `npm test` : environ 45 s en local ; temps de la CI à lire dans la pull request (limite du job : 10 minutes) | `.github/workflows/tests.yml` |
| Couverture ≥ 80 % des lignes de `core` et `render` | Atteinte : `core` 94,7 %, `render` 86,5 % ; seuils appliqués par `npm run coverage` | `vitest.config.ts` |
| Références identiques | 89 affiches comparées une à une à l'application construite avant leur gel : identiques | `tests/browser/refs/` |
| Porte 2 franchie | **À faire** : liste ci-dessous | |

## À faire par le propriétaire

1. **Relevé 2** sur l'Appareil S2x : Lieu › Avancé › « Mesures de performance », ouvrir la page deux fois, coller le résultat dans la pull request. Budgets : export A4 ≤ 6 s, 10 × 15 ≤ 3 s, réglage ≤ 0,4 s, gestes ≤ 20 ms, ouverture ≤ 3 s (l'ouverture à 1,1 s du relevé 1 est à reprendre : 447 ms mesurés au lot 5).
2. **Un parcours complet** sur téléphone, sur la préversion `/pr-N/` : premier lancement, lieu, ambiance, textes, illustration, itinéraire, export A4 et 10 × 15, Mes affiches, annuler après rechargement, hors ligne.
3. **Reports du lot 1** : migration testée sur vos données `cms3.*` réelles (ouvrir la préversion dans le navigateur où la version précédente a servi : affiche en cours et Mes affiches reprises ; les clés `cms3.*` restent) ; **décision** sur l'effacement des clés `cms3.*` (partagées avec les préversions : `src/core/prefs.ts`, `src/storage/migrate.ts`).
4. **Report du lot 2** : export du moteur Vectoriel GPU (MapLibre) dans le Worker, confirmé par un parcours complet avec le réseau (accord donné, vraies tuiles) : aperçu, export A4 et 10 × 15. Ce chemin n'a pas de test automatique (les tuiles réelles ne sont pas simulées).
5. **Références d'image** : si la CI affiche des écarts au premier passage (rasteriseur du Chrome de l'image), récupérer l'artefact `captures-et-images-obtenues` (`tests/browser/refs/actual/`), comparer aux références, puis `npm run test:refs` sur la machine de référence si l'écart est de rendu seulement (le dossier technique, § 9.1, décrit la procédure).

## Quand tout est validé : passer à `2.0.0`

Un commit, hors de la pull request du lot 3 si elle est déjà fusionnée :

- `package.json` et `package-lock.json` : `version` de `2.0.0-alpha.3` à `2.0.0` (source unique ; la CI construit `2.0.0+<empreinte>` et pose l'étiquette `v2.0.0` à la publication de `main`).
- Retrait de la redirection `/nouvelle/` : dans `.github/scripts/pages.sh`, supprimer `write_redirect "$pages/nouvelle"` et le service worker de renvoi, retirer `! -name nouvelle` du nettoyage de la racine, puis `git rm` du dossier `nouvelle` sur `gh-pages` à la prochaine publication ; dossier technique § 7.5 et § 7.6 (ligne `/nouvelle/`).
- Fermer #117 (porte 2) et #120.
