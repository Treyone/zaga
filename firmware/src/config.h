#pragma once

// --- WiFi (point d'accès créé par la fusée) ---
#define WIFI_SSID "ZAGA"
#define WIFI_PASSWORD "fusee1234"  // 8 caractères minimum
#define WIFI_CHANNEL 6

// --- WebSocket ---
#define WS_PORT 81

// --- Valeurs par défaut (remplacées par la config envoyée par le serveur) ---
#define DEFAULT_SEND_INTERVAL_MS 250
#define DEFAULT_SAMPLE_HZ 50

// --- Tampon ---
// 3000 mesures ≈ 60 s à 50 Hz (~84 Ko de RAM)
#define BUFFER_CAPACITY 3000
// Nombre max de mesures par message WebSocket
#define MAX_SAMPLES_PER_MESSAGE 60
// Nombre max de messages envoyés par intervalle (rattrapage après coupure)
#define MAX_MESSAGES_PER_TICK 8
// Sans accusé pendant ce délai, on renvoie depuis la dernière mesure confirmée
#define ACK_TIMEOUT_MS 1000

// --- Capteurs (bus I2C) : broches I2C par défaut de l'ESP32-S3 ---
// (éviter IO35 à IO37, réservées à la PSRAM octale du module N16R8)
#define I2C_SDA 8
#define I2C_SCL 9
#define I2C_FREQ 400000

// LED RGB de la carte (GPIO48) : digitalWrite l'allume en blanc.
// Si elle reste éteinte, ponter les pastilles « RGB » au dos de la carte.
#define LED_PIN RGB_BUILTIN

#define FW_VERSION "1.3.0"
