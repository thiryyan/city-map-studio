## Maquette de la lumière (H5) — décision du 2026-12-03
Issue #168 · lot 3 : #169 · spécification : revue, onglet Horizon 5, D14

Appareils jugés : Appareil S2x : oui · iPhone : à confirmer

### 1. Effets retenus et ordre de livraison
1. Lumières de la ville
2. Jour et nuit
3. Dorure
4. Eau

(écartés : aucun)

### 2. Palier choisi
- [ ] CSS seul
- [x] WebGL

Raisons (rendu, fluidité p95 ≤ 20 ms, repli) : meilleur rendu sur WebGL. Relevé sur l'Appareil S2x : les 12 cas (6 CSS, 6 WebGL) tiennent 60 i/s, p95 ≤ 16,8 ms ; les deux paliers sont donc indiscernables à la mesure, le choix repose sur le rendu.

### 3. Coût de chaque effet (confirmé ou révisé)
| Effet | Coût prévu | Coût confirmé / révisé | Remarque |
|---|---|---|---|
| Dorure + socle (commande, masques, repli) | L | à compléter | |
| Eau | S à M | à compléter | |
| Lumières de la ville | S à M | à compléter | |
| Jour et nuit | S à M | à compléter | |

### 4. Les effets se combinent-ils ?
- [ ] Un seul à la fois
- [x] Combinables (cumul jugé : à préciser ; « Tous combinés » tient 60 i/s sur l'Appareil S2x dans les deux paliers)

### 5. Commande
Capteur d'orientation (iPhone : bouton + requestPermission, HTTPS) : oui · Repli doigt : oui · Pointeur : à compléter

### 6. prefers-reduced-motion
Image fixe : à compléter

### 7. Boucle vidéo (lot 3)
Rayon 4 s, inclinaison ±6° : oui · Boucle sans couture : oui

### 8. Mesures
### Mesures de fluidité — Appareil S2x

- Navigateur : Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/160.0.0.0 Mobile Safari/537.36
- Écran : 412×892 @3.5x · ≈ 60 Hz · 8 cœurs
- GPU (WebGL) : ANGLE (Qualcomm, Adreno (TM) 840, OpenGL ES 3.2)
- Affiche affichée : 242×343 px · contexte sécurisé : oui · réduire les animations : non
- Date : 2026-12-03 06:55

| Palier | Cas | i/s | p50 (ms) | p95 (ms) | p99 (ms) | max (ms) | images > 20 ms | p95 ≤ 20 ms |
|---|---|---:|---:|---:|---:|---:|---:|:-:|
| CSS | Dorure | 60 | 16.7 | 16.8 | 16.8 | 17 | 0/234 | ✓ |
| CSS | Eau | 60 | 16.7 | 16.8 | 16.8 | 17 | 0/235 | ✓ |
| CSS | Lumières | 60 | 16.7 | 16.7 | 16.8 | 18 | 0/235 | ✓ |
| CSS | Jour et nuit | 60 | 16.7 | 16.8 | 16.8 | 18 | 0/235 | ✓ |
| CSS | Tous combinés | 60 | 16.7 | 16.7 | 16.8 | 17 | 0/236 | ✓ |
| CSS | Boucle 4 s | 60 | 16.7 | 16.8 | 16.8 | 17 | 0/235 | ✓ |
| WebGL | Dorure | 60 | 16.7 | 16.7 | 16.8 | 17 | 0/235 | ✓ |
| WebGL | Eau | 60 | 16.7 | 16.8 | 16.8 | 17 | 0/235 | ✓ |
| WebGL | Lumières | 60 | 16.7 | 16.7 | 16.8 | 17 | 0/235 | ✓ |
| WebGL | Jour et nuit | 60 | 16.7 | 16.7 | 16.8 | 17 | 0/235 | ✓ |
| WebGL | Tous combinés | 60 | 16.7 | 16.8 | 16.8 | 17 | 0/235 | ✓ |
| WebGL | Boucle 4 s | 60 | 16.7 | 16.8 | 16.8 | 17 | 0/235 | ✓ |

_Durées d'image mesurées par requestAnimationFrame (cadence visible), 4 s par cas, lumière pilotée par script. Elles ne mesurent pas le temps GPU lui-même._
