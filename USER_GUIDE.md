# City Map Studio — Guide de l'utilisateur

City Map Studio est un atelier d'affiches souvenir qui fonctionne dans le navigateur. On choisit un lieu, on marque
d'un repère l'endroit d'une rencontre, d'un mariage ou d'une naissance, on écrit quelques lignes, puis on exporte
une affiche prête à imprimer : A4, A3, 50 × 70 cm ou tirage photo 10 × 15 cm, en PNG ou en PDF.

Ce guide présente toutes les fonctions de l'application, dans l'ordre où on les rencontre. Les options sont
expliquées à chaque étape, et les encadrés **Astuce** donnent des raccourcis. Les choix techniques et leur
justification sont dans le [dossier technique](docs/dossier-technique.md).

---

## Sommaire

1. [En bref](#1-en-bref)
2. [Premier lancement](#2-premier-lancement)
3. [L'écran de travail](#3-lécran-de-travail)
4. [Étape 2 · Le lieu](#4-étape-2--le-lieu)
5. [Étape 2 · Le lieu : repère, lieux multiples, itinéraire](#5-étape-2--le-lieu--repère-lieux-multiples-itinéraire)
6. [Les textes : étapes 1 et 3](#6-les-textes--étapes-1-et-3)
7. [Étape 3 · L'allure](#7-étape-3--lallure)
8. [Gabarits particuliers : Deux lieux, Ciel, Lettres, Frise](#8-gabarits-particuliers--deux-lieux-ciel-lettres-frise)
9. [Affiches illustrées](#9-affiches-illustrées)
10. [Étape 4 · L'objet](#10-étape-4--lobjet)
11. [Annuler, comparer, réinitialiser](#11-annuler-comparer-réinitialiser)
12. [Raccourcis clavier](#12-raccourcis-clavier)
13. [Vie privée, hors ligne et données conservées](#13-vie-privée-hors-ligne-et-données-conservées)
14. [Astuces](#14-astuces)
15. [Dépannage](#15-dépannage)

---

> **Comment lire les chemins de ce guide (fil d'Ariane).** Un réglage est toujours désigné de la même façon, du plus large au plus
> précis : **étape › groupe › réglage**. Exemples : **L'allure › Titre et sous-titre › Position** ; **Le lieu › Plusieurs lieux ›
> Cadrer tous les lieux**. Les noms sont ceux de l'écran, au caractère près : les quatre étapes (**L'histoire**, **Le lieu**,
> **L'allure**, **L'objet**), puis le titre du groupe, tel qu'il s'affiche sur sa ligne repliable. Ce qui est technique n'est dans
> aucune étape : c'est le menu **« À propos et dépannage »** (lien au bas du panneau).
>
> **Depuis « Relecture »** (étape **L'objet**), le bouton **Voir** ouvre l'étape et le groupe du réglage modifié, et fait défiler
> jusqu'à lui. Le chemin se lit comme un saut : **L'objet › Relecture : ce qui a changé** → *étape* › *groupe* (par exemple
> **L'objet › Relecture** → **L'allure › Titre et sous-titre**). Pour revenir à la Relecture, rouvrez l'étape **L'objet**.
>
> | Groupes de 1ᵉʳ niveau | Étape |
> | :--- | :--- |
> | Histoires · Vos textes · Son et souvenir | **L'histoire** |
> | Villes et cadrage · Lieu de rencontre · Style du repère · **Plusieurs lieux** · **Itinéraire** · **Ciel du jour J** (gabarit Ciel) | **Le lieu** |
> | Variantes · Décrire en mots · **Mes recettes** · Réglages de l'allure · **Titre et sous-titre** · **Lignes du bas** | **L'allure** |
> | Rendu · Relecture : ce qui a changé · Mes affiches · Séries | **L'objet** |
>
> Trois étapes gardent en plus un groupe **Plus de réglages** (replié) : **L'histoire** (tailles, ordre, coordonnées), **L'allure**
> (couleurs, papier, effets, calques, ombre, plaques) et **L'objet** (zone de sécurité, fichiers, lien partagé). **Le lieu** n'en a plus.

---

## 1. En bref

| Capacité | Ce que fait l'application |
| :--- | :--- |
| **Trois types d'affiche** | **Carte** (affiche cartographique), **Illustration** (affiche de voyage façon vintage, à partir d'une image produite par votre IA) et **Carte + illustration** (les deux associées). |
| **Carte du monde entier** | Tracé minimaliste des rues, de l'eau, des parcs, des bâtiments et des voies ferrées, sans aucun nom sur la carte. |
| **Repère** | 10 styles (cœur, épingle, alliances, petits pieds…), jusqu'à 6 lieux datés, numérotés et reliés (droit ou en arc), itinéraire GPX (fichier, GPX collé, ou préparé avec une IA). |
| **13 gabarits** | Souvenir, Cadre, Fondu, Médaillon, Cœur, Arche, Voyage, Polaroid, Deux lieux, Ciel, Lettres, Carte postale, Frise (pensée pour le 10 × 15 en paysage : timbre, cachet de la poste, lignes d'adresse) ; en portrait ou en paysage. |
| **Style** | 13 ambiances prêtes à l'emploi, 16 thèmes de couleurs, palette tirée d'une photo, 6 papiers et des plis. Les polices et 17 styles typographiques sont aussi à l'étape L'allure (section Typographie). |
| **Effets** | Eau hachurée, bâtiments en contour ou pointillés, trait crayon, lueur, lignes d'eau gravées, parcs hachurés, surimpression riso, halo et quartier en relief, dorure, échelle, rose des vents, graduations. |
| **Ciel du jour J** | Étoiles, constellations, Lune et planètes visibles au-dessus du lieu, à la date et à l'heure choisies. |
| **Export** | PNG 300 DPI (2480 × 3508 px en A4) ou PDF à la taille exacte d'impression ; aperçu au mur, lumière sur l'affiche, vidéo en boucle et lien Présentoir. |
| **Sauvegarde** | Mes affiches dans le navigateur (corbeille de 30 jours), fichiers d'affiche, partage par lien. |
| **Sans compte, sans clé** | Aucune inscription. Seuls le fond de carte et la recherche d'adresse utilisent un service en ligne, et seulement après votre accord. |
| **Hors ligne** | Moteur Fichier : la carte est tracée depuis un fichier OpenStreetMap, sans réseau. Application installable. |

---

## 2. Premier lancement

### 2.1. Ouvrir l'application

* **En ligne** : ouvrez l'adresse publiée (GitHub Pages). C'est le mode recommandé, en particulier sur téléphone.
* **En local** : depuis le dossier du projet, lancez `npm ci` puis `npm run dev`, et ouvrez `http://localhost:8000`.
* **En fichier** : un double-clic sur `dist/index.html` (après `npm run build`) fonctionne aussi, mais l'application
  n'est alors ni installable ni disponible hors ligne.
* **Version d'origine** : depuis le 28/11/2026, l'adresse publiée sert la nouvelle version ; l'ancienne reste ouverte
  à l'adresse publiée suivie de `classique/`, avec ses affiches. Les deux versions ne partagent pas Mes affiches. Pour
  reprendre vos anciennes affiches : dans la version d'origine, étape L'objet, touchez « Sauvegarder toutes mes affiches
  dans un fichier » ; puis, dans la nouvelle version, même étape, Mes affiches, « Importer un fichier » et choisissez ce fichier (un encadré propose d'ajouter chaque affiche). Une application installée depuis
  l'adresse publiée passe à la nouvelle version à l'ouverture suivante (bandeau « Mettre à jour »).

### 2.2. « Afficher la carte ? »

Au premier lancement, une seule fenêtre s'ouvre. Elle explique que le fond de carte vient d'**OpenFreeMap**, et que
l'afficher transmet votre adresse IP à ce service. La recherche d'adresse (**Nominatim**) la reçoit aussi, mais
seulement quand vous lancez une recherche. Aucun cookie et aucune mesure d'audience ne sont utilisés.

| Choix | Effet |
| :--- | :--- |
| **Afficher la carte** | La carte de Blois s'affiche. Le choix est mémorisé dans le navigateur. |
| **Travailler hors ligne** | Aucune requête n'est envoyée. L'application passe au moteur **Fichier** et ouvre la section d'import (§ 4.6). |

Tant que vous n'avez pas donné votre accord, la recherche, le diagnostic et l'export avec le moteur Vectoriel GPU
reposent la question au lieu de contacter le service. Si vous acceptez, l'action demandée s'exécute aussitôt. Le
choix se modifie à tout moment dans **Préférences** (« Retirer l'accord » recharge la page).

### 2.3. « Par où commencer ? »

Juste après, un encadré s'affiche en tête des réglages, sous l'affiche, sans rien masquer. Il propose deux chemins :

* **Créer en cinq gestes (Express)** : le parcours guidé du § 2.5 ;
* **Atelier complet** : les quatre étapes, du texte à l'objet.

Il rappelle aussi la **recherche de réglages** (la loupe, ou Ctrl / ⌘ + K, § 3.5), et propose de **partir d'une
ambiance** : chaque vignette applique une ambiance complète (thème, polices, gabarit, repère et papier) ; vous pouvez en
essayer plusieurs. Fermé avec ✕ ou dès qu'un chemin est choisi, l'encadré ne revient plus ; Express reste proposé à
l'étape L'histoire, les ambiances à l'étape L'allure (§ 7.1). Il n'apparaît pas si une affiche est déjà enregistrée, ni à
l'ouverture d'un lien partagé. Si la loupe n'a jamais servi, un message bref la rappelle une seule fois, après un moment
d'inactivité.

### 2.4. Installer l'application

Sur la version publiée, le navigateur propose d'installer l'application : menu « Installer » ou « Ajouter à
l'écran d'accueil ». Une fois installée, elle s'ouvre dans sa propre fenêtre et démarre sans réseau. Le moteur
Vectoriel GPU a toujours besoin d'Internet ; le moteur Fichier, non.

Quand une nouvelle version est publiée, un bandeau **« Nouvelle version disponible »** propose **Mettre à jour**.
Rien n'est rechargé sans votre accord ; ✕ reporte la mise à jour. Votre affiche en cours est retrouvée après le
rechargement. La version (date de publication) est indiquée dans **À propos et dépannage** ; si la copie hors ligne est en
retard sur la page, les deux sont affichées.

### 2.5. Créer en cinq gestes (Express)

Le bouton **Créer en cinq gestes** (proposition du premier lancement, haut de l'étape **L'histoire**) ouvre un parcours plein écran : **1.** l'histoire (une occasion ; **Passer** pour la laisser de côté), **2.** le lieu (recherche ou « Ma position actuelle » ; le titre prend le nom de la ville), **3.** le titre et la date, **4.** la grille de Variantes (un toucher adopte), **5.** le format (10 × 15 cm ou A4, PNG) et l'export. **Plus tard** (ou Échap), à chaque écran, ferme le parcours : ce qui a été fait reste sur l'affiche et vous retrouvez les quatre étapes.

---

## 3. L'écran de travail

### 3.1. Disposition

| Écran | Disposition |
| :--- | :--- |
| **Téléphone en portrait** | L'affiche en haut, le panneau des réglages en bas. |
| **Ordinateur** (≥ 900 px), **tablette ou téléphone en paysage** (≥ 560 px) | Deux colonnes : le panneau à gauche, l'affiche à droite. |

Le **type d'affiche** (**Carte**, **Illustration** ou **Carte + illus.**) se choisit en tête de l'étape 1, **L'histoire**. À l'étape 3,
**L'allure** (où le groupe **Réglages de l'allure** — ambiances, thème, gabarit, polices —, puis **Gabarit** et **Typographie** sont repliés par défaut : un toucher sur leur titre les déplie, et la ligne rappelle votre choix), un rappel (« Type d'affiche : … · Changer ») ramène à ce choix.

Le parcours tient en **quatre étapes**, qui racontent l'affiche au lieu de lister des réglages :

| Étape | Question | Ce qu'on y règle d'abord | Sous « Plus de réglages » |
| :--- | :--- | :--- | :--- |
| **1. L'histoire** | Que célébrez-vous ? | Histoires (une occasion préremplit textes et ambiance) ; dans « Vos textes » : titre, sous-titre, date, noms, dédicace | Taille de chaque ligne, ordre des lignes, coupure de la dédicace, coordonnées |
| **2. Le lieu** | Où cela s'est-il passé ? | Recherche, position, villes, cadrage, repère | — (Plusieurs lieux, Itinéraire et Ciel du jour J sont des groupes de 1ᵉʳ niveau) |
| **3. L'allure** | À quoi doit-elle ressembler ? | Ambiances, thème, gabarit, polices ; illustration (prompt, image, cadrage) en mode illustré | Couleurs d'après une image, 12 teintes, papier et plis, dorure, tracé, effets, ornements, calques, ombre, plaques ; Titre et sous-titre et Lignes du bas sont des groupes de 1ᵉʳ niveau |
| **4. L'objet** | Que voulez-vous en faire ? | Format, orientation, relecture, export, Mes affiches | Zone de sécurité, aperçu au mur, lien partagé |

« **Plus de réglages** » (étapes L'histoire, L'allure et L'objet) est replié par défaut ; son état est mémorisé sur l'appareil, et il s'ouvre tout seul quand un
réglage qu'il contient s'écarte des valeurs par défaut. Rien n'a disparu : chaque commande de l'ancienne interface se
retrouve à l'étape indiquée ci-dessus (la liste complète est dans `docs/inventaire-interface.md`). À l'étape L'allure, « Plus de
réglages » est rangé en **groupes nommés** — **Couleurs**, **Papier**, **Effets**, **Calques**, **Textes** —, chacun replié à part.

**Inspirez-moi** (étape L'allure) réunit en une section à trois onglets les trois façons de se laisser guider :
**Variantes** (§ 7.0), **Mes recettes** (§ 7.0.2) et **Décrire en mots** (§ 7.0.1). Le dernier onglet ouvert est retrouvé
à la visite suivante.

**Sections repliables.** Comme « Thème », six sections se déplient d'un toucher sur leur titre, repliées par défaut, avec votre choix actuel rappelé sur la ligne : **Style du repère** (étape Le lieu), **Gabarit** et **Typographie** (étape L'allure), **Rendu**, **Relecture** et **Mes affiches** (étape L'objet). Leur état est mémorisé sur l'appareil, et une section se rouvre d'elle-même quand vous touchez l'élément correspondant sur l'affiche ou « Voir » dans la relecture.

Le menu **« À propos et dépannage »** (lien au bas du panneau) regroupe ce qui est technique : diagnostic de la connexion, mesures de performance, version et crédits.
Les réglages de l'appareil (moteur cartographique, import d'un fichier de données, accord aux services, apparence et taille
du texte de l'interface) sont dans **Préférences**, juste à côté, au bas du panneau (§ 4.6).

**Toucher l'affiche pour la modifier** : en mode **Modifier**, un toucher court sur un élément (titre, repère, carte,
illustration, plaque, ornements, ciel) ouvre l'étape et la section qui le règlent, avec le focus sur le champ concerné et
un bref contour sur l'élément. Un glissement, un pincement ou un déplacement de texte garde la priorité : seul un toucher
sans mouvement inspecte. Pour un lecteur d'écran, chaque élément est un bouton nommé (« Titre : Blois, toucher pour
modifier »).

Changer de type ne fait rien perdre : lieu, textes, polices, format et illustration sont conservés. Selon le type, des
sections apparaissent ou disparaissent (pas de repère sans carte ; la section Illustration seulement pour les types illustrés).

Chaque étape se termine par un bouton **« Étape suivante »**, et la dernière par le bouton d'export.

### 3.2. Le panneau coulissant (téléphone)

Le panneau a trois crans : **réduit** (étapes et barre d'actions : l'affiche occupe presque tout
l'écran), **mi-hauteur** (par défaut) et **déplié** (réglages en grand, affiche en vignette).

* Glissez la poignée, ou touchez-la pour passer d'un cran à l'autre.
* Toucher une étape depuis le cran réduit ouvre la mi-hauteur. Toucher l'étape déjà active bascule entre
  mi-hauteur et déplié.
* Pendant la saisie d'un texte, le panneau se déplie, puis reprend sa place.

### 3.3. Lecture et Modification de l'affiche

Par défaut, l'affiche est **en lecture** : rien n'y bouge, ni la carte, ni l'illustration, ni les textes, sur
téléphone comme sur ordinateur. Un geste de défilement ou un clic ne la dérange donc jamais.

Pour la modifier, touchez **Modifier** (crayon) dans la barre d'actions, ou touchez directement l'affiche. Le bouton devient **Terminer** : touchez-le
pour revenir en lecture. Sur téléphone, le panneau se réduit pendant la modification et la barre des étapes disparaît (seule reste la barre d'actions) pour laisser l'affiche plus grande ; il en va de même quand vous placez le repère sur la carte. La barre des étapes revient en quittant le mode, le focus sur l'étape affichée. Sur ordinateur, rien ne change.

**Choisir en touchant.** Il n'y a pas de sélecteur : pendant la modification, **toucher un élément le choisit**, et l'indication
brève en haut de l'écran le nomme (« Code QR · Glissez le code pour le déplacer »). Un seul élément reçoit les gestes à la fois ; le reste de l'affiche ne bouge pas.
Toucher à vide revient à la carte (ou à l'image).

| Toucher | Ce qui se passe |
| :--- | :--- |
| La carte | Glisser et pincer (molette sur ordinateur) déplacent et zooment la carte, même si le geste part d'un titre posé dessus. |
| Un texte | Il est choisi (mini-barre « Écrire · Régler · A− · A+ · Position ») : glisser déplace le titre ou les lignes du bas, si le gabarit le permet. |
| L'illustration | Glisser déplace l'image ; pincer (molette) l'agrandit ou la réduit, de 30 à 300 % ; un double toucher la remet ajustée et centrée. La carte reste en place. |
| Le code QR · l'onde · la frise | Glisser déplace l'élément (§ 6.10, § 8.4). |
| Le repère | Commande **Placer le repère** : le prochain toucher sur la carte pose le repère (ou le lieu choisi parmi **1, 2, 3…** avec plusieurs lieux). |
| Le tracé | Commande **Dessiner le tracé à la main** (étape Le lieu, réglage du tracé) : touchez la carte pour poser un point (§ 5.3). |

Le choix de départ suit l'étape ouverte (L'allure d'une affiche illustrée : Illustration), sinon l'endroit touché :
en Carte + illustration, toucher l'image ouvre sur Illustration, toucher la carte sur Carte. En Illustration seule,
seuls Illustration et Textes sont proposés.

**Écrire sur l'affiche.** En modification, touchez un texte (titre, sous-titre, dédicace, noms, date) : il est
**choisi** (contour doré) et une petite barre propose **Écrire** et **Régler**. **Régler** ouvre l'étape et le champ du
panneau qui le règlent, comme pour les autres éléments de l'affiche. Touchez de nouveau le texte choisi, ou **Écrire** :
la **barre d'écriture** s'ouvre juste au-dessus du clavier, avec le nom du texte, son champ, **✓** et **✕**, et **‹ ›**
pour passer au texte précédent ou suivant sans refermer le clavier. L'affiche se recadre et zoome sur le texte, et se
redessine à chaque lettre. **✓** (ou Entrée) garde le texte ; **✕**, Échap ou le bouton retour du téléphone rendent le
texte d'avant. Une édition compte pour une seule étape d'**Annuler**. Sur ordinateur, double-cliquez sur le texte : la
même barre s'ouvre sous lui, sans zoom.

**Guides magnétiques.** Quand vous glissez un texte (affiche illustrée) ou le code QR, le bloc s'accroche aux lignes
utiles de l'affiche, et une ligne fine rose les montre : centre de l'affiche et de la zone, marges du gabarit, bande de
sécurité de 5 mm, bords et centres des autres éléments, axe du repère. Ces lignes ne sont jamais exportées. Pour
placer librement, maintenez **Alt** (ordinateur) ou posez un second doigt immobile. Sur Android, une vibration brève
signale l'accroche (jamais si le téléphone demande de réduire les animations).

Les **boutons flottants**, à côté de l'affiche, sont :

| Bouton | Action |
| :--- | :--- |
| + / − | **En Modification** : agrandit ou réduit **l'affiche entière** (× 1,5 par cran, jusqu'à × 3), quel que soit l'élément choisi, pour viser avec précision ; l'affiche devient réellement plus grande, et le zoom revient à 1 en quittant la Modification. **En Lecture** : zoom d'un demi-cran de la carte (affiche illustrée : agrandit ou réduit l'image de 10 %). |
| Déplacer la vue | Apparaît quand l'affiche est agrandie (en Modification) : une fois touché, un glissé fait défiler l'affiche agrandie dans la scène. Hors de ce bouton, les gestes déplacent la carte ou les textes comme d'habitude. |
| Centrer sur le repère | Ramène la carte sur le repère (affiche illustrée : recentre l'illustration). |

### 3.4. La barre d'actions

Toujours visible en bas du panneau, même réduit, elle regroupe :

| Bouton | Action |
| :--- | :--- |
| Crayon, **Modifier** / **Terminer** | Ouvre ou ferme la modification de l'affiche (§ 3.3). Pendant la modification, Comparer et Suivant sont masqués. |
| Œil, **Aperçu** | Affiche seule : masque tout ce qui recouvre l'affiche et le panneau des réglages, et passe en plein écran quand le navigateur le permet. Un toucher, Échap ou le bouton retour du téléphone ramène aux réglages, sans déplacer la carte ni poser de repère. **Loupe** : pincer, double toucher (ou double clic) et molette agrandissent l'affiche jusqu'à × 4 ; un doigt la parcourt ; au clavier, + et − zooment, 0 ajuste à l'écran et les flèches déplacent. Agrandie, l'affiche est recalculée nette (« Mise au net… ») ; un toucher ne quitte plus l'aperçu : **Ajuster à l'écran** ou **Revenir aux réglages**. |
| **Annuler / Rétablir** | Historique des modifications (§ 11.1), groupés côte à côte. |
| **Comparer** | Après un changement de thème, d'ambiance, d'effet… : sur ordinateur, le bouton apparaît, maintenez-le ; sur écran tactile, **maintenez le doigt sur l'affiche**. L'affiche d'avant s'affiche tant que vous maintenez (§ 11.2). |
| **Suivant : …** / **Exporter** | Passe à l'étape suivante ; à l'étape L'objet, lance l'export. |

Sur un écran étroit, les boutons n'affichent que leur icône ; leur nom apparaît au survol.

**Deux sortes de messages.** Une information passagère (« Copié », l'élément choisi en modification, un réglage
appliqué) s'affiche en **message bref**, qui s'efface seul après quelques secondes. Ce qui demande une attente ou une
action (hors ligne, carte indisponible, nouvelle version à installer) s'affiche dans un **bandeau** en haut de l'écran,
qui reste tant que la situation dure ; il n'y en a jamais qu'un à la fois.

**Apparence de l'interface**, dans **Préférences** : **Sombre** (d'origine), **Clair**, **Papier** ou **Minuit**. Le
choix s'applique tout de suite, il est gardé sur l'appareil et ne change rien à l'affiche, à l'aperçu ni à l'export.

**A− / A+**, dans **Préférences**, règle la taille de l'interface de 87,5 à 137,5 %. Le réglage est propre à
l'appareil : il n'est pas lié à l'affiche, et « Tout réinitialiser » ne le modifie pas. L'interface suit aussi la
taille de texte choisie dans les réglages du téléphone.

**Pastilles des étapes** : un point doré sur une étape signale qu'elle contient des réglages modifiés ; au survol (ou
avec un lecteur d'écran), leur liste s'affiche (« Itinéraire : GPX actif ; Plusieurs lieux : 3 lieux »). Les sections
repliables indiquent aussi leur nombre de réglages modifiés.

**Badges « ⚠ »** : un réglage **activé mais sans effet** (bâtiments en contour avec le calque Bâtiments masqué, parcs
hachurés sans parcs, pointillés avec le contour) marque d'un badge ambré « ⚠ 1 » la section **Plus de réglages** repliée
qui le contient, et l'onglet de son étape quand elle n'est pas affichée. Un badge cerclé signale un réglage **peu
visible** (la lueur sur un papier clair). Touchez le badge : la section s'ouvre sur le réglage en cause, avec sa note
et le bouton qui corrige. Un réglage simplement disponible n'a jamais de badge.

### 3.5. Rechercher un réglage (palette de commandes)

La **loupe**, au bout de la barre des étapes, est toujours visible, même panneau réduit. Elle ouvre une recherche sur
tous les réglages et commandes de l'application ; sur ordinateur, **Ctrl + K** (⌘ + K) ou **/** l'ouvrent aussi.
Sur téléphone, la recherche occupe tout l'écran, le clavier ouvert : tapez un mot (« dorure », « thème », « exporter »,
« boussole »). Les accents, les majuscules et une faute de frappe sur un mot de cinq lettres ou plus sont tolérés.

Chaque résultat indique où il se trouve (« L'allure › Plus de réglages › Effets ») et son état (case cochée, valeur).
Touchez-le, ou choisissez-le avec ↑ ↓ et Entrée :

* une **case** ou un **choix** (thème, gabarit, polices, papier…) s'applique tout de suite, la recherche reste ouverte :
  touchez de nouveau pour annuler ; chaque changement compte pour une étape d'**Annuler** ;
* une **commande** (Exporter en PDF, Voir l'affiche au mur, Copier le lien…) s'exécute et ferme la recherche ;
* un **curseur**, un **champ** ou une **liste de polices** vous mène au réglage dans le panneau, mis en évidence : « police »
  propose d'abord **Police du titre** et **Police du texte** (L'allure › Plus de réglages › Textes), avant les styles typographiques.

Un réglage sans objet pour cette affiche (un effet de carte sur une affiche illustrée) reste affiché, grisé, avec la
raison. Champ vide, les cinq dernières commandes utilisées sur l'appareil s'affichent en tête. **✕**, Échap ou le
bouton retour du téléphone ferment la recherche.

**Des réponses lisibles.** La recherche ne montre d'abord que les **bonnes réponses** (au plus huit), regroupées en **Actions**, **Réglages** et **Choix** (ambiances, thèmes, gabarits…), l'étape affichée passant en premier. La partie qui correspond à ce que vous avez tapé est **en gras doré** ; chaque réponse indique son chemin (« L'allure › Plus de réglages › Effets ») et sa valeur actuelle. **Afficher les autres** déplie le reste (choix en surnombre, réponses plus lointaines, réglages **non disponibles ici**, avec leur raison). Tapez comme vous parlez : « plus gros » mène à la taille des textes, « doré » à la dorure, « fond » aux couleurs et papiers, « œ » s'écrit aussi « oe », les accents et les mots de liaison sont ignorés. Quand rien ne correspond, **Essayer avec « Décrire en mots »** y envoie votre phrase.

---

## 4. Étape 2 · Le lieu

### 4.1. Rechercher une adresse ou une ville

Saisissez une adresse, un monument ou une ville, puis touchez **Chercher**. La recherche part seulement à la
validation : il n'y a pas de suggestions pendant la frappe, que le service Nominatim interdit. Cinq résultats au
plus s'affichent, chacun avec deux actions :

* **Carte + repère** : centre la carte sur le lieu et y pose le repère ; le titre prend le nom de la ville du lieu (ou, pour un lieu hors d'une ville — site naturel, monument isolé —, le nom du lieu lui-même) et le sous-titre sa région et son pays (un titre ou un sous-titre que vous avez personnalisé est conservé) ;
* **Repère seul** : pose le repère sans déplacer la carte.

Une recherche à la fois : le bouton est inactif pendant la requête. En cas de recherches trop rapprochées, le
service impose une pause d'une minute, et l'application l'indique.

### 4.2. Ma position actuelle

Le bouton **Ma position actuelle** utilise la géolocalisation de l'appareil. Le navigateur demande l'autorisation,
et la page doit être en https. Le repère est placé sur votre position, et la carte y est centrée avec un zoom d'au
moins 15.

### 4.3. Villes proposées

Les villes et le cadrage (zoom) forment une même section, **Villes et cadrage**, tout comme le **Lieu de rencontre** : chacune se replie d'un toucher sur son titre, et ce choix est mémorisé par appareil. Dans **L'allure**, **Variantes** et le groupe **Réglages de l'allure** (qui contient **Ambiances**, **Thème**, **Gabarit** et **Typographie**) se replient de la même façon : **Variantes** est ouverte et **Réglages de l'allure** repliée par défaut (repliée, la grille de Variantes ne se calcule pas).

Trois villes sont proposées en un toucher : **Blois** (par défaut), **Périgueux** et **Fontainebleau**. Le titre et le sous-titre de l'affiche sont remplis en même temps. Sous le titre « Villes »,
l'application indique la ville affichée (la plus proche du centre, à 5 km au plus, parmi les villes proposées et
celles choisies par la recherche, ou « Autre lieu ») et ses coordonnées ; une ville proposée affichée est mise en
surbrillance. Le lieu de rencontre indique de même la ville du repère. Les villes choisies par la recherche sont
retenues dans ce navigateur.

### 4.4. Lieu de rencontre (le repère)

Le repère est indépendant du centre de la carte. Il se place de quatre façons :

1. **Placer le repère sur la carte**, puis un toucher sur la carte ;
2. **Au centre** : au centre de la carte affichée ;
3. depuis un **résultat de recherche** (§ 4.1) ;
4. par la **saisie de ses coordonnées**, puis **Placer**.

Formats de coordonnées acceptés :

| Format | Exemples |
| :--- | :--- |
| Décimal, à point ou à virgule | `47.5861, 1.3359` · `40.7484,-73.9857` · `47,5861 ; 1,3359` |
| Degrés, minutes, secondes, avec N / S / E / W / O | `47° 35′ 10″ N, 1° 20′ 09″ E` · `47°35'10"N 1°20'9.2"E` · `N 47 35.1667 E 1 20.1533` |
| Lien de carte | lien Google Maps (`…/@47.58,1.33,15z`), lien OpenStreetMap (`?mlat=…&mlon=…` ou `#map=15/47.58/1.33`) |

Une saisie incomplète ou incohérente est refusée avec un message (hémisphère manquant, minutes ≥ 60, latitude
au-delà de ±85°…). Si le point sort du cadre, la carte se recentre dessus.

> **Astuce** — Dans Google Maps, un appui long sur un lieu affiche ses coordonnées : copiez-les et collez-les
> telles quelles dans le champ.

### 4.5. Cadrage

Le curseur **Zoom** va de 10 (une région) à 18 (quelques rues). Le cadrage est le même sur un téléphone, sur un
ordinateur et à l'export : ce que vous voyez est ce qui sera imprimé.

### 4.6. « Préférences » et « À propos et dépannage » : moteur, connexion, hors ligne

Deux liens au bas du panneau ouvrent deux fenêtres :

* **Préférences** : ce qui se règle une fois pour l'appareil — le **moteur cartographique** et l'import d'un fichier de
  données, l'**accord aux services tiers** (donné ou retiré ici), l'**apparence** (Sombre, Clair, Papier, Minuit) et la
  **taille du texte** de l'interface (A− / A+). « Tout réinitialiser » n'y touche pas.
* **À propos et dépannage** : la version, le diagnostic de la connexion, les mesures de performance et les crédits.

**Le moteur cartographique**

| Moteur | Pour quoi | Limites |
| :--- | :--- | :--- |
| **Vectoriel GPU** (par défaut) | Le monde entier, instantané, mers et côtes correctes, fluide sur mobile. Nécessite Internet. | Aux zooms faibles, certaines petites rues sont simplifiées. |
| **Fichier (hors ligne)** | Aucun réseau : la carte est tracée depuis un fichier OpenStreetMap, au détail maximal. | Il faut obtenir le fichier ; le trait de côte marin n'est pas tracé (villes continentales ou fluviales). |

Les deux moteurs rendent les mêmes effets, ornements et couleurs, à l'aperçu comme à l'export.

**Importer un fichier (moteur Fichier)**

1. Sur [openstreetmap.org/export](https://www.openstreetmap.org/export), cadrez la zone voulue et exportez-la
   (fichier `.osm`). Au-delà d'environ 50 000 nœuds, le site refuse : restez sous 1,5 km de côté environ en
   centre-ville, ou utilisez un autre outil d'extraction.
2. Touchez **Importer un fichier de données**. Formats acceptés : `.osm` (XML), JSON OSM (`{"elements": […]}`) ou
   GeoJSON. La carte se recadre sur les données importées.

**Mode de la carte (Préférences).** Un seul choix commande la carte **et** la recherche de lieux : **En ligne** (tuiles
OpenFreeMap, recherche Nominatim ; l'accord réseau est demandé une fois), **Hors ligne · carte gardée** (la carte GPU lit une
carte gardée, sans réseau) ou **Hors ligne · fichier** (moteur Fichier). La ligne « En ce moment » rappelle le mode et le nom de
la carte ou du fichier utilisé. Hors ligne, la recherche porte sur les **noms de lieux des cartes gardées** (villes, quartiers,
nom de la carte) ou sur des coordonnées ; chaque résultat dit s'il est couvert par une carte gardée, et « Chercher en ligne »
fait une recherche ponctuelle (accord demandé) sans quitter le mode hors ligne. L'étape « Le lieu » indique si le lieu de la
carte est gardé hors ligne. Choisir un lieu couvert par une autre carte gardée **charge cette carte** (tuiles ou objets selon le mode ; l'autre sorte à défaut). Si la vue sort de la zone de la carte gardée, un bandeau propose **Passer en ligne**.

**Cartes hors ligne (Préférences).** La carte importée dans le moteur Fichier est **gardée automatiquement** sur l'appareil
(IndexedDB) ; au prochain lancement, choisir « Fichier » la recharge sans réseau. **Enregistrer la zone de la carte…** garde
la zone de l'affiche (cadre + 15 % de marge) en **objets** (fichier GeoJSON léger pour le moteur Fichier) et/ou en **tuiles**
(archive PMTiles, zooms 10 à 14, pour la carte « Vectoriel GPU » sans réseau, bouton « Utiliser pour la carte GPU »). Avant
tout téléchargement : accord réseau, taille estimée (avertissement à 50 Mo, refus au-delà de 200 Mo ou 6 000 tuiles), progression
avec **Annuler** ; une reprise est possible pendant la même visite. Chaque carte peut être téléchargée sur l'appareil, partagée
(téléphone), renommée, supprimée ; un fichier `.geojson`, `.osm` ou `.pmtiles` reçu d'ailleurs se réimporte par
« Importer un fichier de données ». Limites : la carte est vide hors de la zone enregistrée ; les objets issus des tuiles sont
simplifiés et découpés par tuile (de légères coutures sont possibles aux bords).

**Données de l'appareil (Préférences, en bas).** Liste ce que l'application garde dans ce navigateur : **Mes affiches** (avec leur
historique et la corbeille), **Séries**, **recettes de style**, **images et illustrations**, **cartes hors ligne** et **préférences**,
chacune avec son effectif et sa taille estimée. Pour chaque catégorie : **Exporter** (un fichier `.cmsbak`), **Importer** (un fichier
`.cmsbak`, dont on ne restaure que la catégorie) et **Supprimer** (confirmation qui propose d'abord d'exporter). **Enregistrer une
sauvegarde** réunit tout dans un seul fichier ; **Restaurer une sauvegarde** le relit après confirmation : les éléments de même
identifiant sont remplacés, rien d'autre n'est supprimé, puis la page se recharge. **Tout effacer…** remet l'application à zéro
(affiches, Séries, recettes, images, cartes, réglages) après un récapitulatif, la possibilité de sauvegarder d'abord et une case à cocher ;
la copie hors ligne de l'application est conservée. Rien n'est envoyé : tout reste dans ce navigateur et dans vos fichiers.

**« À propos et dépannage » s'ouvre sur la version** de l'application (numéro et empreinte), l'appareil et l'écran, avec un bouton
**Mettre à jour** quand une nouvelle version est disponible : c'est l'en-tête des rapports copiés. Elle contient ensuite
deux groupes **repliés par défaut** (touchez un titre pour le déplier) :

- **Connexion et diagnostic** : le moteur actif et **Diagnostiquer la connexion** (contexte d'ouverture, librairie
  cartographique, OpenFreeMap et Nominatim ; sa première ligne compare la version de la page à celle de la copie hors
  ligne).
- **Mesures de performance** : les temps relevés sur votre appareil, chacun avec son budget et un ✓ ou un ✗ ; **Copier
  les mesures** les place dans le presse-papiers. **Lancer les essais** (durée annoncée : environ une minute, bouton
  Annuler) joue la grille des Variantes, la Série de 6 vignettes, les exports A4 et 10 × 15, le réglage visible, un geste
  simulé, le code QR visible après la saisie et une réponse « Décrire en mots » adoptée, 3 fois chacun, sur des affiches de démonstration : votre affiche, Mes affiches et vos Séries ne sont pas
  touchées. Le rapport (médiane et pire cas) se copie en Markdown pour une issue ; les 5 derniers sont gardés sur
  l'appareil pour comparer deux relevés. La partie **À faire à la main** couvre ce que seul un geste réel mesure (ouverture, geste au doigt) : une carte par
  test, avec ses étapes et un bouton **Aller à** qui ferme la fenêtre et ouvre l'endroit utile. Une **liste de contrôle**
  guide un relevé complet sur téléphone. Rien n'est envoyé.

---

## 5. Étape 2 · Le lieu : repère, lieux multiples, itinéraire

### 5.1. Style du repère

Dix styles : **Cœur géométrique**, **Point**, **Cœur**, **Anneau**, **Épingle**, **Étoile**, **Maison**,
**Alliances**, **Ancre**, **Petits pieds**.

| Réglage | Valeurs |
| :--- | :--- |
| Plein / Contour | Silhouette pleine ou simple trait. |
| Taille | 10 à 300 % (100 % = 5,5 % de la largeur de l'affiche). |
| Opacité | 20 à 100 %. |
| Couleur | **Auto** (couleur Repère du thème), Or, Rouge, Noir, Blanc, ou couleur libre. La couleur en cours est enfoncée. |

**Cadre de la carte.** Dans **L'allure › Éléments de la carte › Cadre de la carte** (affiches Carte) : **Trait** (celui du gabarit par défaut, aucun, simple, double, triple, épais et fin, tirets, points, tiret et point, coins, crayon), **Épaisseur**, **Éloignement de la carte**, **Couleur** (Auto : celle des filets du thème), **Ombre portée de la carte** et **Fondu des bords vers le papier** (0 à 30 % du petit côté ; il suit la forme : rectangle, cercle, cœur, arche). Les affiches existantes gardent exactement leur rendu tant que rien n'est changé.

**Ondes de distance.** Sous le style du repère, la section **Ondes de distance** trace des cercles concentriques autour du repère principal, à la couleur du repère. Les cercles suivent l'orientation et la perspective de la carte et restent dans son cadre.
- **Espacement** : *Automatique* (un pas rond choisi pour que la dernière onde tienne dans la carte : zoomer change les distances), *Pas fixe* (100 m, 250 m, 500 m, 1 km, 2 km ou 5 km entre deux ondes), *Progressif* (chaque onde deux fois plus loin que la précédente, à partir de 100 m à 1 km), *Temps de marche* (5, 10 ou 15 minutes à pied, à 5 km/h : 5 min ≈ 420 m) ou *Personnalisé* (jusqu'à six distances saisies : « 300 m 1 km 2,5 km » ; sans unité, un nombre inférieur à 20 est en km, sinon en m). **Nombre d'ondes** : 1 à 6 (sauf en mode Personnalisé, où il suit les distances saisies). Si la dernière onde dépasse la carte, elle est coupée par le cadre et une note vous le dit.
- **Étiquettes** (section repliée) : **Écrire les distances**, puis leur place : *Haut du cercle*, *Le long de l'arc* ou *Angle libre* (curseur d'angle, 0° en haut, dans le sens des aiguilles d'une montre).
- **Style des ondes** (section repliée) : **Couleur** (celle du repère par défaut, ou eau, parcs, rues, filets, ou une teinte personnalisée), **Pointillés**, **Épaisseur du trait**, **Opacité** (plus pâles au loin, constante ou plus pâles près du repère), **Remplissage entre les ondes** (aucun, teinte dégradée ou anneaux alternés) et **Onde mise en valeur** (une onde en trait plein, plus épaisse ; les autres plus discrètes).
Une affiche enregistrée avant ces options garde son rendu : mode Automatique, trait plein.

**Loupe.** La section **Loupe** pose dans un coin de la carte un médaillon rond qui montre les abords du repère agrandis, relié au repère par un filet fin qui part d'un petit cercle (la zone agrandie). Réglages : **Agrandissement** (× 1,5 à × 6), **Taille du médaillon** (18 à 45 % du petit côté de la carte) et **Place du médaillon** (**Automatique** : le coin le plus éloigné du repère, ou l'un des quatre coins). Le médaillon montre la même carte, avec le même moteur, à plat même quand la carte est en perspective. Pratique pour une maison dans un village vu de loin. **Place libre (en mode Modifier)** : choisissez **Libre (à la main)** ou touchez **Déplacer la loupe sur l'affiche…**, puis glissez le médaillon où vous voulez dans la carte (flèches du clavier : déplacement fin, avec Maj : plus large ; **Origine** : retour à la place automatique). Le filet reste relié au repère et le médaillon reste entier dans la carte, même si le format change.

### 5.2. Plusieurs lieux

Dans le groupe **Le lieu › Plusieurs lieux** (groupe de 1ᵉʳ niveau, replié par défaut ; sa ligne rappelle « 3 lieux · numérotés · reliés »), c'est la **Chronologie** : jusqu'à **six lieux** sur la même carte, le repère principal et cinq lieux de plus
(rencontre, mariage, maison, naissance…). **+ Ajouter un lieu**, puis un toucher sur la carte pour le placer ; chaque lieu a un
nom, une **date** courte (texte libre de 20 caractères : « 2009 », « Juin 2014 »), les boutons ↑ et ↓ pour changer son rang,
**Placer** pour le déplacer et ✕ pour le retirer. Les lieux supplémentaires sont dessinés dans le même style, à 75 % de la taille.
**Cadrer tous les lieux** recadre la carte pour que les six tiennent dans le cadre (une étape, annulable avec « Annuler »).

Dès qu'il y a au moins deux lieux, deux options apparaissent :

* **Numéroter les lieux** : pastilles 1 à 6 sur la carte et légende sous la carte, dans l'ordre de la liste
  (« 1 Rencontre, 2009 · 2 Mariage, 2014 · 3 Notre maison, 2018 ») ; la date suit le nom, et un lieu sans nom garde sa date ;
* **Relier les lieux par un trait** : trait d'un lieu au suivant, dans l'ordre de la liste. Réglages : **Droit** ou **En arc**,
  **Pointillés** ou **Plein**, couleur (repère, rues, filets) et épaisseur.

Le gabarit « Deux lieux » n'affiche qu'un repère par carte : la Chronologie n'y apparaît pas. L'histoire **Notre parcours**
(étape L'histoire) active la numérotation et le trait en une étape.

### 5.3. Itinéraire GPX

**Importer un tracé GPX** (trace d'une randonnée, d'un voyage, d'un marathon…). L'application lit les traces, à
défaut les routes, à défaut les points de passage. Elle simplifie le tracé à 1 500 points au plus, puis cadre la
carte dessus.

| Réglage | Valeurs |
| :--- | :--- |
| Afficher l'itinéraire | Le masque sans le retirer. |
| Couleur | Couleur du repère, des rues ou des filets. |
| Épaisseur | × 0,5 à × 3. |
| Pointillés | Trait continu ou pointillé. |
| Cadrer sur l'itinéraire / Retirer | Recadre la carte, ou retire le tracé (« Annuler » le retrouve). |

**Coller le GPX** lit le presse-papiers ; à défaut, collez le texte dans la zone prévue puis touchez **Importer le
GPX collé**. Vous pouvez coller toute la réponse d'une IA, phrases comprises : l'application n'en garde que le GPX.
Un texte sans GPX est signalé et ne change rien à l'affiche.

**Pas de fichier GPX ? Préparer l'itinéraire avec une IA.** Ouvrez cette section, choisissez le type de parcours
(balade à pied, vélo, voiture / road trip, plusieurs villes), cochez les lieux de l'affiche à reprendre comme étapes,
décrivez les autres (« Pont des Arts, puis le Marais, dîner rue… »), puis aller simple ou boucle, et la langue.
**Copiez le prompt**, collez-le dans votre IA : l'IA propose les étapes, vous les validez, puis elle livre
le GPX. Copiez sa réponse et touchez **Coller le GPX**.

Les tracés des IA restent approximatifs. Après l'import, l'application signale un tracé loin du lieu de l'affiche
(vérifiez les étapes) ou fait de longues lignes droites (l'IA n'a pas suivi les rues : **Pointillés** les assume).
Pour un tracé exact, préférez un calculateur d'itinéraire qui exporte un GPX, puis « Importer un tracé GPX ».

**Dessiner le tracé à la main.** Touchez **Dessiner le tracé à la main** (étape Le lieu, sous le réglage du tracé).
Touchez la carte pour poser un point ; glissez un point pour le déplacer ; maintenez le doigt sur un point (une
demi-seconde) pour le retirer ; touchez sur un segment pour insérer un point entre deux autres. Un doigt qui glisse
ailleurs ne fait rien (le tracé n'entraîne pas la carte ni les repères) ; deux doigts pincent pour zoomer et
cadrent la carte. Deux modes :
**Droit** (segments) et **Lissé** (courbe douce qui passe par chaque point, sans poignées à manipuler). La barre règle
aussi l'**apparence** : couleur, épaisseur (− / +) et **Pointillés**. **Terminer**
revient à la carte. Les points sont des positions sur la carte : le tracé suit le changement de format ou d'orientation.
Un tracé dessiné remplace l'itinéraire en place ; si un GPX est chargé, l'application demande d'abord confirmation
(« Garder » le conserve). 400 points au plus. Au clavier : Entrée pose un point au centre de la carte, Retour arrière
retire le dernier, Échap termine. Pas d'aimantation aux rues : elle exigerait un calculateur d'itinéraire tiers.
En mode Modifier, toucher un élément (code QR, onde, repère, frise, carte, image) ouvre un **menu** : **Régler** (mène au réglage du panneau) et **Déplacer**. Pour la frise, le menu règle aussi la **largeur** et le **style**.
Avec le gabarit **Frise**, toucher la frise en Modification la choisit et la glisse n'importe où sur l'affiche ; sa **largeur** (30 à 100 %) et son **style** (axe et pastilles, pointillé, cartes, sobre) se règlent dans l'étape Le lieu ou par le menu. Quand vous choisissez un
texte dans Modifier, la mini-barre propose aussi **A−** / **A+** (taille) et **Position** : il déplace le texte quand le gabarit le permet, sinon il propose de changer de gabarit.
Dans un lien partagé, un itinéraire de plus de 400 points est d'abord simplifié, puis omis si cela ne suffit pas.

---

## 6. Les textes : étapes 1 et 3

L'étape suit l'ordre « quoi, où, comment » :

1. Le groupe **Histoires** (§ 6.3), puis **Vos textes** : les six lignes, à cocher et à remplir (§ 6.1 et 6.2). Le groupe « Vos textes » est replié par défaut, comme les autres : un toucher sur son titre le déplie, et la ligne rappelle votre titre.
2. **L'allure › Titre et sous-titre** et **L'allure › Lignes du bas** (deux groupes repliables) : zone, position et présentation de chaque bloc
   (§ 6.7 et 6.8). Les **mises en page prêtes** sont en tête de **Titre et sous-titre**, la couleur des **Lettres** en bas de **Lignes du bas**.
3. **Typographie** : styles typographiques (dont Vintage), taille de tous les textes, couleur des lettres (§ 6.5 et 6.6).
4. **Plus de réglages** : section repliable, ouverte d'office quand l'un de ses réglages est modifié ; son en-tête
   compte les réglages modifiés. Elle contient les polices détaillées, l'ombre et le contour, la taille de chaque
   ligne, la coupure de la dédicace, le format des coordonnées, le trait des plaques et l'ordre des lignes (§ 6.9).

### 6.1. Les six lignes

| Ligne | Exemple par défaut |
| :--- | :--- |
| Titre (ville) | Blois |
| Sous-titre / région | Val de Loire • France |
| Dédicace | Là où tout a commencé |
| Noms | Alice & Mathias |
| Date | Le 23 septembre 2023 |
| Coordonnées | calculées depuis le repère, ou saisies |

* **Afficher ou masquer** : la case devant chaque ligne la retire de l'affiche sans effacer le texte. Les lignes
  suivantes remontent.
* **Taille** : **Taille de tous les textes** (Typographie) agit sur l'ensemble (40 à 200 %), et chaque ligne a son
  curseur (30 à 250 %, Plus de réglages). **Chaque gabarit garde ses propres tailles** : en changer restitue celles que vous y aviez réglées (un gabarit encore jamais réglé reprend les tailles courantes).
  Les deux se combinent. **Tailles par défaut** remet tout à 100 %. Dans le gabarit Lettres, le titre prend toujours
  la plus grande taille possible : son curseur n'y a pas d'effet.
* **Réduction automatique** : un texte trop long est réduit pour tenir. Au-delà de 10 %, l'étape L'histoire le signale
  (« ↘ Réduit pour tenir dans l'affiche : dédicace (67 %) ») et le curseur de la ligne passe en orange.
* **Date** : le bouton calendrier remplit le champ au format de l'affiche (« Le 1er juillet 2023 ») ; le texte
  reste modifiable librement.
* **Coordonnées** : format (Plus de réglages) **Décimal** (`47.5861000, 1.3359000`) ou **Degrés ° ′ ″** (`47° 35′ 10.0″ N`). Un texte
  saisi remplace le calcul automatique ; laissez le champ vide pour revenir aux coordonnées du repère.

### 6.2. Dédicace sur une ou deux lignes

Dans **Plus de réglages**, trois choix : **Auto** (par défaut), **Une ligne**, **Deux lignes**. En Auto, la dédicace passe
sur deux lignes dès que, sur une seule, elle serait réduite de plus de 20 %. La coupure se fait entre deux mots,
pour équilibrer les deux lignes. La carte cède alors un peu de hauteur au texte.

> **Astuce** — Quand l'avertissement de réduction s'affiche, il propose directement « Passer la dédicace sur deux
> lignes ».

### 6.3. Histoires

En tête de l'étape **L'histoire**, le groupe **Histoires** (replié par défaut, comme les autres) contient dix cartes : **Une rencontre**, **Un mariage**, **Une naissance**, **Une maison**,
**Un voyage**, **Un anniversaire**, **Une réussite**, **Un hommage**, **Notre parcours** (lieux numérotés et reliés : ajoutez ensuite vos lieux datés dans « Le lieu »). Un toucher sur une carte prérègle l'affiche pour cette
occasion : la **dédicace** et l'**ambiance** associée (thème, polices, gabarit, repère, papier, effets), dans les limites du type
d'affiche courant (sur une illustration, seuls les textes et la dorure s'appliquent). L'histoire remplace aussi les noms, mais
seulement s'ils sont vides ou encore ceux d'un exemple : vos noms saisis ne sont jamais écrasés ; la date que vous avez saisie est
conservée, jamais inventée. Le type d'affiche n'est jamais changé sans vous le dire : si l'occasion s'y prête mieux (**Un hommage** :
Carte + illustration), le message l'indique et vous gardez la main.

La dixième carte, **Mes textes seuls**, est une histoire vide : elle garde les textes que vous avez saisis et retire les textes d'exemple (ceux d'une affiche neuve et ceux des
histoires) ; tous les autres réglages (ambiance, polices, gabarit, lieu…) reviennent aux valeurs par défaut et toutes les lignes de « Vos textes » restent affichées. Un texte resté identique à l'exemple (par exemple « Blois »)
compte comme un exemple. Elle s'annule d'un geste.

Une histoire est un **raccourci appliqué une fois** : elle n'est pas mémorisée dans l'affiche, et tout reste modifiable ensuite. Elle
s'annule d'un seul geste, et se rétablit de même. Elle est aussi proposée au premier geste du parcours **Express** (§ 2.5).

### 6.3 bis. Jeux de textes

Dans **Vos textes**, le groupe **Jeux de textes** garde vos textes à part, pour une autre affiche ou pour les modifier hors de l'application :

* **Enregistrer mes textes** : titre, sous-titre, dédicace, noms, date, coordonnées saisies et légendes des deux lieux sont enregistrés sous le nom choisi (30 jeux au plus,
  dans l'appareil ; un nom déjà pris reçoit un numéro).
* **Restaurer** : remet ces textes sur l'affiche ouverte, sans toucher à l'ambiance, aux polices ni aux lieux ; un texte non vide rend sa ligne visible. **Annuler** revient en arrière.
* **.txt** (sur un jeu) ou **Exporter les textes en .txt** (affiche ouverte) : un fichier texte, une ligne « Nom : valeur » par texte (Titre, Sous-titre, Dédicace, Noms, Date,
  Coordonnées, Légende du lieu 1 et 2). Son nom contient le nom du jeu (ou le titre et les noms de l'affiche) et la date et l'heure de l'export : un export n'écrase jamais le précédent. Modifiez-le dans n'importe quel éditeur ; les lignes qui commencent par # sont ignorées.
* **Importer un fichier .txt** : pose les textes lus sur l'affiche ouverte (64 Ko au plus). Les noms sont reconnus sans tenir compte des accents ni de la casse ; un texte absent
  du fichier n'est pas modifié, un texte vide le vide.

### 6.4. Note sur les gabarits

Tous les gabarits n'affichent pas toutes les lignes. Souvenir et Polaroid, par exemple, n'affichent pas le
sous-titre : une note sous la ligne l'indique, avec un bouton « Passer au gabarit Cadre ».

Les réglages de textes (étapes L'histoire et L'allure) sont les mêmes pour les trois types d'affiche (Carte, Illustration, Carte + illus.).

### 6.5. Typographie


* **Styles typographiques** (une seule liste) : les anciens duos préassortis (Origine, Mariage, Voyage, Classique, Moderne, Chaleureux, Cartographe) et
  les styles à effets (voir plus bas), puis **Vintage** : le titre en grandes capitales condensées, la police du texte inchangée. Vintage est coché quand le
  titre est en Vintage (par défaut sur une affiche illustrée).
* **Police du titre** et **police du texte**, choisies séparément dans **Plus de réglages › Textes**. La police du titre propose d'abord **Vintage** :
  grandes capitales condensées, à la manière des affiches de voyage. Viennent ensuite « Comme le texte » et **quarante et une**
  familles, classées par catégorie : classiques (Playfair, Garamond, Fraunces, Lora, Baskerville, EB Garamond, Spectral, DM Serif, Old Standard),
  modernes (Montserrat, Jost, Raleway, Poppins, Nunito, Work Sans, Quicksand), affiche (Art déco, Bebas, Bangers, Oswald, Anton, Abril Fatface,
  Archivo Black, Limelight, Poiret One), manuscrites (Calligraphie, Satisfy, Courgette, Dancing Script, Pacifico, Caveat, Sacramento, Parisienne, Lobster),
  gravées (Cinzel, Cinzel Deco, Fell, Marcellus : lettres des inscriptions et des cartes anciennes) et **machine à écrire** (Special Elite, Courier Prime).
  Les cartes se filtrent par catégorie et montrent votre titre ou vos noms. Une police ne se télécharge que lorsqu'elle sert (aperçu des cartes ou affiche).
* **Règle de la police manuscrite** : elle n'est jamais mise en capitales ni espacée. Elle ne sert qu'à la dédicace,
  aux noms et aux légendes des deux lieux ; les autres lignes prennent la police du titre.

Toutes les polices sont incluses dans l'application : rien n'est téléchargé chez un tiers, et l'export utilise
exactement les polices de l'aperçu.

Choisir une police de titre ou un style typographique quitte le style Vintage. Une ambiance remet le style du titre sur **Auto** :
police choisie sur une affiche Carte, Vintage sur une affiche illustrée.

#### Style typographique et réglage par texte

* **Style typographique** (**L'allure › Réglages de l'allure › Typographie**) : dix-sept styles nommés dans la même liste que les anciens duos. Les sept duos
  (Origine… Cartographe) et six autres (Élégant, Livre, Géométrique, Manuscrit, Affiche, Machine à écrire) ne règlent que les polices ; Rétro, Néon, Gravure et
  Bande dessinée ajoutent l'**ombre** et le **contour** de tous les textes (Rétro : ombre franche ; Néon : halo lumineux ; Bande dessinée : lettres cernées).
  Un toucher règle d'un coup la police du titre et du texte, puis ces effets. **Annuler** revient à l'état d'avant. Le style n'est qu'un point de départ :
  chaque texte peut s'en écarter.
* **Réglage par texte** (**Textes › Réglage par texte**) : choisissez un texte (titre, sous-titre, coordonnées, dédicace, noms, date, légendes de la
  chronologie ; un point • signale ceux qui s'écartent du style), puis réglez-le seul : **police** (mêmes vignettes et mêmes catégories que « Police du titre », la rangée défile horizontalement), **graisse** (auto, normale,
  grasse), **italique**, **taille**, **couleur** et **opacité**, **ombre** (couleur, décalage horizontal et vertical, **flou**) et **contour** (couleur,
  épaisseur). Pour l'ombre et le contour, « Comme les autres » suit le style, « Aucun » les retire pour ce texte seul, « Réglé » les personnalise.
  **Revenir au style** efface les écarts du texte ; **Revenir au style … pour tous les textes** réapplique le style partout.
* Ces réglages valent pour toutes les affiches (Carte, Illustration, Carte + illustration), à l'aperçu comme à l'export. Les ombres et contours des modes
  illustrés et les plaques restent dans **Textes › Modes illustrés : ombre, contour et plaques**.

### 6.6. Couleurs des textes

* **Lettres** (**L'allure › Lignes du bas**, en bas du groupe) : **Auto** (couleur Texte du thème, par défaut), une teinte du nuancier ou une couleur libre ; elle vaut pour le titre comme pour les lignes du bas.
* **Ombre** (Plus de réglages) : **Auto** (aucune sur une affiche Carte, couleur du papier sur une affiche illustrée), aucune ou
  une teinte ; **décalage de l'ombre** de 1 à 12.
* **Contour** (Plus de réglages) : aucun (par défaut) ou une teinte.

La pastille Auto montre, en bas, la couleur que donne le thème actuel. Le style du titre et ces couleurs sont
communs aux trois types d'affiche. Sur une affiche Carte, ils s'appliquent aux lignes du gabarit : cartouche,
en-tête et pied de Souvenir, Voyage… La mention des sources n'est pas concernée.

### 6.7. Position des textes

* **Titre** (et sous-titre) : grille de 9 positions. Sur une affiche Carte, **Dans le gabarit** (par défaut) le
  laisse à la place prévue par le gabarit.
* **Lignes du bas** (dédicace, noms, date et coordonnées) : un bloc. **Auto** le place à l'opposé du titre sur une
  affiche illustrée, **Dans le gabarit** sur une affiche Carte, ou choisissez l'une des 9 positions.
* Sur une affiche Carte, un bloc sorti du gabarit est posé sur l'affiche, au-dessus de la carte, et sa place
  dans le gabarit reste vide. Choisissez une ombre ou un contour pour qu'il reste lisible. Dans le gabarit
  Lettres, le titre forme la carte : il reste en place.
* **Glisser sur l'aperçu** : un bloc posé sur l'affiche se déplace au doigt ou à la souris, aimanté sur les axes
  du centre et sur les positions de la grille. Au clavier : Tab jusqu'au bloc, flèches (1 %, Maj : 5 %), Origine
  pour revenir à la grille (affiche Carte : dans le gabarit), Échap pour sortir.
* Les positions sont propres à chaque type d'affiche : un titre déplacé sur une illustration ne bouge pas sur la
  carte.
* **Carte + illustration** : au-dessus de chaque grille, choisissez où poser le bloc : **Sur l'illustration** (par
  défaut ; en Vignette, **Dans la bande** sous la carte), **Sur la carte** ou **Toute l'affiche**. La grille et le
  glisser s'appliquent dans cette zone. Sur la carte, « Auto » remplace l'ombre par un contour couleur papier, plus
  lisible sur les rues. Un titre posé sur la carte n'a plus besoin d'une zone calme dans l'illustration : le prompt
  ne la demande plus.

**Mise en forme des lignes du bas** (carte « Lignes du bas », propre à chaque type d'affiche) :

| Mise en forme | Rendu |
| :--- | :--- |
| **Classique** (par défaut) | Dédicace, noms, puis date · coordonnées, empilés. |
| **Empilé** | Une information par ligne, les unes sous les autres : dédicace, noms, date, puis coordonnées. |
| **Ligne unique** | Dédicace · noms · date · coordonnées sur une seule ligne, réduite pour tenir. |
| **Souvenir** | À gauche, dédicace et noms séparés par un filet ; à droite, la date au-dessus des coordonnées. |
| **Carnet** | Aligné à gauche : noms en grand, filet court, dédicace en italique, date · coordonnées. |
| **Colonnes** | Date à gauche, dédicace et noms au centre, coordonnées à droite. |

* L'ordre des lignes (§ 6.9) s'applique à Classique, Empilé et Ligne unique ; les autres ont un ordre fixe. La légende des
  lieux numérotés suit sous le bloc. Les présentations (cartouche, bandeau, étiquette, filets) habillent aussi ces
  mises en forme.
* Sur une affiche Carte, choisir une mise en forme autre que Classique pose le bloc sur l'affiche, hors du gabarit.
  En Vignette, la bande sous la carte reste en Classique : une autre mise en forme pose le bloc sur la carte.

### 6.8. Présentation des textes

Chaque bloc a sa présentation, propre à chaque type d'affiche :

| Présentation | Rendu | Pour |
| :--- | :--- | :--- |
| **Texte seul** (par défaut) | Les lettres, avec leur ombre et leur contour. | Titre et lignes du bas. |
| **Cartouche** | Plaque couleur papier à double filet, façon carte ancienne. | Titre et lignes du bas. |
| **Bandeau** | Bande couleur papier sur toute la largeur de la zone, filets en haut et en bas. | Titre et lignes du bas. |
| **Étiquette** | Plaque couleur papier à coins coupés ; le trait suit la forme. | Titre et lignes du bas. |
| **Capsule** | Plaque pleine aux bouts arrondis, lettres couleur papier. | Titre. |
| **Filets art déco** | Sans fond : filet et filet fin au-dessus et au-dessous, petit losange au centre. | Titre et lignes du bas. |
| **Arc** | Titre courbé autour de la carte : au-dessus (grille en haut), ou au-dessous d'un cercle (grille en bas). | Titre ; médaillon rond ou en arche, gabarits Médaillon et Arche. |
| **Cachet** | Tampon rond : titre en couronne, sous-titre en bas, étoile au centre. | Titre. |
| **Vertical** | Titre pivoté le long d'un bord : de bas en haut à gauche, de haut en bas à droite. | Titre. |

* Sur une plaque (cartouche, bandeau, étiquette, capsule, cachet), les lettres gardent leur couleur si elle se lit sur le papier ;
  sinon elles prennent la couleur Texte du thème. Ombre et contour n'y sont pas utiles.
* L'arc suit la carte : il ne se glisse pas. Les autres présentations se glissent comme le texte seul.
* Sur une affiche Carte, choisir une présentation sort le bloc du gabarit et le pose sur l'affiche. En Vignette, elle
  pose le bloc sur la carte (la bande garde le texte seul).
* Une présentation sans objet ici (un arc sans médaillon, par exemple) est signalée : le choix est gardé, le bloc
  s'affiche en texte seul.
* Une affiche enregistrée avec l'ancien **Ruban** s'ouvre en **Capsule**.
* Cartouche, bandeau, étiquette et capsule sont encadrés d'un seul trait, à bonne distance du texte. Son style se règle dans **Plus de réglages** (§ 6.9).
* **Mises en page prêtes** (**L'allure › Titre et sous-titre**, en tête du groupe ; Carte et Carte + illustration) : Titre en cartouche sur la carte, Bandeau à la jonction
  (Haut / bas et Fondu), Titre en arc sur le médaillon, Cachet en coin. Elles règlent zone, position et présentation
  d'un coup ; « Annuler » revient en arrière.

### 6.9. Plus de réglages

Section repliable en bas de l'étape **L'allure**, ouverte d'office quand l'un de ses réglages est modifié (un duo ne
l'ouvre pas). Elle reprend les polices détaillées (§ 6.5), l'ombre et le contour (§ 6.6), la taille de chaque ligne
(§ 6.1), la coupure de la dédicace (§ 6.2) et le format des coordonnées, puis :

* **Plaques : fond et trait** — **Fond** du cartouche, du bandeau et de l'étiquette : **Auto** (couleur du papier) ou
  une teinte ; **Opacité du fond** de 0 à 100 % (92 % par défaut ; plus bas, l'illustration ou la carte transparaît).
  Les lettres gardent leur couleur si elle se lit sur ce fond, sinon elles prennent une encre lisible. Le lien
  **Fond, transparence et trait des plaques…**, sous les groupes **Titre et sous-titre** et **Lignes du bas**, ouvre directement ces réglages.
* **Trait** : style **Plein** (par défaut), **Double**, **Tirets**, **Pointillés** ou **Aucun** ; épaisseur
  × 0,5 à × 3 ; couleur **Auto** (encre de la plaque, couleur papier sur la capsule, couleur des lettres pour les
  filets art déco) ou une teinte ; **Éloignement du trait et du texte** × 0,5 à × 2,5 (marges intérieures de la
  plaque). S'applique au cartouche, au bandeau, à l'étiquette, à la capsule et aux filets ; le cachet garde ses filets.
* **Ordre des lignes** : ↑ et ↓ déplacent une ligne ; **Ordre du gabarit** revient à l'ordre prévu. Les gabarits à
  cartouche suivent cet ordre. Sur une affiche illustrée (et pour les blocs posés sur l'affiche), il s'applique dans
  chaque bloc : titre et sous-titre d'un côté, dédicace, noms, date et coordonnées de l'autre (la date et les
  coordonnées partagent une ligne, dans l'ordre choisi). Les gabarits Souvenir, Voyage et Deux lieux gardent leur
  disposition : l'ordre y est signalé sans effet.

**Onde sonore.** Sous le code QR, « Son et souvenir » propose une seconde section repliable, **Onde sonore** (les deux sont des sous-groupes de « Son et souvenir »). Une **onde** est le dessin d'un extrait de votre morceau, à poser sur l'affiche près du code QR.

* **Choisir un MP3** : touchez « Choisir un MP3 ». Le fichier reste sur votre appareil, rien n'est envoyé ; seule la forme de l'onde est gardée. Les autres formats (WAV, M4A…) sont refusés : convertissez-les d'abord en MP3 (40 Mo et 10 minutes au plus).
* **L'extrait** : 1 à 30 secondes, que l'on place avec « Début » et « Durée » sur la forme du morceau ; **Écouter l'extrait** le fait entendre (rien n'est enregistré).
* **Style** : barres arrondies, ligne symétrique ou cercle (autour de la carte avec le gabarit Médaillon). **Nombre de barres** : 40, 60, 80 ou 120 ; elles ne deviennent jamais plus fines que 0,3 mm à l'impression, l'application en trace moins si l'onde est petite et vous le dit.
* **Emplacement** : automatique, aux emplacements du gabarit, sous ou à côté du code QR, ou libre : mode **Modifier**, choix « Onde », puis glissez.
* **Légende, taille, couleur** (texte, filets ou repère). « Retirer l'onde » l'enlève. L'onde est propre à chaque affiche et n'entre pas dans les recettes.

---

### 6.10. Son et souvenir : un code QR sur l'affiche

Dans l'étape **L'histoire**, la section repliable **Son et souvenir** ajoute un petit code QR : en le scannant avec un
téléphone, on retrouve votre chanson, votre vidéo ou votre message.

1. **Contenu.** Choisissez **Lien** (une adresse qui commence par `https://` : chanson, vidéo, album) ou **Message**
   (un court texte, 300 caractères au plus). Un message ne dépend d'aucun lien qui pourrait disparaître. Un lien
   `http://` ou une autre adresse est refusé, et le code n'est alors pas dessiné.
2. **Légende** (facultative) : par exemple « Scannez pour écouter notre chanson », sous le code.
3. **Emplacement** : *Automatique* prend le premier coin libre de la carte (ni repère ni textes dessous) ; vous pouvez
   aussi choisir un coin. Toucher le code sur l'aperçu ouvre cette section. Pour le placer **où vous voulez**, voyez
   « Déplacer le code » plus bas.
4. **Taille** : de 20 à 50 mm de côté (22 mm par défaut), la même en 10 × 15 qu'en A4. La liste « lisible à
   l'impression » dit, pour chaque format, la taille d'un point du code : au-dessous de 0,5 mm, ou si le code prend trop
   de place sur l'affiche, un avertissement vous invite à l'agrandir ou à raccourcir le contenu.
5. **Couleur** : celle des textes, sinon noir si le contraste avec le papier est insuffisant. Sur papier sombre, le code
   reste sombre sur fond clair, pour que tous les téléphones le lisent.

Le code est calculé sur votre appareil : aucun service n'est contacté, ni pour le fabriquer ni pour l'exporter. Le papier,
les plis, les effets et la dorure ne passent jamais sous le code. Il suit le lien partagé, les sauvegardes et le fichier de
configuration. Dans une **Série**, chaque affiche a son code ; **Appliquer à toute la Série** copie celui de l'affiche
ouverte sur toutes les autres. Avant d'imprimer en quantité, scannez un tirage d'essai.

**Déplacer le code.** Touchez **Modifier**, puis touchez le code (il n'est déplaçable que
si le code est valide) et glissez le code sur l'affiche : il suit le doigt, garde sa taille et reste entier dans l'affiche,
à plus de 5 mm du bord (la zone de sécurité de l'impression maison), que son tracé soit affiché ou non. Près d'un coin
prévu par le gabarit (à moins de 3 % de l'affiche), il s'y **accroche** ; sur ordinateur, maintenez **Alt** pendant le
geste pour l'en empêcher. Au clavier, une fois le code sélectionné (Tab), les flèches le déplacent de 1 % de l'affiche
(Maj : 5 %) sans aimantation, et **Origine** le remet à un emplacement du gabarit. Un geste est une seule étape d'historique :
« Annuler » et « Rétablir » restituent la position exacte. Dans « Son et souvenir », l'emplacement affiche alors **Libre** ;
**Revenir à un emplacement** (ou le choix d'un coin, ou *Automatique*) rend la main au gabarit. Un avertissement apparaît si
le code recouvre le repère ou le cartouche. La position suit l'affiche (fraction de sa largeur et de sa hauteur : elle reste
au même endroit si vous changez de format), le lien partagé, les sauvegardes et la Série.

## 7. Étape 3 · L'allure

Chaque étape est en deux parties : l'**essentiel**, visible d'emblée, et **« Plus de réglages »**, une section
repliable. Celle-ci s'ouvre d'elle-même dès qu'un réglage qu'elle contient est actif (effet, ornement, calque
masqué…) : aucun effet appliqué ne reste caché.

### 7.0. Variantes

En tête de l'étape **L'allure**, la section **Variantes** montre neuf affiches tirées de la vôtre, au format de votre affiche : trois avec une autre carte (thème ou ambiance), six qui gardent votre carte et changent les polices, le gabarit, le papier, le repère, les ornements ou la dorure. Les vignettes arrivent une à une ; **un toucher adopte** la variante (une seule étape d'historique : « Annuler » revient en arrière). **Autres variantes** fait un nouveau tirage. Les textes et le lieu ne changent jamais ; une affiche illustrée n'a ni carte, ni gabarit, ni repère. Chaque vignette a un nom (« Variante 3 : thème Nuit, gabarit Médaillon ») ; au clavier, les flèches, Début et Fin parcourent la grille. Les variantes avec carte demandent l'accord aux services de carte.

### 7.0.1. Décrire en mots

Sous les Variantes, la section repliable **Décrire en mots** change l'allure de l'affiche d'après une phrase. L'intelligence
artificielle reste **la vôtre** : l'application rédige la demande, vous la lui transmettez, puis vous
rapportez sa réponse.

1. **Votre demande** : écrivez l'allure voulue (« plus chaleureuse, style années 50 », 400 caractères au plus).
   **Sujet de l'affiche** (facultatif, 120 caractères) : « mariage à Blois, été » aide l'IA à choisir l'allure ; il n'est
   transmis que si vous l'écrivez. **L'IA peut aussi régler** : des cases, décochées au départ, élargissent ce que l'IA a
   le droit de proposer ; sans case cochée, le prompt reste court et ciblé sur l'allure. **Composition** (affiche Carte +
   illustration : composition, forme, taille, position, jonction, échange carte et illustration), **Retouches de
   l'illustration** (zoom, luminosité, contraste, saturation, vieillissement, grain, papier jauni, aplats), **Style des
   textes** (lettres, ombre, contour, plaques, décors et position du titre, modèle du pied de page), puis, sur une affiche
   avec carte, **Ondes et loupe** (ondes de distance : espacement, couleur, étiquettes, style ; médaillon de loupe),
   **Mes ajouts et itinéraire** (aspect des zones, des annotations et de l'itinéraire déjà posés), **Créer des ajouts** (zones, mots et flèches) et **Créer un
   itinéraire** (l'IA nomme des lieux ; voir plus bas) et **Tracé et effets
   fins** (épaisseur des rues et de l'eau, rives, noms sur la carte, débord du cadre, ombres, trame, halo). Le prompt est volontairement très explicite (contexte de l'affiche, rôle de chaque réglage avec ses bornes et noms français, règles de cohérence et de lisibilité, exemple de réponse à deux propositions) ; une case cochée l'allonge (28 Ko au plus, toutes cochées) ; ce que vous ne cochez pas reste intact.
   **Déroulement avec l'IA** (comme pour le prompt de l'illustration), trois choix : **Guidé** (au départ) : l'IA propose trois
   directions d'allure, vous en choisissez une, elle pose ses questions en une fois (adaptées à votre affiche et aux cases
   cochées), résume ce qu'elle va changer et attend votre accord avant de répondre par le bloc JSON ; **3 options à
   choisir** : après la direction choisie, l'IA décide seule des détails et répond par trois propositions que vous
   comparez dans l'application avant d'en adopter une ; **Réponse directe** : l'IA répond tout de suite, sans question.
   Dans les deux premiers, vous pouvez lui demander ensuite un ajustement : chacun donne un nouveau bloc à coller.
2. **Copier le prompt**, puis collez-le dans votre IA. Le prompt contient votre demande, les réglages de **style** actuels
   et la liste de ce que l'IA a le droit de proposer (thèmes, polices, gabarits, papiers, effets, repères, ambiances,
   couleurs). Ni le lieu, ni le titre, ni les noms, ni la date, ni la dédicace n'y figurent. « Voir le prompt » l'affiche.
3. **Coller la réponse** (un toucher ; sinon, collez dans la zone de texte, la réponse est lue à l'instant) puis, au
   besoin, **Lire la réponse**. Peu importe le bavardage autour : seul le premier bloc JSON compte (20 Ko au plus).
4. **Ce qui va changer** : votre affiche d'**avant**, puis jusqu'à **trois propositions** en vignettes, chacune avec son
   titre, l'explication de l'IA et la liste des changements (« Thème : Souvenir → Nuit boréale »). Rien n'est appliqué à ce
   stade. Les variantes avec carte demandent l'accord aux services de carte, comme les Variantes.
5. **Adopter** la proposition choisie (une seule étape d'historique : **Annuler** revient exactement à l'affiche
   d'avant), ou **Abandonner**.

L'IA peut changer le **style** (thème, couleurs, gabarit, marge, papier, plis, polices, repère, tirage, effets, ornements,
calques, tailles de texte) et deux textes : le **sous-titre** et la **dédicace**. Avec les cases correspondantes, elle règle
aussi les ondes de distance et la loupe, l'aspect de **Mes ajouts** (teinte et opacité des zones, contour, couleur et
taille des annotations) et de **l'itinéraire** (affiché ou non, lissé ou droit, couleur, épaisseur, pointillés), et le tracé
fin de la carte. Elle ne déplace ni ne modifie jamais ce qui est déjà posé, et un réglage d'itinéraire est ignoré
s'il n'y en a pas sur l'affiche. Elle ne change jamais le type
d'affiche, les lieux, le titre, les noms, la date, le code QR ni le format. Sur une illustration seule, seuls le papier,
les plis, les polices, la dorure et les textes s'appliquent.

**Créer des ajouts** et **Créer un itinéraire** (deux cases facultatives, affiches avec carte) : l'IA ne donne **que des noms de lieux**, jamais de
coordonnées (« Place de la Concorde, Paris »). Avec la case itinéraire, elle peut proposer un **itinéraire** de 2 à 10 étapes (reliées en lignes droites ;
il remplace l'itinéraire actuel) ; avec la case ajouts, jusqu'à trois **zones** teintées sur des quartiers, communes ou parcs (traitement et couleur au
choix), et jusqu'à douze **mots** et **flèches** (40 caractères au plus par mot) ; les plafonds tiennent compte de ce qui est déjà
posé. La proposition liste ces ajouts et les lieux à chercher, mais **rien n'est cherché ni posé avant « Adopter »**. À
l'adoption, après votre accord aux services réseau (comme la recherche d'adresse), l'application cherche chaque lieu sur
OpenStreetMap (Nominatim), un à la fois, avec une préférence pour les environs du lieu de l'affiche. Elle pose alors tout en
**une seule étape**, que « Annuler » défait d'un coup, et recadre la carte sur ce qui vient d'être ajouté. Un **emplacement du cadre** remplace un nom de lieu : `@haut`, `@bas`, `@gauche`, `@droite`, `@centre`, `@haut-gauche`, `@haut-droite`,
`@bas-gauche`, `@bas-droite` (grille de 3 × 3 sur la carte visible, sans recherche, valable partout : l'IA ne connaît pas le lieu de
l'affiche). Un mot ou une flèche y est posé ; une zone y devient une ellipse d'un tiers du cadre. La carte n'est alors pas recadrée.
Le **repère** de l'affiche se désigne par `@repere` (sans recherche) : un mot sans lieu se place près du repère, et une flèche
doit avoir au moins un bout nommé (l'autre vaut alors le repère). Un lieu introuvable
laisse de côté l'ajout qui en dépend (une étape manquante est sautée ; moins de deux étapes, pas d'itinéraire) et vous en est
informé ; si aucun lieu n'est trouvé ou si le réseau est indisponible, l'affiche n'a pas changé et vous pouvez réessayer. Un
nom ambigu (« Café de Flore » sans la ville) peut tomber sur un autre lieu : la ville dans le nom aide, et les zones, mots et flèches se
retouchent ensuite dans **Mes ajouts**.

Chaque valeur que l'application refuse est **signalée** sous la proposition (« police « Comic Sans » : valeur inconnue,
ignorée » ; nombre hors bornes ; couleur qui n'est pas `#rrggbb` ; réglage sans effet sur ce type d'affiche) : rien n'est
corrigé en silence, et ce qui est valide dans la même proposition reste adoptable. Un texte peu lisible sur le papier
(contraste faible) est signalé. Une réponse coupée ou sans JSON affiche un message clair et ne change rien. Aucune
réponse n'est exécutée : c'est du texte lu, jamais du code.

### 7.0.2. Mes recettes

Une **recette** est une allure à garder : vous réglez l'affiche une fois, puis vous la réutilisez sur n'importe quelle autre.
Elle garde le gabarit, le thème, les couleurs, les marges, les effets, le papier, les plis, les ornements, le repère, le
style de l'itinéraire, le ciel, la typographie et les plaques (positions libres des textes comprises), le **type d'affiche**
et le **format**. Elle ne garde **jamais** le lieu, les textes, le code QR, l'onde sonore ni l'image.

* **Enregistrer** : ouvrez « Mes recettes » (étape L'allure), donnez un nom (ou laissez celui proposé), touchez
  **Enregistrer**. Une vignette montre l'allure sur l'affiche de Blois. 30 recettes au plus, dans ce navigateur.
* **Appliquer** : une seule étape d'historique ; le lieu, les textes et le reste de l'affiche ne bougent pas. Comme une
  recette peut changer le format, **maintenez « Comparer »** pour voir l'affiche avant ; **Annuler** la retire.
* **Lien** (🔗) : copie un lien `…#s=…` qui ne contient que ce qui diffère des réglages par défaut (150 à 400 caractères
  en général). Il n'y a pas de service de liens courts : le lien porte la recette elle-même, aucun serveur n'est utilisé.
  Ouvert, il applique la recette à l'affiche (étape annulable).
* **Fichier** (⤓) : un fichier `.cms-style.json` à partager ; **Ouvrir un fichier de recette** (ou le sélecteur de fichier
  d'affiche) l'applique et l'ajoute à vos recettes. Un fichier plus récent ou incomplet se lit sans erreur : réglages
  inconnus ignorés, réglages invalides remplacés par leur valeur par défaut.

### 7.1. Ambiances

Un toucher applique un ensemble assorti, en gardant le lieu et les textes :

| Ambiance | Thème | Polices | Gabarit | Repère | Papier et effets |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Mariage doré | Galerie Or & Noir | Marcellus / Calligraphie | Cœur | Alliances | Lisse |
| Naissance sauge | Sauge | Fraunces | Arche | Petits pieds | Grain |
| Carnet de voyage | Terracotta | Bebas / Jost | Voyage | Épingle | Kraft, trait crayon |
| Plan d'architecte | Plan d'architecte | Jost | Cadre | Point | Lisse, bâtiments en contour |
| Nuit en ville | Néon | Bebas / Jost | Fondu | Anneau | Lisse, lueur |
| Bord de mer | Marine | Marcellus / Jost | Polaroid | Ancre | Toile |
| Encre de Chine | Encre de Chine | Cinzel / Garamond | Médaillon | Cœur géométrique | Aquarelle, eau hachurée |
| Carte ancienne | Sépia vintage | Garamond | Cadre | Étoile | Ancien et plis, lignes d'eau, parcs hachurés, échelle, rose des vents, graduations |
| Soirée de gala | Prestige Onyx & Or | Marcellus / Garamond | Médaillon | Alliances | Lisse, lueur, dorure |
| Risographie | Risographie | Bebas / Jost | Voyage | Épingle | Grain, surimpression riso, bâtiments pointillés |
| Lettres de ville | Crème & Encre | Bebas / Jost | Lettres | Point | Grain |
| Notre quartier | Souvenir | Garamond | Cadre | Cœur | Lisse, halo, quartier en relief |
| Souvenir | Souvenir | Playfair | Souvenir | Cœur | Lisse (rendu par défaut) |

Une ambiance désactive les effets qu'elle ne cite pas. Elle ne change que ce qui existe dans le type d'affiche en
cours : sur une affiche **Illustration**, le thème, les polices, le papier et la dorure (ni gabarit, ni repère, ni
effets de carte) ; sur une affiche **Carte + illustration**, tout sauf le gabarit (la composition en tient lieu). Le
message indique ce qui a changé. Tout reste modifiable ensuite, et « Annuler » revient en arrière.

### 7.2. Thème

La section **Thème** de l'étape L'allure est repliée par défaut (elle rappelle le thème en cours) : touchez-la pour la
déplier ; son état est mémorisé. Seize thèmes, filtrables par catégorie (**Clairs**, **Sombres**, **Couleurs**) : Souvenir, Galerie Or & Noir,
Prestige Onyx & Or, Blanc minimaliste, Crème & Encre, Nuit boréale, Sépia vintage, Sauge, Terracotta, Rose poudré,
Automne, Marine, Encre de Chine, Plan d'architecte, Néon, Risographie.

**Couleurs d'après une image** (pour les trois types d'affiche) : **Une photo** (un coucher de soleil, un bouquet,
la façade de la maison…) ou, sur une affiche illustrée, **L'illustration** importée. L'application en tire six
couleurs dominantes et en fait un thème, en version **Claire** ou **Sombre** : papier, textes et carte s'accordent
à l'image. La photo ne quitte pas l'appareil et n'est pas conservée.

Un **contrôle de contraste** avertit quand, à l'impression, les rues principales ressortent mal sur la terre, quand
le texte manque de contraste avec le papier, ou quand le repère se distingue mal. Il sert surtout pour les couleurs
personnalisées : aucun thème fourni ne le déclenche.

### 7.3. Polices

Les polices sont à l'étape **L'allure** (§ 6.5).

### 7.4. Papier

**Lisse**, **Grain**, **Aquarelle**, **Kraft**, **Toile**, **Ancien** (papier jauni, bords roussis, rousseurs). Sur
une affiche illustrée, **Papier jauni sur l'illustration** teinte l'image comme un vieux papier. La
case **Plis d'une carte dépliée** ajoute les plis d'une carte routière, avec n'importe quel papier. Le papier
figure à l'identique sur l'aperçu et sur l'export.

**Dorure** (sous le papier, pour tous les types d'affiche) : textes, filets, contours et repères prennent un reflet
métallique tiré de leur propre couleur (l'or devient feuille d'or, le blanc argent, le terracotta cuivre). À
l'impression, c'est une illusion de dorure.

**Composition (Carte + illustration)** : à l'étape **L'allure › Composition**, selon la composition choisie :

* **Forme** (Médaillon : de la carte ; Vignette : de l'illustration) : Rond, Cœur, Arche, **Carré**, **Rectangle**.
* **Taille** de la forme : 20 à 150 %. **Position horizontale** et **verticale** : 0 à 100 %, libres ; choisir Haut / Centre / Bas rend la main à la composition. **Remettre taille et position** revient aux valeurs de la composition.
* **Ligne de jonction** (Haut / bas, Côte à côte, Fondu) : déplace la limite entre l'illustration et la carte, de 15 à 85 %.
* **Échanger carte et illustration** : Médaillon, la carte devient le fond et l'illustration entre dans la forme ; Vignette, l'illustration devient le fond encadré et la carte entre dans la petite forme ; Haut / bas et Côte à côte, les deux zones permutent ; Fondu, la carte couvre l'affiche et l'illustration émerge du bas. Le titre courbé (Arc) n'est pas proposé tant que les rôles sont échangés.

### 7.5. Plus de réglages

**Gabarit**

| Gabarit | Composition |
| :--- | :--- |
| **Souvenir** | En-tête sur une ligne (ville et date à gauche, coordonnées à droite), carte rectangulaire, dédicace en grand et noms en italique. |
| **Cadre** (par défaut d'une nouvelle affiche) | Carte dans un double filet, cartouche centré dessous. |
| **Fondu** | Carte pleine page, fondue vers le papier en bas et sur les bords, texte posé sur le fondu. |
| **Médaillon**, **Cœur**, **Arche** | Carte découpée dans un cercle, un cœur ou une fenêtre en arche ; contour fin optionnel (« Contour de la forme »). |
| **Voyage** | Carte pleine largeur, ville en très grand alignée à gauche ; pensé pour une police d'affiche condensée. |
| **Polaroid** | Carte carrée, large marge basse, dédicace en tête du texte. |
| **Deux lieux**, **Ciel**, **Lettres**, **Frise** | Voir le § 8. |

* **Marge (passe-partout)** : 3 à 12 % de l'affiche (aussi pour la composition Vignette d'une affiche Carte +
  illustration ; le **Contour de la forme** vaut aussi pour son Médaillon).
* **Touche d'or** : applique un or `#C5A059` au fleuve, aux grands axes, au repère ou aux filets.
* **Tracé** : **Épaisseur des rues** (× 0,5 à × 2,5) et **Mise en valeur des cours d'eau** (× 0,5 à × 3).
* **Hiérarchie des voies** : trois curseurs (× 0,25 à × 3), multipliés par l'épaisseur des rues : **Grands axes**
  (boulevards, avenues, voies rapides), **Rues de quartier** et **Chemins**. Des grands axes forts sur des rues fines
  font ressortir la structure de la ville.
* **Densité** : **Complète** (toutes les voies), **Sans chemins**, **Allégée** (sans chemins ni voies de desserte),
  **Essentielle** (grands axes et rues principales seulement) : une affiche plus aérée, même pour une grande ville. Le
  curseur Chemins se masque quand la densité les retire.
* **Bout du trait** : **Arrondi** (par défaut), **Carré** (angles vifs, esprit plan d'architecte) ou **Net** (bouts
  coupés, jonctions biseautées).
* **Ponts et tunnels** : **Ponts soulignés** trace chaque pont entre deux filets fins, comme sur les plans anciens. Les
  **tunnels** (rues, métro et tramway) sont **Estompés** (par défaut), en **Pointillés** ou **Masqués**.
* **Ligne de côte** : un trait à l'encre de l'eau le long des rives (curseur, **Sans** par défaut) ; **Double trait**
  ajoute un second filet côté rive, comme sur les cartes marines. Sans effet sur l'eau en contour ou avec le riso.
* **Noms sur la carte** : **Quartiers et lieux-dits**, **Cours d'eau et plans d'eau**, **Grandes rues**, chacun à cocher ;
  **Taille des noms** (× 0,6 à × 2) dessous. Les noms s'écrivent dans la police de l'affiche, le long des rues et des
  rivières, jamais à l'envers. Un nom qui en chevauche un autre, ou le repère, n'est pas écrit : augmentez le zoom pour en
  voir davantage. Avec le moteur Fichier, seuls les noms présents dans le fichier importé apparaissent.
* **Débord** : **L'eau déborde sur le passe-partout** prolonge les rivières, les lacs et la mer au-delà du cadre de la
  carte ; l'eau s'efface en s'éloignant. **Portée du débord** (3 à 20 % de la largeur de la carte) apparaît avec l'option.
  **Le repère dépasse de la carte** laisse le repère entier quand il est près du bord. Même rendu à l'aperçu et à
  l'export, sur les deux moteurs. Sur une affiche **Carte + illustration**, l'eau déborde sur l'illustration ou le papier
  (pas sur une carte en fondu) ; l'eau s'efface à partir de la forme de la carte (cercle, cœur, arche).
* **Orientation** : tourne la carte autour de son centre (−180 à 180°) pour mettre une rue, un fleuve ou une côte à
  l'horizontale ; la valeur indique le sens du pivot (« 30° vers l'est » : le haut de l'affiche regarde 30° à l'est du
  nord). **Nord en haut** la redresse. La rose des vents montre toujours le vrai nord ; sur une carte tournée, les
  graduations gardent leurs lignes mais pas leurs valeurs. Glisser la carte suit toujours le doigt.
* **Perspective** : incline la carte de 0 (**À plat**, par défaut) à 45° : le haut s'éloigne, comme vu d'un avion. Le
  repère et les noms restent droits, à leur place sur la carte. Même rendu à l'aperçu et à l'export, sur les deux moteurs ;
  l'eau ne déborde pas d'une carte en perspective, et les graduations restent celles de la carte à plat.

**Effets de tracé** (cumulables)

| Effet | Rendu | Conseil |
| :--- | :--- | :--- |
| Eau hachurée | Hachures à 45° dans l'eau. | Avec Encre de Chine. |
| Bâtiments en contour | Bâtiments au trait fin au lieu de l'aplat. | Esprit plan d'architecte. |
| Trait crayon | Rues tracées deux fois, légèrement décalées, comme une esquisse. | Carnet de voyage. |
| Lueur | Halos lumineux sous les rues. | Thèmes sombres seulement : sur fond clair, une note le signale. |
| Ville la nuit | La carte passe à la nuit (fond bleu nuit, eau plus sombre) et ses rues s'allument selon leur classe : grands axes en lumière de sodium vive, rues de quartier plus douces, chemins à peine éclairés, avec la lueur des réverbères. | Sur tous les thèmes : seule la carte change, le papier et les textes gardent le thème. Les noms sur la carte et la légende suivent. |
| Lignes d'eau gravées | Cinq contours parallèles autour des rives, comme sur les cartes gravées anciennes. | Carte ancienne. |
| Bâtiments pointillés | Points en quinconce sur les bâtiments. | Sans effet avec « Bâtiments en contour », qui l'emporte. |
| Parcs hachurés | Hachures croisées dans les parcs. | Le calque Parcs doit être affiché. |
| Eau en contour | Rives tracées d'un trait, sans aplat. | Sans effet sur les hachures, que le contour remplace. |
| Parcs en contour | Parcs tracés au trait fin. | Le calque Parcs doit être affiché. |
| Surimpression riso | L'eau imprimée comme une plaque à part, décalée. | Thème Risographie. |
| Ombres portées des bâtiments | Chaque bâtiment projette son ombre, d'autant plus longue qu'il est haut. **Direction des ombres** (« vers le sud-est ») et **Longueur** (× 0,25 à × 3) se règlent dessous. | Le calque Bâtiments doit être affiché. Hauteur lue dans les données ; sinon, 6 m. |
| Trame en demi-teinte | La carte se dissout en points d'imprimerie : des points à la couleur du papier grossissent jusqu'à se rejoindre. **Départ de la trame** : **Bords du cadre** ou **Autour du repère** ; **Taille des points** (× 0,5 à × 2,5) ; **Étendue** (10 à 60 %). | Esprit sérigraphie ou journal ; se combine avec le halo du souvenir. |
| Aquarelle | L'eau et les parcs peints au lavis : deux passes transparentes légèrement décalées (bords irréguliers), une auréole plus sombre le long des bords et le grain du pigment ; les rues restent un trait d'encre net par-dessus. | Carnet de voyage. Agit sur l'eau et les parcs en aplat seulement ; sans effet sur l'eau avec la surimpression riso. |

**Tirage** (dans **Effets**) : la carte entière tirée selon un procédé d'atelier, après le dessin, avec les deux moteurs.
Les repères, textes et ornements restent à leurs couleurs.

| Tirage | Rendu | Astuce |
|---|---|---|
| Cyanotype | Fond bleu de Prusse, traits réservés en clair, comme un tirage au soleil. | Les couleurs du thème ne comptent plus sur la carte : choisissez un papier clair. |
| Néon | Fond de nuit ; grands axes roses, petites rues bleu glacier, avec leur lueur. | Superbe avec un repère clair. |
| Linogravure | Deux tons à l'encre des textes : traits épaissis, entailles ondulées dans l'eau et les grands aplats. | Un thème contrasté marque mieux l'eau. |
| Taille-douce | Gravure en tailles horizontales, d'autant plus épaisses que le ton est foncé. | Rendu le plus fin à l'export, en grand format. |

**Autour du repère**

* **Halo du souvenir** : la ville se dissout en s'éloignant du lieu.
* **Quartier en relief** : les rues proches prennent la couleur du repère.
* **Forme du halo** (avec le halo) : **Cercle** (le halo d'origine), **Cœur**, ou **Tracé au doigt** : la carte passe en
  Modification et vous tracez d'un seul geste le contour du halo (au clavier : **Entrée** pose un cercle autour du repère,
  **Échap** annule). **Retracer le halo au doigt** recommence le contour. Le contour est enregistré en latitudes et
  longitudes : il suit le cadrage, le zoom et le format.
* **Couleur en dégradé** : la carte prend la couleur du repère autour du lieu, puis passe au gris neutre en
  s'éloignant. Avec un tirage, le dégradé est appliqué avant le tirage.
* **Rayon autour du repère** (10 à 60 % de la largeur de la carte) : visible seulement avec l'un de ces trois effets
  (halo, quartier en relief, couleur en dégradé).

**Ornements** : **Échelle graphique**, **Rose des vents**, **Graduations** (latitude et longitude au bord de la
carte).

* **Style de la rose des vents** (avec la rose) : **Marine** (la rose d'origine), **Ancienne** (trente-deux aires,
  fleur de lys au nord), **Minimale** (une flèche dans un cercle), **Étoile** (quatre branches effilées).
* **Bordure graduée** : le bord de la carte en cases noires et blanches, une case par fraction de minute d'arc, avec les
  valeurs aux pas ronds, comme sur les cartes anciennes. Sur une carte rectangulaire, ni tournée ni en perspective ;
  avec les graduations, leurs valeurs passent dans la bordure.
* **Cartouche ancien** : le titre et les coordonnées du repère dans un cadre à coins rentrants et enroulements, en
  bas à droite (centré en bas d'une carte ronde ; pas sur un cœur).
* **Légende des calques affichés** : eau, rues et chaque calque visible, avec sa couleur (aplat ou trait), en haut à
  gauche. Elle suit les calques que vous affichez ou masquez.

L'échelle reste en bas à gauche et la rose en haut à droite : chaque ornement a son coin.

**Calques** (groupe de l'allure, au même niveau que « Éléments de la carte », hors de « Plus de réglages ») : trois sous-groupes — **Mes ajouts** (tout en haut), **Calques de la carte** (un bloc par calque, ci-dessous) et **Ordre des calques**. Un bloc par calque : **Eau**, **Parcs et espaces verts**, **Bâtiments**, **Voies ferrées**. Rues et
eau sont toujours tracées ; les trois autres s'affichent ou se masquent, et un calque masqué replie ses réglages.

* **Traitement** : **Aplat** (par défaut), **Hachures** (eau, parcs), **Pointillés** (bâtiments) ou **Contour** (le
  calque n'est plus qu'un trait le long de ses bords). Le traitement règle les effets de tracé correspondants (« Eau
  hachurée », « Parcs hachurés », « Bâtiments pointillés », « Bâtiments en contour », « Eau en contour », « Parcs en
  contour ») : les deux endroits restent toujours d'accord.
* **Intensité** (15 à 100 %) : fond la couleur du calque dans la terre, pour un calque discret sans changer de teinte.
* **Couleur** : la teinte du calque, la même que dans **Personnaliser les couleurs**.

Trois calques sont masqués par défaut :

* **Métro et tramway** : un trait plein et fin, à l'encre de la couleur des voies ferrées.
* **Nature** : zones humides et terres agricoles (champs, vergers, vignes), sous les parcs, d'une teinte plus pâle que la
  leur. Les bois et les prairies restent dans **Parcs et espaces verts**.
* **Ferries** : les traversées en tirets, à l'encre de l'eau.

Chacun a son curseur **Intensité**. Avec le moteur Fichier, ils n'apparaissent que si le fichier importé contient ces objets.

**Ordre des calques** : la liste va du dessus vers le dessous (par défaut : rues, voies ferrées, bâtiments, eau, parcs et
nature). Glissez une ligne à la souris, ou utilisez ses flèches **Monter** et **Descendre** (au doigt, au clavier). Les
calques liés suivent leur groupe : la nature avec les parcs, la ligne de côte et les ferries avec l'eau, les ombres avec
les bâtiments, le métro avec les voies ferrées. Astuce : les bâtiments au-dessus des rues donnent un plan en îlots
pleins ; l'eau au-dessus de tout efface les ponts. **Ordre d'origine** rétablit l'ordre par défaut.

**Personnaliser les couleurs** : douze teintes modifiables une à une (papier, terre, eau, parcs, bâtiments, rues
principales, rues secondaires, chemins, voies ferrées, texte, filets, repère).

**Mention complète des sources** : cochée par défaut, elle inscrit « © contributeurs OpenStreetMap » (et
« OpenFreeMap © OpenMapTiles » avec le moteur GPU). Décochée, une mention minimale (« © OpenStreetMap ») reste
toujours inscrite : les licences des données l'exigent.

**Mes ajouts** (à la fin du groupe Calques) : ce que vous ajoutez vous-même à la carte, dans une seule liste.

* **Ajouter** : **+ Zone dessinée** (un contour d'un seul geste sur la carte), **+ Quartier par son nom** (« Montmartre, Paris » : son contour est demandé à OpenStreetMap, après votre accord réseau, et la carte se centre sur lui), **+ Flèche** (glissez du départ vers la pointe, plusieurs flèches de suite, **Terminer** ou **Échap** pour finir) ou **+ Mot** (écrit à la main, police Courgette, puis touchez l'endroit). Trois zones et douze annotations au plus. Au clavier, **Entrée** pose une flèche vers le repère ou le mot au centre de la carte.
* **Déplacer un ajout** : en **Modification** (bouton Modifier), touchez directement une zone, un mot ou une flèche sur l'affiche : sa retouche s'ouvre (poignées sur les sommets d'une zone ou les bouts d'une flèche). Glissez une poignée pour la déplacer, ou l'ajout entier ; les flèches du clavier le décalent, **Suppr** le retire, **Échap** termine. Un geste est une étape annulable. Un texte ou un autre élément touché garde la priorité ; **Retoucher sur la carte** ouvre aussi cette retouche depuis la liste.
* **La liste** : une ligne par ajout. Touchez-la pour la choisir et voir ses réglages ; **Visible / Masqué** retire l'ajout de l'affiche (aperçu, export, vidéo) sans le supprimer ; **Retirer** le supprime.
* **Réglages de l'ajout choisi** : pour une zone, son nom, son **traitement** (Aplat, Hachures ou Contour), sa couleur (Repère, Eau, Parcs, Rues, Filets, ou **Personnalisée** : une teinte de votre choix), l'opacité de la teinte, le contour et **Écrire le nom sur la carte** (désactivé par défaut) ; pour une flèche ou un mot, sa couleur (les mêmes choix, dont **Personnalisée**) et sa taille (× 0,6 à × 2), et le texte d'un mot ; pour une flèche en plus, l'**épaisseur** du trait (× 0,5 à × 3), le **trait** (Plein, Tirets, Pointillé), la **pointe** (Ouverte, Pleine, Sans pointe) et la **courbure** (Courbe ou Droite). **Dupliquer** pose une copie décalée ; **Reprendre les réglages communs** efface les réglages propres.
* **Réglages communs** : couleur, opacité et contour des zones, couleur et taille des annotations. Ils valent pour tout ajout qui n'a pas de réglage propre : une affiche enregistrée avant cette fonction reste identique.
* **Choisir sur la carte** / **Retoucher sur la carte** : ouvrent la Modification pour toucher un ajout directement sur la carte (le plus haut sous le doigt est choisi ; toucher à côté vide la sélection) et lui montrent des poignées. Glissez une poignée (un sommet de zone, une extrémité de flèche) ou l'ajout entier ; touchez un autre ajout pour le choisir, touchez à côté pour terminer. **Suppr** retire l'ajout, les **flèches du clavier** le décalent (**Maj** : plus loin), **Échap** termine. Chaque geste est un seul changement : « Annuler » le défait d'un coup.

Les ajouts sont enregistrés en latitudes et longitudes : ils restent à leur place quand vous changez de cadrage, de zoom ou de format, et restent dans le cadre de la carte. Ils se dessinent au-dessus des calques de la carte (zones après la trame, annotations après les ornements) ; leur ordre entre eux est celui de la liste.

### 7.6. Réglages dépendants

Un réglage qui n'a pas de sens dans le contexte est masqué (rayon sans halo, numérotation avec un seul lieu…). Un
réglage activé mais empêché par un autre choix reçoit une note d'une ligne et un bouton qui fait la bascule
(« Afficher les parcs », « Retirer le contour », « Voir les thèmes sombres »…). Cette bascule s'annule comme tout
autre changement.

---

## 8. Gabarits particuliers : Deux lieux, Ciel, Lettres, Frise

### 8.1. Deux lieux

Deux cartes sur la même affiche (par exemple « Notre rencontre » et « Notre mariage »), chacune avec son cadrage,
son repère, ses coordonnées et sa légende.

* Choisissez le lieu à modifier dans **Le lieu › Lieu édité** (Lieu 1 / Lieu 2), ou touchez l'autre carte de
  l'affiche (bouton « Modifier le lieu 2 »). La recherche, le repère et le cadrage s'appliquent au lieu choisi.
* Les légendes se saisissent dans **Le lieu › Deux lieux** (Légende du lieu 1, Légende du lieu 2).
* Une seule carte est interactive à la fois ; l'autre est une image figée, redessinée quand ses réglages changent.
* Ce gabarit n'affiche qu'un repère par carte : ni lieux supplémentaires, ni itinéraire.
* Avec le moteur Fichier, la seconde carte n'affiche que les données importées : pour deux villes éloignées,
  préférez le moteur Vectoriel GPU.

### 8.2. Ciel du jour J

Un disque des étoiles visibles au-dessus du repère principal, à la date et à l'heure choisies, puis la carte en
bandeau et le texte. Les réglages sont dans **Le lieu › Ciel du jour J** (groupe visible avec le gabarit Ciel) :

| Réglage | Valeur |
| :--- | :--- |
| Date et heure | Heure locale du lieu ; proposée d'après la date de l'affiche, à 22 h. |
| Fuseau horaire | Celui de l'appareil à cette date, ou de UTC−12 à UTC+14 par demi-heure. |
| Constellations, grille de repérage | Activées par défaut. |
| Lune et sa phase, planètes visibles | Activées par défaut (Mercure, Vénus, Mars, Jupiter, Saturne). |
| Voie lactée | Désactivée par défaut. |

Le nord est en haut et l'est à gauche, comme quand on lève les yeux. La Lune et les planètes ne sont dessinées
que si elles sont au-dessus de l'horizon.

> **Astuce** — Pour un ciel de naissance, saisissez l'heure exacte et choisissez le fuseau du lieu de naissance
> (et non celui de l'appareil) si vous préparez l'affiche depuis un autre pays.

### 8.3. Lettres

Le nom de la ville, en capitales géantes de la police du titre, est découpé dans la carte : la ville n'apparaît
qu'à travers les lettres. Dans l'aperçu, la carte se déplace sous les lettres. Les autres lignes sont dans le
cartouche, dessous. Un titre court (Paris, Lyon, Nice) donne les lettres les plus grandes.

### 8.4. Frise (Road Trip)

La carte principale, parcourue par vos lieux, et la **frise chronologique** de leurs étapes : un point numéroté par lieu, la **date** au-dessus
et le **nom** au-dessous. En portrait, la frise est une bande horizontale sous la carte ; en paysage, une colonne verticale à droite de la carte.

* Les lieux se saisissent dans **Le lieu › Plusieurs lieux** (nom et date de chacun, ordre modifiable ↑ ↓, jusqu'à six lieux) : la frise suit
  exactement la liste. Les pastilles de la carte portent les mêmes numéros ; la numérotation est donc toujours active (la case
  « Numéroter les lieux » disparaît) et la frise **remplace la légende** du cartouche.
* **Relier les lieux par un trait** (droit ou en arc, plein ou pointillé) dessine le parcours sur la carte.
* Un nom trop long pour sa case est d'abord **réduit** (jusqu'à 70 %), puis **tronqué** par « … ». Un lieu sans nom s'affiche « Lieu 3 » ;
  sans date, seul le nom apparaît.
* Il faut au moins **deux lieux** : avec un seul, la frise reste vide et le panneau le rappelle. Ce gabarit n'est pas proposé par
  **Variantes** ni par **Décrire en mots** (il dépend de vos lieux). Il n'existe pas pour une affiche Illustration.

---

## 9. Affiches illustrées

### 9.1. Le principe

L'application **ne génère pas d'image**. Elle rédige un **prompt** pour l'IA de votre choix.
L'IA livre une illustration de la ville sans aucun texte ; vous l'importez, l'application la cadre, la retouche et
pose le titre avec de vraies polices. Aucune clé, aucun service tiers : le mode Illustration n'envoie aucune requête.

### 9.2. Étape « Prompt »

| Option | Valeurs |
| :--- | :--- |
| Pistes à proposer à l'IA | Facultatives, 8 au plus : saisies (« Château, port, vignobles… »), trouvées dans la carte ou dans Wikipédia. |
| Moment de la journée | Au choix, aube, matin, midi, couchant, nuit. |
| Saison | Au choix, printemps, été, automne, hiver. |
| Palette | Proposée par l'IA, thème de l'affiche, ou couleurs d'une photo. |
| Langue du prompt | Français ou English. |

**Trouver des pistes dans la carte** relève les monuments, cours d'eau, plans d'eau, sommets, parcs et paysages
autour du lieu, et en propose six. Touchez une piste pour l'ajouter. Avec le moteur Fichier, les pistes viennent
des données importées ; avec le moteur GPU, des tuiles de la carte (avec votre accord réseau).

**Chercher aussi dans Wikipédia** (désactivé par défaut) ajoute le bouton **Lieux remarquables (Wikipédia)** : les
articles de Wikipédia situés autour du lieu, les plus connus en tête (à Blois : le château, puis la cathédrale).
Seules les coordonnées du lieu sont envoyées à Wikipédia, avec votre adresse IP, et seulement quand vous touchez le
bouton. Hors ligne, le bouton est grisé ; les pistes de la carte restent disponibles.

Le prompt reprend le titre et le sous-titre de l'affiche, les proportions du format choisi et la position du
titre, où l'IA doit laisser une zone calme. Il interdit tout texte et toute marge, et demande à l'IA de vérifier
son image. **Copier le prompt**, collez-le dans votre IA, répondez à ses questions, puis touchez **« J'ai mon
image : l'importer »**.

> **Astuce** — Choisissez le format et l'orientation (étape L'objet) *avant* de copier le prompt : les proportions
> demandées à l'IA en dépendent.

### 9.3. Étape « Image »

Quatre façons d'importer l'image : **glisser-déposer** sur la zone ou sur l'affiche, **Ctrl + V** (⌘ + V), bouton
**Coller l'image** (proposé quand le navigateur le permet ; il demande l'accès au presse-papiers), ou **Choisir un
fichier**. Formats : **PNG, JPEG ou WebP**, 40 Mo au plus, 64 px de côté au moins.

L'image est ré-encodée dans le navigateur : ses métadonnées, coordonnées GPS comprises, sont écartées. Elle reste
sur l'appareil.

**Qualité d'impression** : pour chaque format, l'application calcule la résolution effective selon le cadrage et
le zoom. Le format choisi est mis en avant.

| Note | A4, A3, 50 × 70 cm | 10 × 15 cm |
| :--- | :--- | :--- |
| Bonne | ≥ 200 ppp | ≥ 300 ppp |
| Juste | ≥ 140 ppp | ≥ 200 ppp |
| Insuffisante | en deçà | en deçà |

**Agrandir ×2 dans le navigateur** lisse l'image puis renforce légèrement ses contours, à l'export seulement. Cela
améliore la note, mais n'invente aucun détail.

**Cadrage** : **Remplir l'affiche** ou **Image entière** (bandes de la couleur du fond), zoom de 30 à 300 %,
déplacement et pincement sur l'aperçu (**Modifier**, choix Illustration, § 3.3), **Recentrer**.

**Retouches** : luminosité, contraste et saturation (−50 à +50), **filtre vintage** (aucun, léger, marqué),
**Grain**, **Aplats** (couleurs réduites, effet sérigraphie). **Papier jauni** est rangé avec le papier, étape
Style (§ 7.4).

Sur l'aperçu, les boutons flottants **+**, **−** et **Recentrer** agissent sur l'illustration. Sur téléphone,
l'image est verrouillée comme la carte : touchez-la pour la déplacer, puis **Terminer**.

**Remplacer** importe une autre image ; ✕ retire l'illustration (« Annuler » la retrouve).

### 9.4. Les textes d'une affiche illustrée

Les réglages de textes sont les mêmes que pour une affiche Carte (§ 6.1 à 6.7), et chaque réglage y agit de la même façon :
dédicace sur une ou deux lignes, taille de chaque ligne (date et coordonnées gardent chacune la leur), légende des
lieux numérotés en Carte + illustration. Chaque type d'affiche garde ses propres positions de textes. Sur une
affiche illustrée, le titre est **Vintage** par défaut (« Titre automatique », indiqué sous les polices du titre), avec une ombre à la couleur du papier, et il se place sur l'illustration. Sa position
est reprise dans le prompt, pour que l'IA laisse cette zone calme. Un chevauchement (bloc du bas sur le titre,
texte sur la carte) est permis, mais signalé.

L'étape L'allure garde, sans carte, ce qui agit sur l'affiche : ambiances, thème (papier et couleur Auto des
textes), couleurs d'après l'illustration ou une photo, papier, plis et dorure.

L'étape **Le lieu** reste proposée (sans placement sur la carte ni zoom) : la ville et le lieu de rencontre donnent le
titre, les coordonnées inscrites sur l'affiche et les pistes que l'application lit autour du lieu pour le prompt.

### 9.5. Carte + illustration

La section Illustration de l'étape L'allure commence par un sous-étape **Composition** :

| Composition | Disposition | Options |
| :--- | :--- | :--- |
| **Médaillon** | Illustration en pleine page, carte dans une forme. | Forme : rond, cœur, arche ; position : haut, centre, bas. |
| **Vignette** | Carte encadrée, illustration dans une arche en haut à droite, textes dans une bande sous la carte (ou posés sur la carte, § 6.7). | — |
| **Haut / bas** | Illustration en haut, carte en bas. | Moitié · moitié, ou deux tiers · un tiers. |
| **Côte à côte** | Illustration à gauche, carte à droite. | L'affiche passe en paysage ; une autre composition rend l'orientation d'avant. |
| **Fondu** | La carte émerge du bas de l'illustration. | — |

La phrase transmise au prompt pour cette composition est affichée. Pour accorder la carte à l'image : étape L'allure,
**Couleurs d'après une image**, **L'illustration** (version claire ou sombre). Le choix **Carte** ou **Illustration** de
La sélection au toucher (§ 3.3) choisit le calque cadré : zoom, recentrage et Modification agissent alors sur la carte ou sur l'illustration (la
carte reste en place pendant que l'illustration est cadrée). À l'inverse, la palette « Thème de l'affiche » de l'étape
Prompt transmet les couleurs de la carte à l'IA.

Tous les réglages de la carte restent disponibles, sauf les ambiances et les gabarits, remplacés par la
composition. Gestes : en médaillon, glisser hors de la carte déplace l'image, dans la carte déplace la carte ; en
vignette, glisser sur l'arche déplace l'image.

### 9.6. Où est mon illustration ?

L'image est conservée dans le navigateur ; l'affiche n'en garde que la référence. Elle est retrouvée au
redémarrage, à la restauration d'une affiche et après « Annuler ». Elle peut manquer :

* sur un autre appareil ou un autre navigateur ;
* à l'ouverture d'un **lien partagé** (il ne contient jamais l'image) ;
* après un nettoyage du navigateur : Safari efface les données d'un site non installé après 7 jours sans visite.

L'application affiche alors « Illustration à importer » avec le nom et la taille de l'image attendue, et l'export
est désactivé. Réimportez la même image : elle est reconnue (« Illustration retrouvée »), et le cadrage et les
retouches sont conservés.

> **Astuce** — Pour garder une affiche illustrée en lieu sûr, téléchargez son fichier d'affiche avec la case
> « Inclure les illustrations dans les fichiers » cochée (§ 10.4).

---

## 10. Étape 4 · L'objet

### 10.1. Relecture : ce qui a changé

En tête de l'étape, la liste des réglages qui s'écartent des valeurs par défaut, partie par partie (repère, lieux,
itinéraire, image, typographie, positions et tailles des textes, papier, couleurs, effets, ornements, ciel, tracé et
calques, rendu), en clair : « Effets de tracé : Trait crayon · Lueur ». Le lieu, le cadrage, vos textes,
le gabarit et le thème ne sont pas comptés. **Voir** ouvre le réglage ; **Réinitialiser** ne rétablit que cette
partie (« Annuler » revient en arrière) ; **Tout réinitialiser** rétablit tout (§ 11.3).

### 10.2. Rendu

**Orientation** : portrait ou paysage, pour tous les gabarits. En paysage, la carte occupe la gauche et le texte une
colonne à droite.

**Format d'impression** et **type de fichier** :

| Format | Ordinateur | iPhone, iPad, Android |
| :--- | :--- | :--- |
| A4 (par défaut) | 2480 × 3508 px, 300 DPI | identique |
| A3 | 3508 × 4961 px, 300 DPI | 3391 × 4795 px, 290 DPI |
| 50 × 70 cm | 5315 × 7441 px, 270 DPI | 3346 × 4685 px, 170 DPI |
| 10 × 15 cm (tirage photo) | 1181 × 1772 px, 300 DPI | identique |

Sur les grands formats, la résolution est abaissée pour respecter la limite de mémoire des images de l'appareil ;
elle est annoncée sous le choix du format et sur le bouton d'export. 170 DPI suffisent pour une affiche de
50 × 70 cm regardée à plus d'un mètre. Une affiche plus grande montre la même zone, plus détaillée : rien n'est
agrandi.

* **Image PNG** : sans perte, avec sa résolution inscrite dans le fichier.
* **Document PDF** : une page à la taille exacte d'impression, contenant l'affiche en JPEG haute qualité.

**Renfort pour l'impression** (étape L'objet › Rendu ; **Aucun** par défaut) : imprimée à la maison sur du papier glacé, une affiche claire (carte en
gris pâles, illustration pastel, image voilée) sort souvent délavée et peu contrastée : un écran rétroéclairé la montre plus vive que l'encre. Trois
niveaux corrigent le fichier exporté, sans toucher à l'aperçu :

| Niveau | Effet | Pour |
| :--- | :--- | :--- |
| **Léger** | Gris clairs un peu plus nets, couleurs à peine relevées. | Une affiche déjà soutenue, ou une imprimante qui rend bien. |
| **Marqué** | Les tons clairs foncent nettement, les niveaux sont étirés, les couleurs gagnent en éclat. | Le choix habituel d'une carte pâle sur papier glacé. |
| **Fort** | Même retouche, plus appuyée. | Une image très voilée ; à comparer sur un essai avant un tirage en nombre. |

La retouche s'adapte à l'affiche : le **blanc du papier reste blanc**, un **papier teinté** (crème, kraft…) garde sa teinte, une **affiche sombre** n'est
presque pas modifiée, et le **code QR** reste noir et blanc, donc lisible. Elle s'applique aux PNG comme aux PDF, et à toutes les affiches d'une
Série. Le réglage est enregistré avec l'affiche et repris dans les recettes ; le parcours en cinq gestes le propose aussi à l'étape du format.
Si l'impression sort trop soutenue, redescendez d'un niveau ; si elle reste pâle alors que le fichier est bon, vérifiez d'abord dans le logiciel de
l'imprimante que le **type de papier** correspond au papier chargé (papier glacé photo, et non papier ordinaire).

**Zone de sécurité** (étape L'objet, « Plus de réglages ») : la case trace sur l'aperçu un pointillé à 5 mm du bord, la marge que la plupart des
imprimantes de bureau n'impriment pas. Il n'apparaît jamais dans l'export. Si un texte ou un repère y entre, une
alerte le nomme et conseille d'augmenter la marge. En 10 × 15 cm, la mention des sources y reste toujours : imprimez
« sans marge » sur papier photo, ou confiez le tirage à un laboratoire.

**Voir l'affiche au mur** : l'affiche dans un cadre (chêne, noir, blanc, doré), avec ou sans passe-partout, sur un
mur au choix (blanc cassé, sauge, terracotta, béton, nuit). L'image se télécharge.

**Lumière sur l'affiche** (étape L'objet, section Aperçu, bouton « Lumière sur l'affiche ») : l'affiche s'ouvre en plein écran sur
un **mur noir**, dans un cadre fin avec son ombre, éclairée par une source de lumière douce. Sans souris ni capteur, la
lumière dérive lentement toute seule.

* **Les options sont cachées** derrière le bouton discret ⚙ (en bas à droite) : **Eau** (allumée d'office : l'eau ondule et
  reflète la lumière), **Lumières de la ville** (les rues et les bâtiments scintillent ; allumées d'office seulement sur une
  affiche à fond sombre) et **l'ambiance** : sur une affiche claire, **« Assombrir et allumer la ville »** la fond vers sa version
  de nuit ; sur une affiche sombre, **« Éclaircir l'affiche »** la relève et éteint la ville.
* **Déplacer la lumière** : à l'ordinateur, bougez la souris au-dessus de l'affiche. Sur téléphone, **inclinez l'appareil** : sur
  iPhone, touchez d'abord **« Activer l'effet de lumière »** et acceptez la demande de Safari (le site doit être en HTTPS) ;
  « Recalibrer » prend la position actuelle pour référence. Sans autorisation, ou sans capteur, **glissez le doigt** sur l'affiche.
* **Mouvement réduit** : si votre appareil demande de réduire les animations, l'effet reste figé sur une image fixe, sans rien
  d'animé. Si le navigateur ne sait pas faire le rendu WebGL, une version plus simple (reflets en CSS) prend le relais.
* Tout est calculé sur votre appareil. Avec le moteur GPU, la carte (et sa version de nuit, ses masques d'eau et de lumières)
  est rechargée depuis OpenFreeMap, comme à l'export.

**Vidéo en boucle** (étape L'objet, section « Vidéo en boucle ») : un fichier **MP4** de 4 secondes où un rayon de lumière
balaie l'affiche, avec une légère inclinaison, et qui tourne en boucle sans à-coup. Choisissez le format (**4:5**, 1080 × 1350, pour
une publication ; **Story**, 1080 × 1920) et le fond (mur clair, mur sombre, papier kraft), touchez **Créer la vidéo** : le fichier,
d'environ 1,5 Mo, est calculé sur l'appareil en quelques secondes, se lit sur iPhone, Android, iMessage et WhatsApp, et se télécharge
ou se partage. Toutes les affiches sont possibles, illustration comprise. Si le navigateur ne sait pas créer de vidéo MP4, le
message l'explique : exportez alors l'image fixe de l'affiche.

**Néon qui clignote** (avec le tirage **Néon**) : pendant la boucle, le néon de la carte bourdonne légèrement et connaît
quelques sautes de courant, comme une enseigne : il s'éteint presque puis se rallume. Coupez l'option pour un néon fixe.

**Lien Présentoir** (étape L'objet, « Plus de réglages », partage, bouton « Copier le lien Présentoir ») : pour offrir l'affiche.
La personne qui ouvre le lien voit un écran « Une affiche vous attend » et un bouton **Découvrir** ; en le touchant, elle accepte
le chargement de la carte depuis OpenFreeMap (avant, rien n'est chargé), puis découvre l'affiche éclairée, sans aucun menu ni lien vers
l'atelier. Le lien n'écrit rien dans le navigateur de la personne (ni
Mes affiches, ni fichier téléchargé) tant qu'elle ne le décide pas. Les affiches illustrées (l'image n'est pas dans le lien) et
celles du moteur Fichier ne peuvent pas être offertes ainsi.

### 10.3. Mes affiches

L'affiche **ouverte** est celle que vous modifiez ; la ligne « Affiche ouverte » en haut de Mes affiches rappelle son nom et son état :
**✓ à jour** ou **● modifications non enregistrées**. Ses modifications sont gardées automatiquement dans le navigateur (brouillon) ;
**Enregistrer** en fige la version de référence.

* **Enregistrer** met à jour l'affiche ouverte, sans ressaisir son nom (**Ctrl + S**, ⌘ + S, partout). Une affiche encore sans nom
  reçoit celui que vous saisissez (par défaut : le titre et les noms). 100 affiches au plus.
* **Enregistrer sous…** crée une copie sous un autre nom, qui devient l'affiche ouverte ; la première reste telle qu'enregistrée.
  Le nom d'une **autre** affiche demande une confirmation avant de la remplacer.
* **Abandonner les modifications** revient à la dernière version enregistrée. C'est une étape de l'historique : « Annuler » rend
  les modifications.
* **Chaque affiche de la liste** porte son état : **✓ à jour**, ou **● modifiée** quand elle garde des modifications non enregistrées
  (par exemple une affiche quittée sans l'avoir enregistrée). L'affiche ouverte est repérée par « Ouverte ».
* **Ouvrir** reprend une affiche de la liste : elle devient l'affiche ouverte, et « Annuler » revient sur ses propres
  modifications (chaque affiche garde son historique, 50 étapes au plus). L'affiche quittée est gardée.
* **⋯** ouvre les autres actions d'une affiche :
  * **Renommer** (le nom d'une autre affiche est refusé) ;
  * **Dupliquer** : « Nom (copie) », sans changer l'affiche ouverte ;
  * **Remplacer par l'affiche en cours** : enregistre sur une affiche **déjà existante** le travail de l'affiche ouverte. Une
    confirmation montre les deux vignettes (avant → après) ; le message qui suit propose **Annuler** pendant 10 secondes, qui remet
    tout comme avant ;
  * **Télécharger le fichier** de cette affiche ;
  * **Mettre à la corbeille**.
* **Rechercher** et **Trier** (récentes, nom, anciennes) apparaissent dès 4 affiches. Le lien **Mes affiches**, en bas du panneau, mène
  à cette section depuis n'importe quelle étape.
* **Corbeille** : une affiche supprimée y reste **30 jours**, sans compter dans la limite de 100, puis disparaît d'elle-même.
  **Remettre** la replace dans Mes affiches (sous un nom libre) ; **Supprimer** l'efface pour de bon ; **Vider la corbeille** demande
  deux appuis. Sa taille est indiquée, avec un avertissement au-delà de 25 Mo. Supprimer l'affiche ouverte la laisse à l'écran, sans nom.

Une affiche enregistrée garde le lieu, le cadrage, les repères et l'itinéraire, les textes et leurs tailles, le
gabarit, les couleurs, les polices, les effets, les ornements, le papier, le ciel et les réglages de
l'illustration. Elle ne garde pas le moteur cartographique ni les données importées du moteur Fichier, à
réimporter.

### 10.4. Fichier d'affiche (étape L'objet, Mes affiches)

| Bouton | Fichier produit |
| :--- | :--- |
| **Exporter l'affiche ouverte** | `affiche-<nom>.json` : fichier d'une affiche, avec son identifiant et sa date de mise à jour. |
| **Choisir des affiches…** puis **Exporter la sélection** | `mes-affiches-<date>.json` : les affiches cochées. |
| **Tout exporter** | `mes-affiches-<date>.json` : toutes les affiches de Mes affiches. |
| **Importer un fichier** | Voir ci-dessous. |

**Importer** ne remplace jamais rien sans votre choix. Un fichier d'une seule affiche **nouvelle** est appliqué à l'affiche ouverte
(« Annuler » pour revenir). Dans tous les autres cas, un encadré liste les affiches du fichier avec leur situation (nouvelle, déjà
présente et identique, plus récente, plus ancienne, différente, même nom qu'une autre) et un choix par affiche :

* **Ajouter** (affiche nouvelle) ;
* **Remplacer l'existante** : l'affiche prend le contenu du fichier (et, si elle est ouverte, l'écran le suit : « Annuler » le défait) ;
* **Garder les deux** : la copie reçoit un nom libre (« Nom (2) ») ;
* **Ignorer** ; **Ouvrir sans enregistrer** (fichier d'une seule affiche).

Les affiches déjà présentes sont reconnues par leur identifiant. « Tout remplacer », « Garder les deux » et « Tout ignorer »
règlent d'un coup celles qui existent déjà. Les fichiers d'avant (sans identifiant) restent lisibles : ils sont reconnus par leur nom.

Avec la case **Inclure les illustrations dans les fichiers** (cochée par défaut), les images voyagent avec le
fichier, plus lourd. Sans elle, il faudra réimporter les images sur l'autre appareil. Un fichier abîmé ou étranger
est refusé sans rien modifier.

> **Astuce** — Les affiches enregistrées restent dans ce seul navigateur. Faites de temps en temps un export de tout :
> c'est le seul moyen de les retrouver après un nettoyage du navigateur ou un changement d'appareil.

### 10.5. Partager par lien

**Copier le lien de l'affiche** encode toute l'affiche (sans le moteur) dans l'adresse elle-même : rien n'est
envoyé à un serveur. À l'ouverture du lien, l'affiche est reconstituée, et « Annuler » retrouve celle du
destinataire. Le lien contient le lieu et les textes (la mention le rappelle sous le bouton) : partagez-le avec des personnes de confiance. Un itinéraire
de plus de 400 points n'est pas inclus, et l'illustration jamais.

### 10.6. Exporter

Le bouton **Exporter l'affiche HD** indique les dimensions, le format, la résolution et le type de fichier.
L'affiche est entièrement recalculée à pleine résolution : elle est identique à l'aperçu, en plus net. Le
téléchargement démarre, puis un encart montre l'aperçu, le nom du fichier, la taille d'impression, les pixels, la
résolution, le poids et d'éventuels avertissements (tuiles manquantes, police de secours). Il propose
**Télécharger**, **Partager** (partage natif du téléphone) et **Masquer l'aperçu**.

Si le téléchargement ne démarre pas (sur certains téléphones), faites un appui long sur l'image, puis
« Enregistrer l'image ».

> **Astuce** — Pour imprimer chez vous, choisissez « Taille réelle » ou « 100 % » dans la fenêtre d'impression, et
> non « Ajuster à la page ».
>
> **Astuce** — Une impression pâle sur papier glacé ? Choisissez **Marqué** dans **Renfort pour l'impression** (étape L'objet › Rendu), exportez
> de nouveau et comparez avec l'essai précédent.

Noms des fichiers : `affiche-carte-blois-300dpi.png` en A4, `affiche-carte-blois-a3-300dpi.pdf`,
`affiche-carte-blois-10x15-300dpi.png`… ; `affiche-illustration-…` pour une affiche illustrée.

### 10.7. Séries : « Les villes de notre vie »

Une **Série** réunit 3 à 6 affiches (12 au plus) au style commun : seuls les lieux, les textes et les dates changent. Dans **L'objet › Séries** : **Créer une Série à partir de cette affiche** (son style devient le style commun), puis **Ajouter un lieu** (recherche, puis titre et date). La liste montre les affiches en vignettes ; **↑ ↓** les réordonnent, **✕** en retire une, un toucher l'ouvre dans les quatre étapes. Une barre en tête du panneau rappelle la Série ouverte : un réglage de **style** (thème, gabarit, polices, effets, format…) s'applique à **toute la Série** (« Ce réglage change les N affiches de la Série »), un réglage de **lieu ou de texte** à **cette affiche seule**. **Exporter la Série** produit un fichier par affiche (`serie-<nom>-<n>-<ville>.png`, 10 × 15 cm ou A4, PNG ou PDF), avec la progression « 3 / 6 » et un bouton **Annuler** ; **En une archive .zip** les réunit en un seul fichier (utile si le téléphone demande d'autoriser plusieurs téléchargements). **Enregistrer la Série** l'écrit tout de suite dans ce navigateur (elle s'enregistre aussi à chaque modification) ; **Télécharger le fichier** produit un fichier relu par **Importer une Série** (pas de lien partagé : trop long). **Quitter** rend l'affiche que vous aviez avant la Série. Annuler / rétablir suivent l'affiche ouverte.

---

## 11. Annuler, comparer, réinitialiser

### 11.1. Annuler / Rétablir

Jusqu'à 50 étapes, avec les boutons de la barre d'actions ou au clavier. Les changements rapprochés (moins de 300 ms)
forment une seule étape. Le moteur cartographique n'entre pas dans l'historique. Chaque affiche de Mes affiches garde le sien (au plus 50 étapes
et 2 Mo), conservé après un rechargement. Ambiances, modèles, liens ouverts et réinitialisation s'annulent tous.

### 11.2. Maintenir pour comparer

Après un changement de thème ou de palette, d'ambiance, de modèle de texte, d'effet, d'ornement, de plis ou de
papier, la comparaison devient possible. Sur écran tactile, **maintenez le doigt sur l'affiche**. Sur ordinateur, le bouton
**Comparer** apparaît dans la barre d'actions (son nom complet, au survol : « Maintenir pour
comparer avec « Souvenir » », « … : avant l'ambiance « Soirée de gala » »…). Tant que vous maintenez (souris, doigt, ou Espace / Entrée), l'affiche
montre l'état d'avant, avec un badge « Avant… » ; relâché, votre choix revient. Rien n'est enregistré pendant la
comparaison. La comparaison n'est plus proposée dès que vous modifiez de nouveau le même réglage ; un changement de titre ou de
cadrage ne l'efface pas.

### 11.3. Réinitialiser

Le bouton **Tout réinitialiser**, en bas de la relecture de l'étape L'objet (§ 10.1), rétablit tous les réglages par défaut : lieu (Blois) et cadrage, gabarit, thème, couleurs,
repère, polices, textes, marge, épaisseurs et calques, et le moteur revient au Vectoriel GPU. Un premier appui
affiche « Confirmer ? » pendant 4 s ; un second réinitialise et **replie l'ensemble des groupes** du panneau (Variantes, Ambiances, Villes et cadrage, Plus de réglages, Rendu, Séries…), ce repli étant mémorisé par appareil. Sont conservés : l'accord aux services tiers, les données
importées (repassez au moteur Fichier pour les retrouver), Mes affiches, les illustrations et la taille de
l'interface. « Annuler » revient en arrière (sauf pour le moteur). Pour ne rétablir qu'une partie (effets, positions
des textes…), utilisez son bouton **Réinitialiser** dans la relecture.

---

## 12. Raccourcis clavier

| Touche | Action | Où |
| :--- | :--- | :--- |
| Ctrl / ⌘ + Z | Annuler | Hors des champs de texte |
| Ctrl / ⌘ + Maj + Z, Ctrl + Y | Rétablir | Hors des champs de texte |
| Ctrl / ⌘ + S | Enregistrer l'affiche ouverte dans Mes affiches | Partout |
| Ctrl / ⌘ + V | Coller une illustration | Modes illustrés, hors des champs de texte |
| ← → / Début / Fin | Changer d'étape | Sur la barre des étapes |
| ↑ ↓ | Agrandir ou réduire le panneau | Sur la poignée (téléphone) |
| Flèches (Maj : × 5) | Déplacer la carte de 10 % (50 %) | Carte du moteur Fichier, atteinte par Tab |
| + / − | Zoomer d'un demi-cran | Carte du moteur Fichier |
| + / − / 0, flèches | Zoomer, ajuster à l'écran, déplacer l'affiche agrandie | Affiche seule (Aperçu) |
| Entrée | Poser le repère au centre | Carte du moteur Fichier, en mode placement |
| Flèches (Maj : × 5), Origine, Échap | Déplacer un bloc de texte, revenir à la grille, sortir | Titre ou bloc du bas d'une affiche illustrée |
| Espace / Entrée maintenue | Comparer avant / après | Sur le bouton de comparaison |
| Ctrl / ⌘ + K, / | Rechercher un réglage (palette de commandes) | Partout ; « / » hors d'un champ de texte |
| ↑ ↓ / Début / Fin, Entrée | Choisir un résultat, l'appliquer | Dans la recherche |
| Double-clic | Écrire un texte sur l'affiche | Texte de l'affiche, en modification |
| Entrée / Échap | Valider / annuler l'écriture | Barre d'écriture |
| Alt maintenu | Glisser sans aimantation | Texte ou code QR, en modification |
| Échap | Fermer une fenêtre, la liste des résultats, la recherche ou l'affiche seule | — |

---

## 13. Vie privée, hors ligne et données conservées

**Ce qui part sur le réseau**, et seulement après votre accord :

| Service | Quand | Ce qu'il reçoit |
| :--- | :--- | :--- |
| OpenFreeMap | Affichage et export de la carte (moteur Vectoriel GPU) | Votre adresse IP et les zones de carte affichées |
| Nominatim | Chaque recherche d'adresse, et le diagnostic | Votre adresse IP et le texte recherché |

Rien d'autre ne quitte l'appareil : ni les photos (palette), ni les illustrations, ni les fichiers importés. Les
polices et la librairie cartographique sont servies par l'application elle-même.

**Ce que le navigateur conserve** (sur cet appareil seulement) :

| Donnée | Effacée par « Tout réinitialiser » |
| :--- | :--- |
| L'affiche en cours | Oui (remise aux valeurs par défaut) |
| Mes affiches (100 au plus) et corbeille (30 jours) | Non |
| Les illustrations importées | Non ; les images qui ne servent plus à aucune affiche sont effacées automatiquement |
| L'accord aux services tiers | Non |
| Les préférences d'affichage (apparence et taille de l'interface, zone de sécurité, sections ouvertes, onglet d'Inspirez-moi) | Non |
| Les données importées du moteur Fichier | Non, mais elles ne sont pas conservées d'une visite à l'autre |

**Travailler sans réseau** : installez l'application lors d'une première visite en ligne, puis utilisez le moteur
Fichier avec un fichier déjà téléchargé. Le mode Illustration fonctionne aussi hors ligne.

---

## 14. Astuces

* **Commencer vite** : choisissez une ambiance, puis changez seulement le lieu et les textes.
* **Avant l'export final**, jetez un œil aux textes (étape L'histoire) : un texte réduit y est signalé en orange.
* **Un cadrage précis** : zoomez au maximum, posez le repère, puis dézoomez jusqu'au cadrage voulu. Le repère ne
  bouge pas avec la carte.
* **Comparer deux thèmes** : appliquez-en un, puis maintenez « Comparer » pour revoir le précédent.
* **Voir l'affiche comme imprimée** : bouton **Aperçu** (œil) de la barre d'actions, puis « Voir l'affiche au mur ».
* **Thèmes sombres** : ajoutez la Lueur ; sur papier sombre, la dorure ressort particulièrement.
* **Dédicace longue** : passez-la sur deux lignes plutôt que de réduire sa taille.
* **Couleurs d'un souvenir** : une photo du jour J dans « Couleurs d'après une image » donne une affiche unique.
* **Affiche illustrée** : choisissez le format avant de copier le prompt, et visez une note « Bonne » pour le format
  d'impression.
* **Garder ses affiches** : « Tout exporter » en fichier, illustrations incluses.
* **Offrir une affiche modifiable** : envoyez le lien, ou le fichier d'affiche si elle est illustrée.
* **Choisir une ville proposée** recentre la carte et remplit le titre : faites-le avant de saisir vos textes. Avec
  le moteur Fichier, cela retire aussi les données importées.

---

## 15. Dépannage

| Symptôme | Cause probable | Solution |
| :--- | :--- | :--- |
| « Carte indisponible → Diagnostiquer » | Réseau absent ou filtré, service momentanément injoignable. | Touchez **Diagnostiquer** ; passez au moteur Fichier si OpenFreeMap reste injoignable. |
| « Page ouverte dans un aperçu intégré » | Le fichier a été ouvert depuis une messagerie ou une visionneuse, qui bloque le réseau et les téléchargements. | Ouvrez l'adresse dans le navigateur (Chrome, Safari, Firefox). |
| La carte reste vide avec le moteur Fichier | Aucun fichier importé (les données ne sont pas conservées d'une visite à l'autre). | **À propos et dépannage › Importer un fichier de données**. |
| La mer n'apparaît pas (moteur Fichier) | Le moteur Fichier ne trace pas le trait de côte marin. | Utilisez le moteur Vectoriel GPU pour une ville côtière. |
| « Carte GPU suspendue » | Le téléphone a repris la mémoire graphique. | Patientez un instant : la carte revient seule, puis relancez l'export. |
| « Trop de recherches » | Limite du service Nominatim. | Attendez une minute, ou saisissez des coordonnées (§ 4.4). |
| Export désactivé (affiche illustrée) | Aucune illustration, ou illustration introuvable dans ce navigateur. | Importez ou réimportez l'image (§ 9.6). |
| Le téléchargement ne démarre pas | Navigateur mobile restrictif. | Appui long sur l'image de l'encart, puis « Enregistrer l'image » ; ou bouton **Partager**. |
| Résolution abaissée (A3, 50 × 70) | Limite de mémoire des images sur téléphone. | Exportez depuis un ordinateur pour obtenir la résolution maximale. |
| « ⚠ certaines tuiles ont pu manquer » | Connexion lente pendant l'export. | Relancez l'export. |
| « Police de secours » dans le résultat | Une police n'était pas chargée à temps. | Relancez l'export. |
| Le texte passe sous le bord à l'impression | Imprimante de bureau, marge non imprimable. | Activez la zone de sécurité (§ 10.2) et augmentez la marge. |
| Le lien partagé n'a pas l'illustration | Le lien ne contient jamais l'image. | Envoyez le fichier d'affiche, illustrations incluses. |
| « Enregistrement impossible : espace du navigateur plein » | Trop d'affiches ou d'illustrations stockées. | Videz la corbeille ou supprimez des affiches, après un export de tout. |

---

## Licences et attributions

Le code de l'application est sous licence MIT. Les données cartographiques sont © contributeurs OpenStreetMap
(ODbL) ; le schéma des tuiles est © OpenMapTiles (CC-BY 4.0), servi par OpenFreeMap. Les affiches produites
doivent porter l'attribution « © contributeurs OpenStreetMap », complétée de « OpenFreeMap © OpenMapTiles » avec le
moteur Vectoriel GPU : l'application l'inscrit par défaut, et une mention minimale reste toujours présente. Les
polices sont sous SIL Open Font License, et les données du ciel viennent de d3-celestial (BSD-3). Voir le
[README](README.md) pour le détail.
