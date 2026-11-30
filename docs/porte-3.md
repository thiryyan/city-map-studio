# Porte 3 de l'Horizon 2 et ouverture de l'Horizon 3 (#124, #138, #139)

Porte 3 franchie avec la version `2.1.0` (pull request #137), magasin `legacy` supprimé. L'issue #139 solde les écarts relevés au bilan de l'Horizon 2, hors lot et sans version, avant le lot 1 de l'Horizon 3 (#140). Ce document est la copie, dans le dépôt, du contenu à porter dans l'onglet principal de la revue « City Map Studio — Revue complète UX & Architecture » (hors dépôt).

## Horizon 2 : fait

| Lot | Issue | Pull request | Résultat |
| :--- | :--- | :--- | :--- |
| 1. Document v2 et ménage | #125 | #128 | PosterDoc v2, une affiche par enregistrement, historique conservé après rechargement (ferme #16) |
| 2. Quatre étapes en Preact | #126 | #129 | L'histoire, Le lieu, L'allure, L'objet ; inspecteur contextuel |
| 3. Variantes et Séries | #127 | #133 | Galerie de Variantes, parcours Express, Séries ; mode Modifier compact (ferme #131) |
| Essais de performance | #135 | #136 | Scénario d'essais, rapport, procédure guidée |
| Porte 3 | #124 | #137 | Version 2.1.0 ; copie `legacy` effacée |

## Écarts soldés par #139

| Écart | Solde |
| :--- | :--- |
| Budgets de poids | Décision Q2 (30/11/2026) : **185 Ko compressés au démarrage, 520 Ko bruts au total**, gardés. Reportée dans `tests/node/site.test.ts`, le dossier technique (§ 6.6, § 8.4) et CONTRIBUTING. |
| Section Illustration | Chargée à la demande (`src/ui/illustration-section.ts`, build en modules ES découpés, morceau précaché hors ligne). Démarrage : 172,0 Ko compressés (178,5 avant), 484,9 Ko bruts (510,5 avant). |
| Issues à fermer | #16 (PR #128), #46 et #85 (PR #96, commit `e262cb5`), #131 (PR #133). |
| Critère « 9 vignettes » | Entériné : 2,5 s au plus en CI (parcours 13) ; la première vignette en 0,5 s reste mesurée sur l'Appareil S2x. |
| Captures du panneau | Parcours 16 (étape 1 de #132). Images de référence à produire dans l'image Docker de la CI (`npm run test:captures:docker` ou lancement manuel « refs »), puis à relire dans la pull request. |
| Revue | Onglet principal : Horizon 2 fait, écarts soldés, Horizon 3 décrit (ce document). **À reporter dans la revue elle-même**, qui n'est pas dans le dépôt. |

## Horizon 3 (#138) : décrit

Gabarits déclaratifs (#140, `2.2.0-alpha.1`), code QR vers une chanson, une vidéo ou un message (#141, `2.2.0-alpha.2`), « Décrire en mots » (#142, `2.2.0-alpha.3`) ; porte 4 en version `2.2.0`. Règle ajoutée : un module qui ne sert pas au premier affichage (Illustration, QR, « Décrire en mots ») est chargé à la demande.
