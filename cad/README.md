# Modèles 3D

Tout est généré par `yarn cad`, à partir de scripts JavaScript (workspace `@zaga/cad`, booléens 3D avec [manifold-3d](https://github.com/elalish/manifold)) :

| Dossier | Contenu |
|---|---|
| `components/` | volumes d'encombrement des composants (`build.mjs` → `stl/`) |
| `nosecone/` | coiffe ZAGA : coiffe d'origine + caisson électronique, platine, prises statiques, gravure (`build.mjs` → `stl/` et `preview/`) |
| `lib/` | lecture/écriture STL, coupes SVG, rendu PNG |

## Étape 1 — composants (`components/`)

Volumes simplifiés qui servent à dessiner le caisson et la platine. **Mesure tes cartes au pied à coulisse** : les modules génériques varient de quelques dixièmes de mm d'un vendeur à l'autre ; corrige les cotes dans `components/build.mjs` si besoin, puis relance `yarn cad` (la coiffe est recontrôlée avec les nouvelles cotes).

| Fichier | Composant | Dimensions (mm) | Remarques |
|---|---|---|---|
| `esp32-s3-devkitc.stl` | ESP32-S3 HW678 / YD-ESP32-S3 (N16R8) | 56 × 28 + 6,4 d'antenne, rangées à 25,4, broches 8,5 sous la carte | 2 USB-C sur un petit côté (« COM » pour programmer), module et antenne côté opposé, headers soudés vers le bas |
| `battery-shield.stl` | Shield batterie Wemos (micro-USB) | 34,2 × 25,6 × ~5,7, sans headers | micro-USB **de charge** à garder accessible, JST-PH 2 broches |
| `bmp280-sen0372.stl` | BMP280 DFRobot SEN0372 | 18 × 11,5 × ~2, header de 6 broches vers le haut | orifice du capteur sur le dessus ; position du header à vérifier |
| `icm20649-ada4464.stl` | Adafruit ICM-20649 (4464) | 25,7 × 17,8 × ~4,5, header de 8 broches vers le haut | accéléromètre ±30 g + gyroscope ; fixer **rigidement**. Position des trous de fixation à vérifier sur la carte |
| `lipo-602060.stl` | LiPo 1S 3,7 V 510 mAh (Hackspark) | 60 × 20 × 6 | jamais comprimée ; fils sur un petit côté |
| `switch-ss12d00.stl` | Interrupteur à glissière SS12D00G3 (option) | 8,5 × 3,6 × 3,5, levier 3 mm | coupe le + de la batterie |

Les capteurs sont reliés à la carte par des **fiches Dupont** femelles (boîtier mesuré 2,54 × 2,54 × 14 mm) : la platine réserve 14 mm de boîtier + 4 mm pour couder le fil au bout de chaque broche utilisée.

Modèles détaillés (STEP) : rechercher « ESP32-S3-DevKitC-1 », « Adafruit ICM-20649 », « DFRobot SEN0372 » sur GrabCAD ou Printables ; Adafruit publie les fichiers de ses cartes sur GitHub (`Adafruit_CAD_Parts`).

### Autonomie
ESP32 en point d'accès ≈ 120–160 mA en moyenne : une LiPo de 510 mAh donne environ 3 h.

## Étape 2 — coiffe ZAGA (`nosecone/`)

![Coiffe ZAGA](nosecone/preview/coiffe-zaga.png)

Base : `nosecone/source/1_demi_sphere_1.stl` (coiffe d'origine, Ø90,4 × 72 mm). Le repère est celui du fichier : la plateforme du nez est à z = 0 et la coiffe s'élargit vers la bouteille. La lampe se fixe sur la baïonnette de la plateforme.

La coiffe est **rallongée de 42 mm** (hauteur totale 114 mm) : elle est coupée à z = 60, dans la partie cylindrique sous la pointe des portes, et une bague de même diamètre est insérée. Le caisson électronique est dans cette bague. **Tout le dôme, derrière les portes, reste libre pour le parachute** (z 1,6 → 60).

### Ce qui est ajouté

| Élément | Détail |
|---|---|
| **Bague** | Ø90,4 mm, de z = 60 à z = 102, épaissie à 2 mm à l'intérieur (Øint 86,4). La jupe d'origine (12 mm, emboîtement sur la bouteille) est conservée en dessous. |
| **Rebord de cloison** | Anneau de 3 mm en haut de la bague, dessous à 45°, face d'appui à z = 65,5 côté bouteille. |
| **Cloison** (`zaga-cloison.stl`) | Disque Ø85,8 × 2 mm, glissé par la bouteille contre le rebord puis **collé** : il ferme le caisson côté parachute. |
| **Caisson** | Ø86,4 mm, z 67,5 → 96,5 (29 mm de haut), entre la cloison et la platine. |
| **Prises statiques** | 4 trous Ø1,2 à z = 73,5, à 60°, 120°, 240° et 300°, à travers la bague. Le caisson fermé sert de chambre statique au BMP280, à l'abri du vent relatif, de l'eau et du parachute. |
| **4 trous de vis** | Ø3,4, radiaux, à z = 95,75, à 0°, 90°, 180° et 270° : les vis M3 traversent la bague et se vissent dans des inserts logés dans 4 blocs de la platine. |
| **Gravure « ZAGA »** | Lettres de 12 mm, profondes de 0,8 mm, à 90° et à 270° (entre les portes), à z = 44. Un renfort intérieur de 1 mm est ajouté derrière, car la paroi ne fait que 1 mm. |

Les ouvertures des portes, la charnière de la coiffe, la plateforme et la jupe sont **identiques à l'original**. `build.mjs` le vérifie à chaque génération et s'arrête en erreur sinon. Il contrôle aussi que :
- rien n'est ajouté dans le dôme, à part les renforts de la gravure ;
- rien ne dépasse de la face intérieure de la paroi, et les ouvertures des portes restent libres ;
- la matière retirée se limite à la gravure, aux prises et aux trous de vis ;
- la cloison, la platine et les composants tiennent dans la bague, avec au moins 0,5 mm de jeu et sans collision ;
- les fiches Dupont ne touchent ni la platine ni un autre composant ;
- le levier de l'interrupteur ne dépasse pas dans la jupe ;
- les portes fermées ne touchent pas la coiffe, couvrent l'ouverture et s'ouvrent librement.

### Portes (`zaga-porte.stl`, à imprimer en 2 exemplaires)

![Porte, côté intérieur](nosecone/preview/porte.png)

Générées à partir de la coiffe : chaque porte est le morceau de paroi qui remplit l'ouverture en pentagone (|y| ≤ 24 mm, bord haut à z = 9, pointe en V à z = 56), avec 0,4 mm de jeu.

| Élément | Détail |
|---|---|
| **Charnière** | 2 nœuds Ø4,5 de part et d'autre du nœud de la coiffe (|y| 6,4 → 12,5), reliés au bord haut de la porte par 2 bras. Axe commun Ø1,9 mm : un bout de **filament de 1,75 mm**, maintenu par une goutte de colle aux extrémités. |
| **Aileron** | Chevron de 1,6 mm le long des bords en V, en saillie de 3 mm. À la montée, le vent relatif le pousse vers l'arrière et plaque la porte ; à la descente, l'air le prend par-dessous et ouvre la porte. |
| **Crochets** | 2 crochets intérieurs à y = ±10, z = 38 : tige de 5 mm, bec de 3 mm tourné vers le nez. Passer une boucle du parachute sous chaque bec, côté nez de la tige : en s'ouvrant, la porte tire le parachute. |

La porte s'ouvre sans toucher la coiffe jusqu'à au moins 150°. Un rabat posé sur le cône au-dessus de l'ouverture n'est pas possible : l'axe est si près de la plateforme qu'il frotterait sur le cône dès l'ouverture.

Impression : debout, pointe du V sur le plateau, extérieur de la porte face à l'avant ; bordure (brim) et supports depuis le plateau sous les nœuds.

### Platine (`zaga-platine.stl`)

![Platine](nosecone/preview/platine.png)

Fond amovible du caisson, tenu par 4 vis M3 radiales dans 4 blocs (inserts laiton Ø4 × 6 posés au fer à souder). Tout est relié par des **fiches Dupont**, qui demandent 18 mm au bout de chaque broche utilisée :
- l'**ESP32-S3** est surélevée sur 3 **piliers** de 18,5 mm : ses broches, soudées vers le bas, entrent dans des fentes ; les broches utilisées (3V3 ×2, IO8, IO9, 5Vin et GND côté 3V3, les 2 GND côté USB de l'autre rangée) restent libres pour les fiches. 2 colliers passent dans des tunnels sous les fentes et serrent la carte sur ses piliers ;
- sous la carte, entre les deux rangées de broches : la **LiPo** à plat, collée à l'adhésif double face mousse (jamais comprimée) ;
- à côté de la carte, à plat sur des plots de 3 mm, header **vers le haut** : l'**ICM-20649** (4 plots, 2 pré-trous pour vis M2,5, axe `z` dans l'axe de la fusée) et le **BMP280** (2 plots, à couvrir d'un morceau de mousse) ;
- de l'autre côté, **debout** dans un berceau : le **shield** batterie, composants vers la carte, tenu par un collier ;
- l'**interrupteur**, tête-bêche, enfoncé de 1,5 mm dans une poche : son levier de 3 mm traverse la platine, dépasse de 2 mm et se manœuvre côté bouteille.

Pour recharger ou reprogrammer, retirer la coiffe de la bouteille, dévisser les 4 vis et sortir la platine : le micro-USB du shield et les USB-C de la carte sont sur les côtés.

Pour que le caisson reste une bonne chambre statique, boucher les fentes des colliers et le pourtour du levier avec un peu de ruban adhésif, ainsi que le jeu de 0,3 mm entre la platine et la bague.

### Fichiers

| Fichier | Usage |
|---|---|
| `stl/zaga-coiffe.stl` | à imprimer, plateforme sur le plateau (comme l'original) ; remplissage 15–20 % ; pas de support nécessaire (rebord à 45°) |
| `stl/zaga-platine.stl` | à imprimer à plat, piliers vers le haut |
| `stl/zaga-porte.stl` | à imprimer en 2 exemplaires, debout, pointe en bas (voir plus haut) |
| `stl/zaga-cloison.stl` | à imprimer à plat |
| `stl/zaga-assemblage.stl` | coiffe + portes + cloison + platine + composants (avec l'encombrement des fiches Dupont), pour visualiser seulement |
| `preview/*.svg` | coupes : gris = coiffe d'origine, noir = coiffe ZAGA, vert = portes, bleu = platine et cloison, rouge = composants |
| `preview/*.png` | aperçus 3D |

### Montage
1. Glisser la cloison par l'arrière de la coiffe jusqu'au rebord et la coller sur tout le pourtour (colle cyanoacrylate ou époxy) : elle doit être étanche.
2. Poser les 4 inserts M3 dans les blocs de la platine, au fer à souder.
3. Câbler et monter l'électronique sur la platine (voir `hardware/wiring.md`), axe `z` de l'ICM-20649 vers le nez : c'est le réglage par défaut de l'interface (« Axe du capteur vers le nez » = `z`). Si la carte est retournée, choisir `-z`.
4. Glisser la platine dans la bague par l'arrière de la coiffe, composants vers le nez, aligner les inserts sur les trous, puis visser les 4 vis M3 × 6 depuis l'extérieur.
5. Monter les portes : aligner leurs nœuds sur celui de la coiffe et enfiler un filament de 1,75 mm dans les 3 nœuds ; coller ses extrémités. Accrocher le parachute aux crochets.
6. Protection contre l'eau : vernis de tropicalisation sur les cartes, sans couvrir l'orifice du BMP280.
