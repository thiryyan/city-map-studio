# Porte 2 de l'Horizon 1 (#117, #120)

Franchie le 29/11/2026 avec la version `2.0.0` (pull request #123). Suite : Horizon 2 (#124).

| Critère | Résultat |
| :--- | :--- |
| CI sous 10 minutes | Environ 1 min 30 s (image Docker de Playwright) |
| Couverture ≥ 80 % des lignes de `core` et `render` | `core` 94 %, `render` 86,5 % |
| Références identiques | 57 affiches, une par chemin de code, produites dans l'image Docker de la CI |
| Budgets sur l'Appareil S2x (relevé 2) | Tenus : ouverture 435 ms, réglage visible 343 ms, export A4 560 ms, 10 × 15 681 ms, geste 17 ms |
| Essai des Variantes avec la carte GPU | Une carte par thème : 3,2 s pour 9 vignettes ; carte partagée : 1,3 s (dossier technique § 7.7) |
| Parcours complet sur téléphone | Fait, sans écart (moteur Vectoriel GPU, vraies tuiles, export A4 et 10 × 15 dans le Worker) |
| Migration sur les données `cms3.*` réelles | Faite : affiche en cours et Mes affiches reprises |

## Contenu de la version `2.0.0`

- Version `2.0.0` (`package.json`) ; la CI pose l'étiquette `v2.0.0` à la publication de `main`.
- Effacement des clés `cms3.*` et de la base `cms3` après copie vérifiée dans le magasin `legacy` (`src/storage/migrate.ts`, parcours 9) ; la copie `legacy` est gardée jusqu'à `2.0.1` ; **échéance d'effacement (#126)** : la version qui suit celle du lot 3 de l'Horizon 2 (copies brutes des données d'avant le #118 et de la base v1). **Décidé par le propriétaire : lot 3 en `2.0.3`, effacement de la copie `legacy` en `2.0.4`.** *Fait en `2.1.0` (porte 3 de l'Horizon 2) : base version 4, magasin `legacy` supprimé.*
- Redirection `/nouvelle/` retirée de la publication (`.github/scripts/pages.sh`) : le dossier disparaît de `gh-pages` à la première publication de `main`.

Après la fusion : fermer #120 et #117.
