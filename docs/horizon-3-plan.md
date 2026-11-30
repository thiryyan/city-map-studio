# Horizon 3 — analyse, plan et brouillons d'issues

> Brouillon du 30/11/2026, **non commité, aucune issue créée**. Sources : revue « City Map Studio — Revue complète UX & Architecture » (rev. 161, 27–29/11), issues #124 à #137, code de `main` (b106122, version 2.1.0).

---

## 1. Bilan : Horizon 2 livré face à la revue

### 1.1 Ce que la revue demandait et ce qui est fait

| Attendu de la revue (H2) | État au 30/11 | Preuve |
| --- | --- | --- |
| PosterDoc v2, une affiche par enregistrement, historique par affiche | Fait | #125, PR #128 |
| Quatre étapes en Preact, inspecteur contextuel, journal d'emprises | Fait | #126, PR #129 |
| Variantes (grille mixte 3 + 6, rendu progressif, `mlReuse`) | Fait | #127, PR #133 |
| Parcours Express | Fait | #127 |
| Séries (modèle, magasin, export affiche par affiche, ZIP) | Fait | #127 |
| Porte 3 : budgets sur l'Appareil S2x | Fait : grille 1,5 s, 1ʳᵉ vignette 341 ms, Série 829 ms, A4 500 ms, 10 × 15 409 ms, réglage 318 ms, geste 17 ms | Commentaire #124 |
| Porte 3 : parcours complet sur téléphone | Fait | Commentaire #124 |
| Version 2.1.0, copie `legacy` effacée | Fait (base IndexedDB v4) | PR #137 |

### 1.2 Écarts et dettes à solder avant ou pendant l'Horizon 3

