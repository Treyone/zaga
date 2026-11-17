#include "net.h"

#include <ArduinoJson.h>
#include <WebSocketsServer.h>
#include <WiFi.h>

#include "config.h"

static WebSocketsServer ws(WS_PORT);
static SampleBuffer* buf = nullptr;
static RuntimeConfig* cfg = nullptr;
static uint32_t bootIdValue = 0;
static uint8_t clientCount = 0;
static uint32_t lastAckMs = 0;

static void sendHello(uint8_t num) {
  char msg[160];
  snprintf(msg, sizeof(msg),
           "{\"type\":\"hello\",\"bootId\":%lu,\"fw\":\"%s\",\"uptimeMs\":%lu,"
           "\"sendIntervalMs\":%lu,\"sampleHz\":%lu}",
           (unsigned long)bootIdValue, FW_VERSION, (unsigned long)millis(),
           (unsigned long)cfg->sendIntervalMs, (unsigned long)cfg->sampleHz);
  ws.sendTXT(num, msg);
}

static void handleMessage(uint8_t* payload, size_t length) {
  JsonDocument doc;
  if (deserializeJson(doc, payload, length)) return;
  const char* type = doc["type"] | "";

  if (strcmp(type, "config") == 0) {
    uint32_t interval = doc["sendIntervalMs"] | cfg->sendIntervalMs;
    uint32_t hz = doc["sampleHz"] | cfg->sampleHz;
    cfg->sendIntervalMs = constrain(interval, 50u, 10000u);
    cfg->sampleHz = constrain(hz, 1u, 100u);
    Serial.printf("Config: envoi %lu ms, mesure %lu Hz\n",
                  (unsigned long)cfg->sendIntervalMs, (unsigned long)cfg->sampleHz);
  } else if (strcmp(type, "ack") == 0) {
    if ((doc["bootId"] | 0u) != bootIdValue) return;
    // Un ack qui n'avance pas signale un message perdu : le délai ACK_TIMEOUT_MS
    // provoquera le renvoi.
    if (buf->ack(doc["seq"] | 0u)) lastAckMs = millis();
  }
}

static void onEvent(uint8_t num, WStype_t type, uint8_t* payload, size_t length) {
  switch (type) {
    case WStype_CONNECTED:
      clientCount++;
      Serial.printf("Client %u connecté\n", num);
      buf->rewind();  // on renvoie tout ce qui n'a pas été confirmé
      lastAckMs = millis();
      sendHello(num);
      break;
    case WStype_DISCONNECTED:
      if (clientCount > 0) clientCount--;
      Serial.printf("Client %u déconnecté\n", num);
      break;
    case WStype_TEXT:
      handleMessage(payload, length);
      break;
    default:
      break;
  }
}

void netBegin(SampleBuffer* buffer, RuntimeConfig* config, uint32_t bootId) {
  buf = buffer;
  cfg = config;
  bootIdValue = bootId;

  WiFi.mode(WIFI_AP);
  WiFi.softAP(WIFI_SSID, WIFI_PASSWORD, WIFI_CHANNEL);
  WiFi.setSleep(false);
  Serial.printf("WiFi '%s' prêt, IP %s\n", WIFI_SSID, WiFi.softAPIP().toString().c_str());

  ws.begin();
  ws.onEvent(onEvent);
  ws.enableHeartbeat(2000, 1000, 2);  // détecte vite une connexion perdue
}

void netLoop() { ws.loop(); }

bool netHasClient() { return clientCount > 0; }

// Ajoute une mesure au message sous forme de tableau compact :
// [seq, tMs, pressionPa, tempC, ax, ay, az (g), gx, gy, gz (°/s)]
static int appendSample(char* out, size_t size, const Sample& s) {
  char pressure[16];
  if (isnan(s.pressurePa)) {
    strcpy(pressure, "null");
  } else {
    snprintf(pressure, sizeof(pressure), "%.1f", s.pressurePa);
  }
  return snprintf(out, size, "[%lu,%lu,%s,%.2f,%.3f,%.3f,%.3f,%.1f,%.1f,%.1f]",
                  (unsigned long)s.seq, (unsigned long)s.tMs, pressure,
                  s.tempCenti / 100.0f, s.accMilliG[0] / 1000.0f,
                  s.accMilliG[1] / 1000.0f, s.accMilliG[2] / 1000.0f,
                  s.gyroDeci[0] / 10.0f, s.gyroDeci[1] / 10.0f, s.gyroDeci[2] / 10.0f);
}

void netSendPending() {
  if (!netHasClient()) return;

  uint32_t now = millis();
  // Pas d'accusé depuis trop longtemps : on renvoie depuis la dernière confirmation
  if (buf->hasUnacked() && now - lastAckMs > ACK_TIMEOUT_MS) {
    buf->rewind();
    lastAckMs = now;
  }

  static char msg[MAX_SAMPLES_PER_MESSAGE * 80 + 64];
  for (int m = 0; m < MAX_MESSAGES_PER_TICK && buf->hasUnsent(); m++) {
    int len = snprintf(msg, sizeof(msg), "{\"type\":\"batch\",\"bootId\":%lu,\"firstUnacked\":%lu,\"samples\":[",
                       (unsigned long)bootIdValue, (unsigned long)buf->firstUnacked());
    for (int i = 0; i < MAX_SAMPLES_PER_MESSAGE; i++) {
      const Sample* s = buf->nextToSend();
      if (!s) break;
      if (i > 0) msg[len++] = ',';
      len += appendSample(msg + len, sizeof(msg) - len, *s);
      buf->markSent();
    }
    len += snprintf(msg + len, sizeof(msg) - len, "]}");
    ws.broadcastTXT(msg, len);
  }
}
