<p align="center">
  <img src="web/public/logo.png" alt="ZAGA — Feet in the grass, head in the stars" width="220" />
</p>

<h1 align="center">ZAGA — water rocket telemetry</h1>

<p align="center"><em>Feet in the grass, head in the stars</em></p>

Measure the flight of the **ZAGA** water rocket: **altitude**, **speed**, **acceleration**, and plot its **trajectory**. An ESP32-S3 board in the nose cone sends its readings over WiFi to a PC on the ground, which records them and shows them live in the browser.

[How it works](#how-it-works) · [Installation](#installation) · [Usage](#usage) · [Interface](#interface) · [Calculations](#calculations) · [Tests](#tests)

```
 ┌──────────── rocket nose cone ──────────────┐            ┌──────────── ground PC ─────────────┐
 │ BMP280 (pressure) ─┐                       │   WiFi     │ Node server ── one CSV per launch  │
 │ ICM-20649 (±30 g) ─┼─ I2C ─── ESP32-S3 ────┼─ "ZAGA" ───┼─ (WebSocket client)                │
 │ LiPo + shield ─────┘        access point   │            │      │                             │
 └────────────────────────────────────────────┘            │ browser ── React interface         │
                                                           └────────────────────────────────────┘
```

| Folder | Contents |
|---|---|
| `firmware/` | ESP32-S3 N16R8 code (PlatformIO, Arduino framework) |
| `server/` | Node.js server (TypeScript) + rocket simulator |
| `web/` | React web interface (Vite) |
| `hardware/` | [wiring diagram and parts list](hardware/wiring.md) |
| `cad/` | [3D models](cad/README.md): components and the fitted ZAGA nose cone (electronics bay, mounting plate, engraving) |
| `data/launches/` | launch CSV files (not versioned) |

## How it works

1. The ESP32 creates the **`ZAGA`** WiFi network (password `fusee1234`, configurable in `firmware/src/config.h`) and a WebSocket server on `ws://192.168.4.1:81`.
2. The PC joins this WiFi; the Node server connects to the WebSocket (and reconnects automatically) and sends the configuration.
3. The ESP32 reads the sensors **50 times per second** and sends the readings **in batches every 250 ms** (both adjustable from the interface).
4. Each reading has a sequence number. The server acknowledges (ack) what it has received; the ESP32 keeps unacknowledged readings in RAM (about 60 s) and resends them if a message is lost or after a dropout (rocket out of range). The server only accepts readings in order: no gaps, no duplicates.
5. The server writes one CSV per launch, computes altitude, speed and acceleration, and broadcasts them to the interface.

### Rocket ↔ server protocol (JSON over WebSocket)

| Direction | Message |
|---|---|
| ESP → PC (on connect) | `{"type":"hello","bootId":123,"fw":"1.3.0","uptimeMs":5000,"sendIntervalMs":250,"sampleHz":50}` |
| PC → ESP | `{"type":"config","sendIntervalMs":250,"sampleHz":50}` |
| ESP → PC | `{"type":"batch","bootId":123,"firstUnacked":40,"samples":[[seq,tMs,pressurePa,tempC,ax,ay,az,gx,gy,gz],...]}` (accelerations in g, rotation rates in °/s) |
| PC → ESP | `{"type":"ack","bootId":123,"seq":52}` (everything received up to 52) |

### CSV file

`data/launches/YYYY-MM-DD_HH-mm-ss_name.csv`, one line per reading:
`server_time_iso, boot_id, seq, t_ms, pressure_pa, temp_c, ax_g, ay_g, az_g, gx_dps, gy_dps, gz_dps, altitude_m, vspeed_ms, accel_g, saturated`

`saturated = 1`: the accelerometer hit its ±30 g limit; the actual acceleration was higher.

### Server HTTP API

| Request | Effect |
|---|---|
| `GET /api/config` · `PUT /api/config` | reads / updates the settings (saved in `server/config.json` and sent to the rocket) |
| `GET /api/launches` | current launch and list of recorded launches |
| `POST /api/launches` `{"name":"..."}` | starts a new launch (the current pressure becomes altitude 0) |
| `POST /api/launches/stop` | ends the current launch and closes its CSV (409 if none is running) |
| `GET /api/launches/:id/csv` | downloads the CSV |
| `GET /api/launches/:id/samples` | the launch's readings, as JSON |
| `GET /api/launches/:id/trajectory` | estimated trajectory (422 if no liftoff is detected) |
| WebSocket `/live` | rocket status and live readings for the interface |

## Installation

Requirements: Node.js 20+, Yarn (any version: the project's Yarn 4 is bundled in `.yarn/releases`, e.g. `npm i -g yarn`), [PlatformIO](https://platformio.org/) (CLI or VS Code extension).

```bash
yarn install         # server + interface + CAD (Yarn workspaces)
yarn build           # builds the interface and the server (required before yarn start)
```

The project is a **Yarn 4** monorepo (workspaces `server`, `web`, `cad`). `yarn check:deps` checks that shared dependencies use the same version everywhere (`yarn.config.cjs`) and are deduplicated. Yarn only installs versions published at least 14 days ago (`npmMinimalAgeGate` in `.yarnrc.yml`).

### Firmware

```bash
cd firmware
pio run -t upload    # ESP32-S3 plugged in through its "COM" USB-C port, battery off
pio device monitor   # should print "BMP280: OK, ICM-20649: OK"
```

## Usage

### Without hardware (simulator)

```bash
yarn sim                                       # fake rocket on ws://localhost:8081 (one flight every 40 s)
ROCKET_URL=ws://localhost:8081 yarn start      # after yarn build; interface at http://localhost:3000
```

`yarn sim --drop` also simulates lost messages and connection dropouts.

To work on the interface with hot reload: `ROCKET_URL=ws://localhost:8081 yarn dev`, then http://localhost:5173.

### Launch day

1. Charge the battery (through the **battery shield's** micro-USB), switch the rocket on: the LED blinks.
2. Connect the PC to the `ZAGA` WiFi, run `yarn start` (with the interface built beforehand using `yarn build`, since the field has no Internet), open http://localhost:3000. The LED turns solid and the status changes to « Fusée connectée » (rocket connected).
3. Put the rocket on the launch pad, wait 2 seconds without touching it, click **Nouveau lancement** (New launch); the current pressure becomes altitude 0.
4. Launch! The curves are drawn live while the rocket is in range; the rest arrives when it reconnects.
5. Once the rocket is recovered and its data has caught up, click **Arrêter le lancement** (Stop launch): the CSV is closed and the server goes back to waiting. Readings received outside a launch are shown live but not recorded.
6. In « Lancements enregistrés » (recorded launches): **Voir** (View) for the curves and estimated trajectory, **CSV** to download the data.

Server environment variables: `PORT` (3000), `ROCKET_URL` (`ws://192.168.4.1:81`), `DATA_DIR` (`data/launches`).

## Interface

![ZAGA web interface: launch, settings, live curves and recorded launches](docs/interface.png)

The interface is in French; button and section names are given as they appear on screen.

- **Status**, top right: server connection, rocket connection (with the lag while catching up after a dropout), number of readings, firmware version.
- **Lancement** (launch): optional name and the **Nouveau lancement** (New launch) button; while a launch is recording, its reading count and file size, and the **Arrêter le lancement** (Stop launch) button.
- **Réglages** (settings): send interval (50–10,000 ms), sampling rate (1–100 Hz) and which sensor axis points toward the nose. The server stores them and sends them back to the rocket on every connection.
- **En direct** (live): maxima (altitude, vertical speed, acceleration) and curves over a sliding window of the **last 30 seconds** (`LIVE_WINDOW_S` in `web/src/App.tsx`).
- **Lancements enregistrés** (recorded launches): full curves, estimated trajectory and CSV download.
- **Auto / Light / Dark theme**: for night launches, dark mode (midnight blue and gold, the logo's colors) keeps you from being dazzled. "Auto" follows the device setting; the choice is remembered in the browser.
- **French / English**: the FR / EN switch next to the theme changes the interface language. By default it follows the browser language; the choice is remembered.

## Calculations

- **Altitude**: barometric formula `44330 × (1 − (p/p₀)^(1/5.255))`, p₀ = ground pressure, smoothed with an alpha-beta filter. BMP280 accuracy: about ±1 m.
- **Vertical speed**: derivative of the smoothed altitude.
- **Acceleration**: magnitude of the vector measured by the ICM-20649, in g (1 g at rest).
- **Trajectory** (after the flight): the initial tilt comes from the gravity measured on the launch pad, then the gyroscope tracks the rocket's orientation; since a stable rocket flies along its nose axis, horizontal speed is derived from vertical speed (barometer) and tilt. This is an **estimate**: it does not rely on the saturated accelerometer, but gyroscope drift and the descent under parachute make it approximate. In the settings, set the ICM-20649 axis that points toward the nose (`z` with the nose cone's mounting plate).

## Tests

```bash
yarn test            # server tests (physics, reading sequence numbers)
yarn cad             # regenerates the 3D models and checks the nose cone
```
