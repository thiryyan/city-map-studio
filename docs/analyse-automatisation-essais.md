# Analyse : automatiser les essais de performance sur téléphone (#135)

Livrable de l'issue #135 (porte 3 de l'Horizon 2, #124 ; relevés de l'Appareil S2x, lot 3, #127). Il compare les façons d'automatiser les relevés, dit ce que chacune ne peut pas mesurer, et recommande. Ce n'est pas un engagement à tout automatiser : ce qui exige un geste réel reste en procédure guidée.

## Ce qui est mesuré, et comment

| Mesure | Budget | Nature | Rejouable par le code, dans la page ? |
|---|---|---|---|
| Ouverture jusqu'à l'aperçu | ≤ 3 s | depuis le début du chargement de la page | **Non** : il faut recharger la page |
| Réglage visible | ≤ 400 ms | changement de réglage → aperçu (ou carte GPU) redessiné | **Oui** (moteur Fichier : toujours ; GPU : avec accord et réseau). Le premier réglage d'une page est plus lent que les suivants : le scénario n'en reproduit que le régime établi |
| Geste sur la carte | ≤ 20 ms entre deux images | 95e centile de l'intervalle entre images pendant un glissement | **En partie** : événements de pointeur simulés ; ne mesure ni le toucher réel ni la rétroaction de l'écran |
| Variantes, grille de 9 vignettes | ≤ 2,5 s ; première ≤ 0,5 s | temps de calcul et de composition | **Oui** : le scénario appelle le vrai rendu de la grille |
| Série de 6 vignettes | ≤ 3 s | une carte par affiche | **Oui** : le scénario appelle le vrai rendu des vignettes |
| Exports A4 et 10 × 15 | ≤ 6 s et ≤ 3 s | du lancement au fichier prêt | **Oui** : même chemin que « Exporter » (Worker), sans télécharger de fichier |
| Mémoire, chaleur, ralentissement thermique | — | état de l'appareil entre deux passages | **Non** : se constate sur le temps des passages successifs |

## Option A — scénario dans l'application (retenue)

Un bouton « Lancer les essais » (groupe « Mesures de performance » de « À propos et dépannage ») enchaîne, sur une affiche et une Série de 6 affiches de démonstration tenues en mémoire : grille de Variantes, Série de 6 vignettes, exports A4 et 10 × 15, réglage visible, geste simulé. Trois passages par essai ; le rapport donne la médiane (jugée au budget) et le pire cas, en Markdown prêt à coller dans une issue ; les cinq derniers rapports se gardent sur l'appareil pour comparer deux relevés.

