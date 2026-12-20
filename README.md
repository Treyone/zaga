# ZAGA — télémétrie de fusée à eau

Mesurer le vol de la fusée à eau **ZAGA** : **altitude**, **vitesse**, **accélération**, et tracer sa **trajectoire**.

```
 ┌──────────── coiffe de la fusée ────────────┐            ┌──────────── PC au sol ─────────────┐
 │ BMP280 (pression) ─┐                       │   WiFi     │ serveur Node ── CSV par lancement  │
 │ ICM-20649 (±30 g) ─┼─ I2C ─── ESP32-S3 ────┼─ « ZAGA » ─┼─ (client WebSocket)                │
 │ LiPo + shield ─────┘        point d'accès  │            │      │                             │
 └────────────────────────────────────────────┘            │ navigateur ── interface React      │
                                                           └────────────────────────────────────┘
```

| Dossier | Contenu |
|---|---|
| `firmware/` | code de l'ESP32 (PlatformIO, framework Arduino) |
| `server/` | serveur Node.js (TypeScript) + simulateur de fusée |
| `web/` | interface web React (Vite) |
| `hardware/` | [schéma de câblage et liste du matériel](hardware/wiring.md) |
| `cad/` | [modèles 3D](cad/README.md) : composants et coiffe ZAGA équipée (caisson électronique, platine, gravure) |
| `data/launches/` | fichiers CSV des lancements (non versionnés) |

## Fonctionnement

1. L'ESP32 crée le WiFi **`ZAGA`** (mot de passe `fusee1234`, modifiable dans `firmware/src/config.h`) et un serveur WebSocket sur `ws://192.168.4.1:81`.
2. Le PC se connecte à ce WiFi ; le serveur Node se connecte au WebSocket (et se reconnecte tout seul) et envoie la configuration.
3. L'ESP32 lit les capteurs **50 fois par seconde** et envoie les mesures **par lots toutes les 250 ms** (les deux réglables depuis l'interface).
4. Chaque mesure a un numéro. Le serveur confirme (ack) ce qu'il a reçu ; l'ESP32 garde en RAM ce qui n'est pas confirmé (environ 60 s) et le renvoie si un message est perdu ou après une coupure (fusée hors de portée). Le serveur n'accepte les mesures que dans l'ordre : pas de trou, pas de doublon.
5. Le serveur écrit un CSV par lancement, calcule altitude, vitesse et accélération, et les diffuse à l'interface.

### Protocole (JSON sur WebSocket)

| Sens | Message |
|---|---|
| ESP → PC (à la connexion) | `{"type":"hello","bootId":123,"fw":"1.0.0","uptimeMs":5000,...}` |
| PC → ESP | `{"type":"config","sendIntervalMs":250,"sampleHz":50}` |
| ESP → PC | `{"type":"batch","bootId":123,"firstUnacked":40,"samples":[[seq,tMs,pressionPa,tempC,ax,ay,az,gx,gy,gz],...]}` (accélérations en g, rotations en °/s) |
| PC → ESP | `{"type":"ack","bootId":123,"seq":52}` (tout reçu jusqu'à 52) |

### Fichier CSV

`data/launches/AAAA-MM-JJ_HH-mm-ss_nom.csv`, une ligne par mesure :
`server_time_iso, boot_id, seq, t_ms, pressure_pa, temp_c, ax_g, ay_g, az_g, gx_dps, gy_dps, gz_dps, altitude_m, vspeed_ms, accel_g, saturated`

`saturated = 1` : l'accéléromètre a atteint sa limite de ±30 g ; l'accélération réelle était plus forte.

## Installation

Prérequis : Node.js 20+, Yarn (n'importe quelle version : la version 4 du projet est fournie dans `.yarn/releases`, ex. `npm i -g yarn`), [PlatformIO](https://platformio.org/) (CLI ou extension VS Code).

```bash
yarn install         # serveur + interface + CAO (workspaces Yarn)
yarn build           # compile l'interface et le serveur
```

Le projet est un monorepo **Yarn 4** (workspaces `server`, `web`, `cad`). `yarn check:deps` vérifie que les dépendances partagées ont la même version partout (`yarn.config.cjs`) et qu'elles sont dédupliquées. Yarn n'installe que des versions publiées depuis au moins 14 jours (`npmMinimalAgeGate` dans `.yarnrc.yml`).

### Firmware

```bash
cd firmware
pio run -t upload    # ESP32-S3 branchée sur son USB-C « COM », batterie coupée
pio device monitor   # doit afficher « BMP280: OK, ICM-20649: OK »
```

## Utilisation

### Sans matériel (simulateur)

```bash
yarn sim                                       # fausse fusée sur ws://localhost:8081 (un vol toutes les 40 s)
ROCKET_URL=ws://localhost:8081 yarn start      # interface sur http://localhost:3000
```

`yarn sim --drop` simule en plus des messages perdus et des coupures de connexion.

Pour développer l'interface avec rechargement automatique : `ROCKET_URL=ws://localhost:8081 yarn dev`, puis http://localhost:5173.

### Le jour du lancement

1. Charger la batterie (micro-USB **du shield batterie**), allumer la fusée : la LED clignote.
2. Connecter le PC au WiFi `ZAGA`, lancer `yarn start`, ouvrir http://localhost:3000. La LED devient fixe et l'état passe à « Fusée connectée ».
3. Poser la fusée sur le pas de tir, attendre 2 secondes sans la toucher, cliquer **Nouveau lancement** (la pression actuelle devient l'altitude 0).
4. Lancer ! Les courbes s'affichent en direct tant que la fusée est à portée ; le reste arrive à la reconnexion.
5. Dans « Lancements enregistrés » : **Voir** pour les courbes et la trajectoire estimée, **CSV** pour télécharger les données.

Variables d'environnement du serveur : `PORT` (3000), `ROCKET_URL` (`ws://192.168.4.1:81`), `DATA_DIR` (`data/launches`).

## Calculs

- **Altitude** : formule barométrique `44330 × (1 − (p/p₀)^(1/5,255))`, p₀ = pression au sol, lissée par un filtre alpha-bêta. Précision du BMP280 : environ ±1 m.
- **Vitesse verticale** : dérivée de l'altitude lissée.
- **Accélération** : norme du vecteur mesuré par l'ICM-20649, en g (1 g au repos).
- **Trajectoire** (après le vol) : l'inclinaison au départ vient de la gravité mesurée sur le pas de tir, le gyroscope suit ensuite l'orientation de la fusée ; comme une fusée stable vole dans l'axe de son nez, la vitesse horizontale se déduit de la vitesse verticale (baromètre) et de l'inclinaison. C'est une **estimation** : elle ne dépend pas de l'accéléromètre saturé, mais la dérive du gyroscope et la descente sous parachute la rendent approximative. Indiquer dans les réglages l'axe de l'ICM-20649 qui pointe vers le nez (`z` avec la platine de la coiffe).

## Tests

```bash
yarn test            # tests du serveur (physique, numérotation des mesures)
yarn cad             # régénère les modèles 3D et contrôle la coiffe
```
