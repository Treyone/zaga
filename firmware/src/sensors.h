#pragma once
#include "sample.h"

struct SensorStatus {
  bool baro;
  bool imu;
};

SensorStatus sensorsBegin();
// Remplit la mesure (sauf seq). Retourne false si aucun capteur n'est lisible.
bool sensorsRead(Sample& s);
