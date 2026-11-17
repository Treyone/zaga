# Modèles 3D

## Étape 1 — composants (`components/`)

Volumes d'encombrement simplifiés, générés par `npm run cad` (script `components/build.mjs`, sans dépendance) dans `components/stl/`. Ils servent à dessiner le berceau de la coiffe. **Mesure tes cartes au pied à coulisse** : les modules génériques varient de quelques dixièmes de mm d'un vendeur à l'autre ; corrige les cotes dans `build.mjs` si besoin.

| Fichier | Composant | Dimensions (mm) | Remarques |
|---|---|---|---|
| `d1-mini-esp32.stl` | Wemos D1 mini ESP32 | 39 × 31 × ~4,5 | micro-USB de programmation sur un petit côté, antenne côté opposé |
| `battery-shield.stl` | Shield batterie Wemos (micro-USB) | 34,2 × 25,6, pile de ~11 avec headers | micro-USB **de charge** à garder accessible, JST-PH 2 broches |
| `bmp280-gy.stl` | GY-BMP280 | 15 × 11,5 × ~2 | orifice du capteur sur le dessus : à placer dans la chambre de la prise statique |
| `mpu6050-gy521.stl` | GY-521 (MPU6050) | 21 × 16 × ~2,5 | fixer **rigidement** (vis M2,5 ou colle), axes imprimés sur la carte |
| `lipo-502535.stl` | LiPo 1S 3,7 V ~400 mAh | 35 × 25 × 5 (+ protection 3 mm) | à caler dans de la mousse, jamais comprimée |
| `switch-ss12d00.stl` | Interrupteur à glissière (option) | 8,5 × 3,6 × 3,5 | coupe le + de la batterie |
| `assembly-proposal.stl` | Agencement proposé | ≈ 41 × 50 × 22 | LiPo en bas, shield + D1 mini empilés, capteurs à côté |

Modèles détaillés (STEP) : rechercher « Wemos D1 mini ESP32 », « GY-521 », « GY-BMP280 » sur GrabCAD ou Printables ; les dessins cotés des cartes Wemos sont sur le site wemos.cc.

### Autonomie
ESP32 en point d'accès ≈ 120–160 mA en moyenne : une LiPo de 400 mAh donne environ 2 h 30. Une 250 mAh (402535, 4 mm d'épaisseur) suffit pour ~1 h 30 si la place manque.

### Orientation du MPU6050
L'axe du capteur qui pointe vers le **nez** de la fusée doit être déclaré dans l'interface (réglage « Axe du capteur vers le nez », `z` par défaut). Le plus simple : monter la GY-521 à plat sur un support perpendiculaire à l'axe de la fusée → axe `z` (ou `-z` si la carte regarde vers l'arrière).

## Étape 2 — coiffe (`nosecone/`)

À faire quand tu fourniras ton STL de coiffe. Principes retenus :
- conserver diamètre, portes de parachute et trous d'aération du modèle d'origine, et laisser le volume des parachutes ;
- berceau aux cotes de `assembly-proposal`, avec mousse anti-chocs ;
- micro-USB de charge du shield accessible par une trappe ou un trou obturable ;
- prise statique : 3–4 trous Ø1–1,5 mm répartis sur la circonférence, débouchant dans une petite chambre fermée qui contient le BMP280 (couvert d'un morceau de mousse contre les rafales et la lumière) ; loin des portes du parachute et des trous d'aération ;
- protection contre l'eau : joint à l'emboîtement et vernis de tropicalisation sur les cartes (en masquant l'orifice du BMP280).
