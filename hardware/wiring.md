# Câblage

![Schéma de câblage](wiring.svg)

## Nomenclature

| Qté | Composant | Rôle |
|---|---|---|
| 1 | **ESP32-S3 HW678** (clone YD-ESP32-S3, module N16R8, 56 × 28 mm, 2 × 22 broches à 25,4 mm d'entraxe, 2 USB-C) | microcontrôleur + WiFi — déjà en stock |
| 1 | **Shield batterie** Wemos pour D1 mini (V1.2.0 : connecteur batterie JST-PH 2,0 mm, micro-USB), utilisé seul, sans headers | charge de la LiPo et sortie 5 V — cavalier J1 sur **0,5 A** |
| 1 | LiPo 1S 3,7 V **510 mAh**, 60 × 20 × 6 mm, prise JST 2,54 mm (à remplacer, voir plus bas) | batterie, ~3 h d'autonomie |
| 1 | **BMP280 DFRobot SEN0372** (18 × 11,5 mm, 3,3–5 V) | pression → altitude |
| 1 | **Adafruit ICM-20649** (réf. 4464) | accéléromètre **±30 g** + gyroscope (réglé sur ±2000 °/s) |
| 1 | interrupteur à glissière **SS12D00G3**, levier 3 mm (option) | marche/arrêt, enfoncé dans la platine |
| 4 | vis M3 × 6 à tête bombée + 4 inserts laiton M3 (Ø4 × 6) | fixation radiale de la platine dans la bague de la coiffe |
| — | colle cyanoacrylate ou époxy | collage étanche de la cloison du caisson |
| 2 | vis M2,5 × 6 autotaraudeuses | fixation de l'ICM-20649 sur la platine |
| 3 | colliers de serrage 2,5 mm | maintien de la carte sur ses piliers (2) et du shield dans son berceau (1) |
| 10 | câbles Dupont femelle-femelle, dont 2 dédoublés en Y (IO8 et IO9) | liaisons carte ↔ capteurs et carte ↔ shield |
| — | adhésif double face mousse | maintien de la LiPo sous la carte |
| 2 | portes du parachute, 1 bout de filament de 1,75 mm (≈ 30 mm) | axe de leurs charnières |
| 1 | câble JST-PH 2,0 mm 2 broches (si le shield est bien en PH2) | liaison batterie → shield |
| — | fil souple 26–28 AWG, gaine thermo, mousse | |

La fusée décolle à plus de 16 g : l'ICM-20649 est réglé sur ±30 g. Au-delà, la mesure est écrêtée et le serveur marque la mesure `saturated`.

## Connexions

**Alimentation.** Le shield batterie n'est plus enfiché : il est posé sur la LiPo et relié à la carte par deux fils soudés, **5V du shield → 5Vin** de l'ESP32-S3 et **GND → GND**. Le régulateur de la carte fournit le 3,3 V. La LiPo se branche sur le JST du shield, la charge se fait par **le micro-USB du shield**.

**Programmation.** Par le USB-C marqué **« COM »** (pont USB-série), pas par celui marqué « USB ». **Couper l'interrupteur** avant de brancher l'USB, pour ne pas mettre le 5 V du shield en parallèle avec celui du câble.

**Broches à éviter.** IO35, IO36 et IO37 sont prises par la PSRAM octale du module N16R8. IO0, IO3, IO45 et IO46 sont des broches de démarrage. La LED RGB est sur IO48 ; si elle reste éteinte, ponter les pastilles « RGB » au dos.

Les deux capteurs partagent le même bus I2C :

| Capteur | Broche capteur | ESP32-S3 | Couleur conseillée |
|---|---|---|---|
| BMP280 | VCC | 3V3 | rouge |
| BMP280 | GND | GND | noir |
| BMP280 | SCL | IO9 | jaune |
| BMP280 | SDA | IO8 | vert |
| BMP280 | — | adresse 0x76 par défaut (0x77 si le pontet est fermé) | — |
| ICM-20649 | VIN | 3V3 | rouge |
| ICM-20649 | GND | GND | noir |
| ICM-20649 | SCL | IO9 | jaune |
| ICM-20649 | SDA | IO8 | vert |
| ICM-20649 | AD0 | non connecté → adresse 0x68 (0x69 si ponté) | — |

Les cartes DFRobot et Adafruit ont déjà des résistances de rappel I2C : rien à ajouter. Les connecteurs STEMMA QT de l'ICM-20649 ne servent pas. Sur le SEN0372, suivre les repères sérigraphiés (l'ordre des broches n'est pas celui du GY-BMP280).

**Fiches Dupont.** Tout se branche avec des câbles Dupont femelle-femelle :
- sur la carte, broches soudées vers le bas (headers d'origine) : la carte est surélevée de 18,5 mm sur ses piliers pour laisser la place aux fiches dessous ;
- sur les capteurs, souder le header **broches vers le haut** (support plastique côté composants) : les capteurs posent à plat sur leurs plots et les fiches se branchent par-dessus.

Broches utilisées sur la rangée « 3V3 » de la carte (en partant de l'antenne) : **3V3** (1re) et **3V3** (2e) pour les deux capteurs, **IO8** (12e), **IO9** (15e), **5Vin** (21e) et **GND** (22e) ; sur l'autre rangée, les deux **GND** côté USB. Les autres broches restent dans les fentes des piliers.

La carte n'a qu'une broche IO8 et une broche IO9 pour deux capteurs : utiliser un câble **dédoublé en Y** pour chacune (deux fils sertis dans la même fiche côté carte, ou une épissure soudée et gainée).

Interrupteur (option) : en série sur le fil **rouge** (+) de la LiPo, entre la batterie et le JST du shield.

**Prise de la batterie.** La LiPo a une prise au pas de 2,54 mm, le shield V1.2.0 un connecteur JST-PH au pas de 2 mm (l'ancienne V1.1.0 était en XH 2,54 : regarder la carte reçue). Comme le fil + est de toute façon coupé pour l'interrupteur, couper la prise de la batterie et souder ses fils sur un câble JST-PH 2,0, ou directement sur les pastilles du connecteur du shield. **Vérifier la polarité au multimètre** (+ du shield sérigraphié) avant de brancher : une inversion détruit le shield.

**Courant de charge.** Laisser le cavalier J1 du shield sur 0,5 A (1C pour 510 mAh) ; 1 A chaufferait la batterie.

## Conseils

- Fiches Dupont : elles peuvent se débrancher au choc du décollage. Les enfoncer à fond, puis les immobiliser par une goutte de colle chaude ou un tour de ruban adhésif, côté carte comme côté capteurs.
- Fils courts (< 10 cm), torsadés par paire SDA/SCL avec GND si possible.
- Visser l'ICM-20649 sur la platine, à plat : son axe `z` est alors l'axe de la fusée. Si elle bouge, les mesures sont fausses.
- Le BMP280 ne doit pas être exposé à la lumière directe ni au flux d'air : il est dans le caisson fermé de la coiffe, qui sert de chambre statique ; le couvrir d'un morceau de mousse (voir `cad/README.md`).
- Au premier démarrage, le moniteur série (`pio device monitor`, câble sur « COM ») doit afficher `BMP280: OK, ICM-20649: OK`.

## Liste de courses

Commande Hackspark (Paris) + Gotronic, prix TTC relevés le 13/12/2026, frais de port en plus.

| Composant | Où l'acheter | Prix |
|---|---|---|
| ESP32-S3 DevKitC-1 N16R8 | déjà en stock | — |
| Adafruit ICM-20649 (ADA4464) | chez le même fournisseur que le reste de la commande ; à défaut [BerryBase](https://www.berrybase.at/en/adafruit-icm-20649-wide-range-30g-4000dps-6-dof-imu) (Autriche, 1–3 jours) | ≈ 16,50 € |
| BMP280 DFRobot SEN0372 | [Gotronic](https://www.gotronic.fr/art-capteur-de-pression-bmp280-sen0372-32856.htm) | 7,60 € |
| Battery Shield (Wemos D1 Mini) | [Hackspark](https://hackspark.fr/en/dev-tools/1362-battery-shield-wemos-d1-mini.html) | 7,20 € |
| LiPo 3,7 V 510 mAh | [Hackspark](https://hackspark.fr/en/electronics/2819-lithium-polymer-battery-510-mah-37v.html) | 7,92 € à 11,40 € |
| Interrupteur SS12D00G3, levier 3 mm | [Hackspark](https://hackspark.fr/fr/electronique/3177-copie-de-sliding-interrupteur-3-broches-3a-250v-a-glissiere-switch.html) | 0,50 € |
| Câble JST-PH 2,0 2 broches, gaine thermo, fil 26–28 AWG, vis et inserts M3, colliers, colle | Gotronic | ≈ 10 € (estimation) |
| **Total** | | **≈ 50–53 € + ports** |
