#include <Arduino.h>
#include <esp_random.h>

#include "buffer.h"
#include "config.h"
#include "net.h"
#include "sensors.h"

static SampleBuffer buffer;
static RuntimeConfig runtimeConfig = {DEFAULT_SEND_INTERVAL_MS, DEFAULT_SAMPLE_HZ};

static uint32_t lastSampleUs = 0;
static uint32_t lastSendMs = 0;

static void updateLed() {
  if (netHasClient()) {
    digitalWrite(LED_PIN, HIGH);  // fixe : PC connecté
  } else {
    digitalWrite(LED_PIN, (millis() / 500) % 2);  // clignote : en attente
  }
}

void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);
  delay(200);
  Serial.printf("\nZAGA — firmware %s\n", FW_VERSION);

  if (!buffer.begin(BUFFER_CAPACITY)) {
    Serial.println("ERREUR: pas assez de RAM pour le tampon");
  }

  SensorStatus st = sensorsBegin();
  Serial.printf("BMP280: %s, ICM-20649: %s\n", st.baro ? "OK" : "ABSENT", st.imu ? "OK" : "ABSENT");

  uint32_t bootId = esp_random() & 0x7fffffff;
  netBegin(&buffer, &runtimeConfig, bootId);
  Serial.printf("bootId %lu\n", (unsigned long)bootId);
}

void loop() {
  netLoop();

  uint32_t nowUs = micros();
  uint32_t periodUs = 1000000UL / runtimeConfig.sampleHz;
  if (nowUs - lastSampleUs >= periodUs) {
    // On garde la cadence même si un tour a pris du retard
    lastSampleUs = (nowUs - lastSampleUs > 2 * periodUs) ? nowUs : lastSampleUs + periodUs;
    Sample s;
    if (sensorsRead(s)) buffer.push(s);
  }

  uint32_t nowMs = millis();
  if (nowMs - lastSendMs >= runtimeConfig.sendIntervalMs) {
    lastSendMs = nowMs;
    netSendPending();
  }

  updateLed();
}