- **Avantages** : aucun matériel ni outil en plus ; tourne sur le vrai appareil, avec le vrai navigateur, depuis le site publié ; reproductible d'un relevé à l'autre (mêmes affiches de démonstration, mêmes passages) ; l'affiche de l'utilisateur n'est pas touchée (document prêté sans révision, enregistrement bloqué, rétabli à l'identique) ; rien n'est envoyé.
- **Limites** :
  1. L'ouverture ne se rejoue pas sans recharger la page, donc sans perdre le scénario : elle reste en procédure.
  2. Le moteur Vectoriel GPU et ses tuiles exigent l'accord de l'utilisateur et le réseau ; le scénario demande l'accord s'il manque, et le réseau fait varier les temps (à relever sur une connexion stable). Sans accord ni réseau, seul le moteur Fichier est essayé, et ses cartes sont celles des données importées (vides si aucune donnée n'est importée).
  3. Le geste simulé envoie des événements au code : il mesure la cadence de l'application pendant un glissement, pas le pilote tactile ni l'écran. Pour la carte GPU, MapLibre lit les événements de souris et de toucher : le scénario envoie des événements de souris, et signale l'essai « non joué » si la carte n'a pas bougé. La mesure au doigt reste dans la procédure pour recouper.
  4. Les passages s'enchaînent sur un appareil qui chauffe, avec une mémoire qui se remplit : d'où la médiane, le pire cas et l'historique, plutôt qu'une valeur unique. La liste de contrôle recommande un repos de 2 minutes puis un second rapport pour mesurer l'effet.
  5. Les polices du Worker sont préchargées avant la grille (comme à l'ouverture de l'étape L'allure) ; le premier export, lui, en paie le chargement : il se voit dans le pire cas.

## Option B — piloter à distance le Chrome du téléphone (USB, Playwright) — non retenue pour l'instant

Chrome Android expose le protocole de débogage par USB (`adb forward` vers `chrome://inspect`) ; Playwright s'y connecte (`chromium.connectOverCDP`) et peut alors recharger la page, lire les mesures, déclencher de vrais gestes tactiles (`Input.dispatchTouchEvent`) et enchaîner ouvertures à froid et scénario.

- **Avantages** : ouverture rejouable (rechargement, cache vidé, ou fermeture et ouverture de l'onglet) ; gestes tactiles réels côté navigateur ; traces de performance (Chrome DevTools Protocol) ; plusieurs relevés d'affilée sans manipulation.
- **Limites** : un poste, un câble, le débogage USB activé sur le téléphone et la version de Chrome compatible avec Playwright ; l'application installée (PWA) ne se pilote pas toujours comme un onglet ; le débogage ajoute lui-même de la charge (les temps ne sont pas ceux d'un usage normal) ; ne mesure toujours pas la chaleur ni le toucher physique de l'écran ; maintenance supplémentaire (versions d'`adb`, de Chrome, de Playwright) pour un relevé fait à chaque porte.
- **Si on le retient plus tard** : le scénario de l'option A fournit déjà le « corps » des essais ; un script Playwright n'aurait plus qu'à recharger, accorder, appeler `__cms` (en `?test`) ou cliquer sur « Lancer les essais », et lire le rapport.

## Option C — outils tiers (Lighthouse, WebPageTest, fermes d'appareils)

Mesurent le chargement de la page, pas les actions de l'utilisateur (réglage, Variantes, export) : peu utiles ici, et les fermes d'appareils exigent d'envoyer l'application à un service tiers. Écartée.

## Recommandation

1. **Garder l'option A** : le scénario dans l'application couvre les six essais réalisables par le code, produit un rapport comparable d'un relevé à l'autre et ne demande rien de plus que le téléphone.
2. **Garder en procédure guidée** ce qui exige un geste réel : ouverture à froid, geste au doigt (pour recouper le geste simulé), liste de contrôle d'un relevé complet (à cocher).
3. **Réévaluer l'option B** seulement si les relevés manuels de l'ouverture et du geste deviennent trop fréquents ou trop dispersés (plus d'un relevé par lot, ou écarts de plus de 30 % entre deux relevés du même appareil).

## Décisions de l'issue prises en compte

Budgets officiels (✓/✗) : grille de 9 vignettes ≤ 2,5 s, première vignette ≤ 0,5 s, Série de 6 vignettes ≤ 3 s, s'ajoutant à l'ouverture (≤ 3 s), au réglage visible (≤ 400 ms), aux exports (A4 ≤ 6 s, 10 × 15 ≤ 3 s) et au geste (≤ 20 ms). L'ancien « Essayer les Variantes » (porte 2) est retiré : le scénario mesure la vraie grille.

## Points laissés à la décision du propriétaire (valeurs proposées, faciles à changer)

- Rapports gardés : **5**, 30 000 caractères au plus (`HISTORY_MAX`, `HISTORY_MAX_CHARS`, `src/core/perf-report.ts`) ; stockage `cms:perf:reports` ; effaçable d'un bouton.
- Annonce avant le lancement : « environ une minute », 3 passages ; bouton Annuler à tout moment (rapport partiel).
- Ordre des cartes de la procédure : ouverture, réglage, geste, Variantes, Série, export A4, export 10 × 15 ; contenu du parcours : 12 cases (`src/ui/perf-guide.ts`).
- Budgets de poids du site relevés (démarrage compressé 175 → 185 Ko, total 500 → 520 Ko, feuille de style 40 → 42 Ko) pour le scénario, le rapport et la procédure.
- Version cible et lot : à fixer (hors Horizon 2 ?) ; parent éventuel : #124.
