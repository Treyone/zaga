# Fusée à eau — télémétrie

Mesurer le vol d'une fusée à eau : **altitude**, **vitesse**, **accélération**, et tracer sa **trajectoire**.

```
 ┌──────────── coiffe de la fusée ────────────┐            ┌──────────── PC au sol ─────────────┐
 │ BMP280 (pression) ─┐                       │   WiFi     │ serveur Node ── CSV par lancement  │
 │ MPU6050 (accél.) ──┼─ I2C ─ D1 mini ESP32 ─┼─ « fusee- ─┼─ (client WebSocket)                │
 │ LiPo + shield ─────┘        point d'accès  │   axel »   │      │                             │
 └────────────────────────────────────────────┘            │ navigateur ── interface React      │
                                                           └────────────────────────────────────┘
```

| Dossier | Contenu |
|---|---|
| `firmware/` | code de l'ESP32 (PlatformIO, framework Arduino) |
| `server/` | serveur Node.js (TypeScript) + simulateur de fusée |
| `web/` | interface web React (Vite) |
| `hardware/` | [schéma de câblage et liste du matériel](hardware/wiring.md) |
| `cad/` | [modèles 3D](cad/README.md) des composants (et plus tard de la coiffe) |
| `data/launches/` | fichiers CSV des lancements (non versionnés) |

## Fonctionnement

1. L'ESP32 crée le WiFi **`fusee-axel`** (mot de passe `fusee1234`, modifiable dans `firmware/src/config.h`) et un serveur WebSocket sur `ws://192.168.4.1:81`.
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

`saturated = 1` : l'accéléromètre a atteint sa limite de ±16 g (fréquent au décollage d'une fusée à eau) ; l'accélération réelle était plus forte.

## Installation

Prérequis : Node.js 20+, [PlatformIO](https://platformio.org/) (CLI ou extension VS Code).

```bash
npm install          # serveur + interface
npm run build        # compile l'interface et le serveur
```

### Firmware

```bash
cd firmware
pio run -t upload    # D1 mini ESP32 branchée en USB
pio device monitor   # doit afficher « BMP280: OK, MPU6050: OK »
```

## Utilisation

### Sans matériel (simulateur)

```bash
npm run sim                                    # fausse fusée sur ws://localhost:8081 (un vol toutes les 40 s)
ROCKET_URL=ws://localhost:8081 npm start       # interface sur http://localhost:3000
```

`npm run sim -- --drop` simule en plus des messages perdus et des coupures de connexion.

Pour développer l'interface avec rechargement automatique : `ROCKET_URL=ws://localhost:8081 npm run dev`, puis http://localhost:5173.

### Le jour du lancement

1. Charger la batterie (micro-USB **du shield batterie**), allumer la fusée : la LED clignote.
2. Connecter le PC au WiFi `fusee-axel`, lancer `npm start`, ouvrir http://localhost:3000. La LED devient fixe et l'état passe à « Fusée connectée ».
3. Poser la fusée sur le pas de tir, attendre 2 secondes sans la toucher, cliquer **Nouveau lancement** (la pression actuelle devient l'altitude 0).
4. Lancer ! Les courbes s'affichent en direct tant que la fusée est à portée ; le reste arrive à la reconnexion.
5. Dans « Lancements enregistrés » : **Voir** pour les courbes et la trajectoire estimée, **CSV** pour télécharger les données.

Variables d'environnement du serveur : `PORT` (3000), `ROCKET_URL` (`ws://192.168.4.1:81`), `DATA_DIR` (`data/launches`).

## Calculs

- **Altitude** : formule barométrique `44330 × (1 − (p/p₀)^(1/5,255))`, p₀ = pression au sol, lissée par un filtre alpha-bêta. Précision du BMP280 : environ ±1 m.
- **Vitesse verticale** : dérivée de l'altitude lissée.
- **Accélération** : norme du vecteur mesuré par le MPU6050, en g (1 g au repos).
- **Trajectoire** (après le vol) : l'inclinaison au départ vient de la gravité mesurée sur le pas de tir, le gyroscope suit ensuite l'orientation de la fusée ; comme une fusée stable vole dans l'axe de son nez, la vitesse horizontale se déduit de la vitesse verticale (baromètre) et de l'inclinaison. C'est une **estimation** : elle ne dépend pas de l'accéléromètre saturé, mais la dérive du gyroscope et la descente sous parachute la rendent approximative. Indiquer dans les réglages l'axe du MPU6050 qui pointe vers le nez.

## Tests

```bash
npm test             # tests du serveur (physique, numérotation des mesures)
```
