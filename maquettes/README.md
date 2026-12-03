# Maquette de la lumière (Horizon 5, #168, décision D14)

Page autonome **hors de l'application** : ni `src/`, ni `dist/`, ni service worker. Sa validation conditionne le lot 3 (#169) : rien n'entre dans l'application avant.

```
maquettes/
  index.html                    la page (CSS et JS en ligne, aucune requête réseau)
  assets/                       affiche jour et nuit, masques (dorure, eau, lumières, lumières a/b), hauteur du papier
  outils/generer-assets.mjs     génère assets/ de façon reproductible (canvas 2D, graine fixe)
```

## Ouvrir la page

Il faut une origine http(s) : `mask-image` (CSS) et les textures WebGL refusent `file://`.

| Où | Comment | Capteur iPhone |
|---|---|---|
| Ordinateur | `node scripts/serve.mjs maquettes 8000` puis http://127.0.0.1:8000/ | n.a. (pointeur) |
| Téléphone, même réseau | idem, mais `serve.mjs` n'écoute que `127.0.0.1` : passer par un tunnel ou la préversion ci-dessous | **non** : Safari ne donne `requestPermission()` qu'en HTTPS |
| Préversion HTTPS | à l'ouverture d'une pull request, `pages.sh` publie `…/pr-N/maquettes/` (HTTPS) | oui |

La publication ne concerne que les préversions de pull request, jamais la racine du site ni `/classique/`.

Régénérer les images (Playwright de `npm ci` ; sur cette machine `CHROMIUM_PATH=/opt/pw-browsers/chromium`) :
`node maquettes/outils/generer-assets.mjs`

## Ce que la page permet de juger

- **Effets** : dorure (reflet spéculaire), eau (ondulation lente, reflet mouvant), lumières de la ville (scintillement de points chauds), jour et nuit (fondu selon l'inclinaison ou un curseur). Un seul à la fois, ou « Combiner les effets » ; grain du papier en option.
- **Paliers** : 1 = CSS (`radial-gradient` blanc chaud, `mix-blend-mode` `overlay` ou `soft-light`, limité au masque par `mask-image`, grain en `overlay`) ; 2 = WebGL (un quad, affiche jour, affiche nuit, masques, hauteur du papier, Blinn-Phong). Bascule instantanée pour comparer.
- **Commande** : `DeviceOrientationEvent` (bouton « Activer l'effet de lumière », `requestPermission()` dans un geste sur iPhone, recalibrage), repli au doigt, pointeur sur ordinateur.
- **`prefers-reduced-motion`** : effet figé sur une image fixe (lumière immobile, pas d'ondulation, de scintillement, de boucle ni de capteur) ; case « Simuler » pour l'essayer sans changer le système.
- **Boucle de 4 s** (lot 3) : un rayon balaie l'affiche, inclinaison 3D ±6°, sans couture (tout est périodique, le rayon entre et sort hors cadre).
- **Fluidité** : bandeau en direct (i/s, p50, p95 des durées d'image) et banc de mesure (6 cas × 2 paliers × 4 s, lumière pilotée par script) avec relevé en Markdown à copier. Seuil : p95 ≤ 20 ms. Les durées sont celles de `requestAnimationFrame` (cadence visible), pas un temps GPU.
- **Gabarit de la décision** : texte à compléter puis à coller dans la revue (onglet Horizon 5) et dans #169.

Écart avec l'énoncé : les masques sont **produits par script** (pas dessinés à la main) sur une affiche fictive « Port-Ancre » ; la hauteur du papier est un 4e canal de texture (R : relief, G : phase de scintillement des lumières), les masques étant des PNG à alpha.

## Éléments de décision provisoires (à confirmer sur appareils)

Constat de conception et mesures **sans GPU** (Chromium headless, rendu logiciel : seul l'ordre de grandeur CSS/WebGL est utile, pas les chiffres) :

- **Dorure** : le CSS donne un lustre doux et continu ; le WebGL donne le scintillement de feuille (relief du papier). C'est l'effet où le palier 2 se voit le plus.
- **Eau** : le CSS ne peut que superposer des rides (moiré par `transform`) et un reflet ; seul le WebGL déforme l'affiche.
- **Lumières** : le CSS suffit (deux demi-masques qui scintillent en opacité) ; WebGL plus fin (une phase par point) pour un surcoût faible.
- **Jour et nuit** : fondu d'opacité, trivial en CSS.
- Cumul : le CSS seul tient 60 i/s pour chaque effet isolé, mais s'effondre dans le banc quand tout est combiné ou en boucle ; sur matériel réel, à relever.

Hypothèse de travail : **CSS d'abord** (jour et nuit, lumières, dorure), puis **WebGL pour la dorure et l'eau** si le relevé p95 ≤ 20 ms tient sur l'Appareil S2x et l'iPhone ; un seul effet à la fois au départ. À remplacer par le relevé réel.

## Critères de clôture (issue #168)

- [ ] Page essayée sur l'Appareil S2x (fait, relevé dans `DECISION.md`) et un iPhone (à faire), relevés de fluidité joints à l'issue.
- [ ] Décision de l'effet et du palier inscrite dans la revue et dans #169.
- [x] `maquettes/` ne pèse rien dans `dist/` (`tests/node/site.test.ts` inchangé ; `tests/node/maquettes.test.ts` garde « sans réseau », images présentes, absente de la compilation).