| # | Écart constaté | Conséquence | Proposition |
| --- | --- | --- | --- |
| E1 | Budgets de poids relevés sans décision du propriétaire : démarrage compressé **185 Ko** (#135), total brut **520 Ko** (lot 3), au lieu de 165 / 460 décidés le 29/11 | L'Horizon 3 ajoute du code (QR, prompt, gabarits) : sans plafond arrêté, la dérive continue | Décider le plafond ; charger à la demande Illustration (50–60 Ko brut), QR et « Décrire en mots » |
| E2 | Issues ouvertes mais déjà traitées : #16 (historique, fermé par H2 lot 1), #46 (Wikipédia, e262cb5), #85 (GPX par IA, e262cb5), #131 (Modifier compact, PR #133) | Tableau de bord faux | Fermer avec un commentaire de renvoi |
| E3 | #132 (CSS par composant) toujours ouvert ; aucun test visuel du panneau | Les lots 2 et 3 de l'H3 ajoutent de l'interface sans filet | Faire au moins l'étape « captures du panneau » au début de l'H3 |
| E4 | Revue non mise à jour depuis le 29/11 : « Avancement », « Écarts ouverts », lot 2 « en brouillon » | La revue n'est plus la référence | Mettre à jour la revue en ouverture de l'H3 (section Horizon 3) |
| E5 | Écart lot 3 non tranché : « 9 vignettes ≤ 500 ms dans le Chromium de test » remplacé par ≤ 2,5 s | Critère flou | Entériner le critère CI ≤ 2,5 s ; la 1ʳᵉ vignette ≤ 0,5 s reste mesurée sur l'appareil |
| E6 | Le gabarit est dispersé : 18 cas dans `src/render/layout.ts`, 10 branches dans `src/render/poster.ts`, et des cas particuliers dans `presets.ts` (Deux lieux, Ciel), `changes.ts`, `step-story.tsx`, `variants.ts`, `order.ts` | Ajouter un gabarit touche 6 à 8 fichiers | C'est l'objet du lot « Gabarits déclaratifs » |
| E7 | Historique d'une Série remis à zéro à chaque changement d'affiche (#127) | Annuler ne traverse pas les affiches d'une Série | Hors H3 sauf demande |

### 1.3 Ce que la revue fixe pour l'Horizon 3

- **Gabarits déclaratifs** (technique) : un gabarit = un fichier de zones ; identité au pixel près, un gabarit à la fois, références à chaque étape ; textes en code.
- **Son et code** (P1) : code QR discret vers une chanson, une vidéo, un message ; généré dans la page, bibliothèque libre.
- **Texte en langue naturelle** (P1) : « Plus chaleureuse, style années 50 » → prompt suggéré, réponse JSON collée, validée par le schéma PosterDoc, annulable.
- Règles inchangées : 3 lots au plus, une PR par lot, CI verte, validation sur téléphone à la porte, aucun serveur, IA externe par prompt et collage, 57 références identiques sauf évolution visuelle déclarée.

---

## 2. Plan proposé

### 2.1 Ordre des lots (recommandé)

1. **Lot 1 — Gabarits déclaratifs** : refonte sans changement visible ; prépare l'emplacement du code QR dans chaque gabarit et le vocabulaire des gabarits pour le prompt.
2. **Lot 2 — Son et code (QR)** : évolution visuelle déclarée ; s'appuie sur les zones du lot 1.
3. **Lot 3 — Décrire en mots (prompt → JSON)** : réutilise le catalogue des gabarits (lot 1), le QR (champ décrit au lot 2) et la grille des Variantes pour montrer les propositions.

Hors lots : une issue « Ouverture de l'Horizon 3 » (ménage E1 à E5) et #132 (CSS), comme #131 / #132 à l'H2.

Versions : lot 1 `2.2.0-alpha.1`, lot 2 `alpha.2`, lot 3 `alpha.3`, porte 4 `2.2.0`.

### 2.2 Dépendances

```
Ouverture H3 (ménage, budgets, captures du panneau)
        │
        ▼
Lot 1 Gabarits déclaratifs ──► Lot 2 Code QR ──► Lot 3 Décrire en mots
   (zones, capacités)            (zone qr)         (catalogue + validation)
                                                    + grille des Variantes (H2)
```

### 2.3 Risques

| Risque | Parade |
| --- | --- |
| Écart d'un pixel en passant aux zones (ordre des calculs flottants) | Évaluer les expressions dans l'ordre écrit ; ancien `geom()` gardé comme oracle Node le temps du lot ; un gabarit par commit |
| QR illisible une fois imprimé (trop petit, contraste faible, papier texturé) | Taille minimale par format, contraste imposé, papier et effets désactivés sous le QR, test de décodage automatique et scan réel à la porte |
| Réponse d'IA invalide, bavarde ou hostile | Extraction du premier bloc JSON, liste blanche des chemins, validation stricte (refus listé, pas de correction silencieuse), taille ≤ 20 Ko, aperçu avant application, une étape d'historique |
| Budgets de poids | Modules QR et « Décrire en mots » chargés à la demande |
| Lien du QR mort dans 10 ans | Avertissement dans l'interface ; option « message » encodé en texte, sans lien |

---

## 3. Brouillons d'issues

Conventions : titres et corps en français, Conventional Commits, numéros réels à attribuer à la création.

---

### Issue A — Horizon 3 : gabarits déclaratifs, code QR et « Décrire en mots » (épopée)

Troisième horizon, après la porte 3 (#124, version 2.1.0). Référence : revue UX & Architecture (Capacités à venir, Composants, Feuille de route).

**Objectif pour l'utilisateur**

1. Ajouter à son affiche un **code QR discret** vers une chanson, une vidéo ou un message, généré dans la page.
2. **Décrire en mots** l'allure voulue (« plus chaleureuse, style années 50 ») : l'application rédige le prompt, l'utilisateur colle la réponse de son IA, voit ce qui change et l'adopte ou l'annule.
3. Sans le voir : des **gabarits décrits par des données**, pour ajouter ou corriger un gabarit dans un seul fichier.

**Lots**

| Lot | Issue | Visible |
| --- | --- | --- |
| 1. Gabarits déclaratifs | B | Non (identité au pixel) |
| 2. Son et code (QR) | C | Oui |
| 3. Décrire en mots | D | Oui |

Hors lots : E (ouverture, ménage), #132 (CSS par composant).

**Règles communes** : celles de #124 (rendu au pixel près, une référence par chemin de code, garde-fous `layers.max` à zéro, nommage, un seul relevé à la porte, aucun serveur, IA externe par prompt et collage) ; modules nouveaux chargés à la demande s'ils ne servent pas au premier affichage.

**Porte 4**

- [ ] Trois lots fusionnés, CI verte, 57 références identiques + nouvelles références déclarées et relues.
- [ ] Budgets tenus sur l'Appareil S2x (ceux de la porte 3, plus : QR visible ≤ 0,4 s après saisie ; application d'une réponse collée ≤ 0,4 s).
- [ ] Poids : plafonds arrêtés dans E tenus.
- [ ] Parcours complet sur téléphone, dont : QR ajouté, export 10 × 15 et A4 imprimés, **scannés par un autre téléphone** ; une description en mots traitée par deux IA (à préciser).
- [ ] Version `2.2.0`, étiquette posée par la CI.

**Hors périmètre** : Histoires, Chronologie (H4, P2) ; avant / après (H4, P3) ; tout ce que la revue écarte (IA intégrée, assistant conversationnel, service, PDF vectoriel, SVG, impression commandée).

---

### Issue B — Lot 1 (H3) : gabarits déclaratifs

Prérequis : E faite. Une PR, `2.2.0-alpha.1`. **Aucun pixel ne change.**

**Constat.** Un gabarit est aujourd'hui dispersé : `geom()` (`src/render/layout.ts`, 11 gabarits × 2 orientations + 5 compositions Carte + illustration), 10 branches `lay===…` dans `src/render/poster.ts` (cadre, contour, Lettres, Polaroid, Ciel, Deux lieux, pied Souvenir), règles d'état dans `setLayout` (`src/features/presets.ts`), affichage conditionnel (`updateLayoutUI`, `step-story.tsx`, `changes.ts`), choix des Variantes (`variants.ts` : « même proportion », exclusion de Deux lieux et Ciel).

**Cible.** Un gabarit = un fichier `src/content/layouts/<id>.ts` (couche `content`, données pures) :

```ts
export const medallion: LayoutDef = {
  id: 'medallion', label: 'Médaillon',
  portrait:  { map: {x: 'center', y: 'm + 0.075U', w: 'W - 2m - 0.12U', h: 'w', shape: 'circle'}, text: {below: 'map', gap: '0.02U'} },
  landscape: { map: {x: 'm + 0.03U', y: 'center', w: 'H - 2m - 0.06U', h: 'w', shape: 'circle'}, text: {column: 'right'} },
  traits: { ring: true, rows: 'cartouche', dedicationTakesFromMap: false, needsPlace2: false, needsSky: false, variantFamily: 'framed-square' },
  qr: ['bottom-right', 'bottom-left'],   // emplacements permis (lot 2)
};
```

- Expressions en chaînes compilées une fois (`U`, `W`, `H`, `m`, `w`, `h`, nombres, `+ - * /`, parenthèses), **évaluées dans l'ordre écrit** pour garder les arrondis de `geom()` ; ou forme typée équivalente (voir question Q4).
- `geom()` devient un interpréteur générique ; `poster.ts` lit `traits` au lieu de tester le nom.
- `LAYOUTS` (config.ts) et le `picklist` du schéma sont **déduits** du registre des gabarits.
- `setLayout`, `updateLayoutUI`, `variants.ts`, `order.ts` lisent `traits` (`needsPlace2`, `needsSky`, `ring`, `variantFamily`).

**Activités** (un commit par étape, références à chaque envoi)

- [ ] Oracle : test Node qui fige la sortie de l'actuel `geom()` pour 11 gabarits × 2 orientations × 5 formats × 3 marges × 3 retours de dédicace (≈ 990 cas), égalité stricte.
- [ ] Type `LayoutDef`, compilateur et évaluateur d'expressions (pur, testé, refus des identifiants inconnus).
- [ ] Migration gabarit par gabarit (Souvenir en premier, Deux lieux et Ciel en dernier) ; oracle et 57 références verts à chaque commit.
- [ ] Compositions Carte + illustration (`medallion`, `vignette`, `stacked`, `side-by-side`, `fade`) : même modèle, si retenu (Q5).
- [ ] `poster.ts` : branches remplacées par `traits` ; `presets.ts`, `changes.ts`, `step-story.tsx`, `variants.ts`, `order.ts` idem.
- [ ] Retrait de l'ancien `geom()` et de l'oracle une fois tout migré (l'oracle devient un instantané `geom` → JSON).
- [ ] Journal d'emprises inchangé ; un test vérifie qu'il est identique avant / après pour chaque gabarit.
- [ ] Dossier technique § 4.1 réécrit (« ajouter un gabarit en un fichier ») ; CONTRIBUTING.

**Critères de fusion**

- [ ] 57 références identiques (CI Docker), oracle Node vert sur tous les cas.
- [ ] `grep "layout==='\|lay==='"` hors de `src/content/layouts/` : zéro.
- [ ] Ajouter un gabarit d'essai (test seulement) ne demande qu'un fichier et une ligne de registre.
- [ ] Poids du script : + 3 Ko compressé au plus.

---

### Issue C — Lot 2 (H3) : Son et code, un code QR sur l'affiche

Prérequis : lot 1. Une PR, `2.2.0-alpha.2`. **Évolution visuelle déclarée** : nouvelles références, les 57 existantes inchangées.

**Pour l'utilisateur.** Dans L'histoire, section repliable « Son et souvenir » : coller un lien (chanson, vidéo, album photo) ou écrire un court message ; un code QR apparaît, discret, à un emplacement permis par le gabarit ; légende facultative (« Scannez pour écouter notre chanson »).

**Modèle** (PosterDoc v2, champ optionnel avec défaut, aucune migration)

```ts
qr: { content: '', kind: 'url' | 'text', caption: '', pos: 'auto' | 'bottom-right' | …, size: 100 /* % du minimum */, color: 'auto' | '#rrggbb' }
```

- `url` : `https:` seulement, ≤ 300 caractères ; `text` : ≤ 300 caractères (si retenu, Q7).
- Rien n'est appelé sur le réseau ; le lien est inclus dans le lien partagé et le fichier de configuration.

**Génération et rendu**

- Encodeur : bibliothèque libre et sans dépendance, vendue dans `lib/` ou `src/render/vendor/` (proposition : *QR Code generator* de Project Nayuki, MIT, TypeScript ; alternative `qrcode-generator`, MIT) ; correction d'erreur M (Q si légende).
- Dessin dans `src/render/poster-qr.ts` : modules en rectangles pleins, alignés sur la grille des pixels à l'export, marge de 4 modules couleur papier ; aucun effet, papier ni dorure sous le code ; contraste ≥ 4,5:1 imposé (couleur du texte du thème, repli noir).
- Taille minimale : côté ≥ 20 mm en 10 × 15 et en A4 (module ≥ 0,5 mm) ; la taille ne descend jamais en dessous.
- Emplacements : `qr` du gabarit (lot 1) ; `auto` = premier emplacement libre ; entrée `qr` dans le journal d'emprises (l'inspecteur ouvre « Son et souvenir »).
- Module chargé à la demande (affiche avec QR ou section ouverte).

**Activités**

- [ ] Schéma, défauts, validation (Node).
- [ ] Encodeur vendu, licence ajoutée au README et à `lib/`.
- [ ] Rendu, taille minimale, contraste, emplacements par gabarit, Carte / Illustration / Carte + illustration.
- [ ] Interface (Preact) : champ, type (lien / message), légende, position, aperçu ; indicateur « lisible à l'impression » par format.
- [ ] Variantes : le QR est conservé tel quel ; Séries : selon Q8.
- [ ] Tests : Node (validation, matrice), **décodage automatique** de l'export A4 et 10 × 15 en navigateur (décodeur libre en dépendance de développement, ex. `jsqr`, Apache-2.0) ; références : 1 par chemin de code (Carte, Illustration, Carte + illustration) ; parcours Playwright 16 « Son et souvenir ».
- [ ] Guide utilisateur, dossier technique.

**Critères de fusion**

- [ ] Les exports A4 et 10 × 15 se décodent automatiquement en CI, pour chaque type d'affiche.
- [ ] 57 références identiques, nouvelles références relues dans la PR.
- [ ] Poids : démarrage inchangé (module à la demande).
- [ ] À la porte : scan réel d'un tirage 10 × 15 et A4.

---

### Issue D — Lot 3 (H3) : Décrire en mots (prompt suggéré, réponse JSON collée)

Prérequis : lots 1 et 2. Une PR, `2.2.0-alpha.3`.

**Pour l'utilisateur.** Dans L'allure, section « Décrire en mots » : il écrit ce qu'il veut (« plus chaleureuse, style années 50 ») ; l'application rédige le prompt (Copier) ; il le colle dans son IA, copie la réponse, la colle (Coller la réponse) ; il voit **ce qui va changer** (liste et vignette avant / après), puis Adopter (une étape d'historique) ou Abandonner.

**Prompt** (`src/features/describe-prompt.ts`, pur)

- Contient : la demande, l'état utile de l'affiche (style compact, type d'affiche, format), le **vocabulaire permis** tiré du catalogue (thèmes, polices, duos, gabarits du lot 1, papiers, effets, repères, ambiances, couleurs en `#rrggbb`, bornes numériques), le contrat de sortie (un seul bloc JSON `{"explanation": "...", "changes": {…}}` ou jusqu'à 3 propositions selon Q10), la langue (FR / EN).
- ≤ 6 Ko ; instantané Node du prompt.

**Lecture de la réponse** (`src/features/describe-parse.ts`, pur)

- Extraction du premier objet JSON (blocs ```json, texte autour, guillemets typographiques) ; ≤ 20 Ko.
- Liste blanche des chemins (Q9) ; refus de `__proto__`, `constructor`, clés inconnues.
- Validation **stricte** par les sous-schémas Valibot de PosterDoc : chaque valeur refusée est listée (« police "Comic" inconnue : ignorée »), jamais corrigée en silence.
- Résultat : correctif `Partial<PosterDoc>` + rapport ; application par le même chemin que `adoptVariant` (une étape d'historique, `setLayout` si gabarit).

**Activités**

- [ ] Prompt, lecture, rapport (Node, ≥ 30 réponses de test : propres, bavardes, tronquées, hostiles, hors vocabulaire).
- [ ] Réponses réelles de ChatGPT, Gemini, Claude, Le Chat sur 5 demandes types, gardées en fixtures (`tests/fixtures/describe/`).
- [ ] Interface : saisie, Copier le prompt, Coller la réponse (presse-papiers au toucher, comme GPX et image), rapport, aperçu avant / après, Adopter / Abandonner ; propositions multiples rendues par la grille des Variantes si retenu.
- [ ] Parcours Express : entrée « Décrire en mots » facultative (Q11).
- [ ] Module chargé à la demande.
- [ ] Parcours Playwright 17 ; guide utilisateur ; dossier technique.

**Critères de fusion**

- [ ] Aucune réponse de test ne modifie un champ hors liste blanche ; aucune exception non gérée.
- [ ] Adopter puis Annuler rend l'affiche identique (égalité du document).
- [ ] Application ≤ 0,4 s sur l'Appareil S2x (porte).

---

### Issue E — Ouverture de l'Horizon 3 : ménage d'après la porte 3

Hors lots, avant le lot 1.

- [ ] Décision sur les budgets de poids (E1) et inscription dans `tests/node/site.test.ts`, la revue et le dossier technique.
- [ ] Section Illustration chargée à la demande, si retenu (gain 50–60 Ko brut au démarrage).
- [ ] Fermer #16, #46, #85, #131 avec renvoi au commit ou à la PR (E2).
- [ ] Critère « 9 vignettes » entériné à ≤ 2,5 s en CI (E5).
- [ ] Captures Playwright du panneau (étape 1 de #132) : filet pour les lots 2 et 3.
- [ ] Revue : Horizon 2 marqué fait (porte 3 franchie, 2.1.0), écarts ouverts soldés, section Horizon 3 avec ces lots et les décisions ci-dessous.

---

## 4. Questions au propriétaire

Voir la réponse dans la conversation (mêmes numéros).
