#pragma once
#include <stdint.h>

// Une mesure, stockée de façon compacte (28 octets)
struct Sample {
  uint32_t seq;         // numéro de séquence depuis le démarrage
  uint32_t tMs;         // millis() au moment de la mesure
  float pressurePa;     // pression en Pa
  int16_t tempCenti;    // température en centièmes de °C
  int16_t accMilliG[3]; // accélération x, y, z en milli-g (int16 : ±32,7 g, assez pour l'ICM-20649 à ±30 g)
  int16_t gyroDeci[3];  // rotation x, y, z en dixièmes de °/s
};
