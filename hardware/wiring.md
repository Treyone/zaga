# Câblage

![Schéma de câblage](wiring.svg)

## Nomenclature

| Qté | Composant | Rôle |
|---|---|---|
| 1 | Wemos **D1 mini ESP32** | microcontrôleur + WiFi |
| 1 | **Shield batterie** Wemos pour D1 mini (avec micro-USB) | charge de la LiPo et alimentation |
| 1 | LiPo 1S 3,7 V ~400 mAh avec connecteur **JST-PH 2.0** (ex. 502535) | batterie — vérifier la polarité du connecteur ! |
| 1 | **GY-BMP280** (3,3 V) | pression → altitude |
| 1 | **GY-521** (MPU6050) | accéléromètre ±16 g + gyroscope |
| 1 | interrupteur SS12D00 (option) | marche/arrêt |
| — | fil souple 26–28 AWG, gaine thermo, mousse | |

## Connexions

Le shield batterie s'enfiche sur la **rangée extérieure** de la D1 mini ESP32 (même brochage qu'une D1 mini classique). Il fournit le 3,3 V et le 5 V à la carte. La LiPo se branche sur son connecteur JST ; la charge se fait par **le micro-USB du shield**. Le port USB de la D1 mini sert seulement à programmer.

Les deux capteurs partagent le même bus I2C :

| Capteur | Broche capteur | D1 mini ESP32 | Couleur conseillée |
|---|---|---|---|
| BMP280 | VCC | 3V3 | rouge |
| BMP280 | GND | GND | noir |
| BMP280 | SCL | IO22 (repère « D1 ») | jaune |
| BMP280 | SDA | IO21 (repère « D2 ») | vert |
| BMP280 | SDO | GND → adresse 0x76 (ou rien selon la carte) | — |
| MPU6050 | VCC | 3V3 | rouge |
| MPU6050 | GND | GND | noir |
| MPU6050 | SCL | IO22 | jaune |
| MPU6050 | SDA | IO21 | vert |
| MPU6050 | AD0 | non connecté → adresse 0x68 | — |

Les cartes GY-BMP280 et GY-521 ont déjà des résistances de rappel I2C : rien à ajouter.

Interrupteur (option) : en série sur le fil **rouge** (+) de la LiPo, entre la batterie et le JST du shield.

## Conseils

- Soudure directe des fils (pas de connecteurs Dupont : ils se débranchent au choc du décollage).
- Fils courts (< 10 cm), torsadés par paire SDA/SCL avec GND si possible.
- Fixer le MPU6050 rigidement à la structure : s'il bouge dans la mousse, les mesures sont fausses.
- Le BMP280 ne doit pas être exposé à la lumière directe ni au flux d'air : petite chambre + mousse (voir `cad/README.md`).
- Au premier démarrage, le moniteur série (`pio device monitor`) doit afficher `BMP280: OK, MPU6050: OK`.
