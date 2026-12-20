#include "sensors.h"

#include <Adafruit_BMP280.h>
#include <Adafruit_ICM20649.h>
#include <Wire.h>

#include "config.h"

static Adafruit_BMP280 bmp;
static Adafruit_ICM20649 imu;  // accéléromètre ±30 g + gyroscope
static SensorStatus status = {false, false};

static constexpr float G = 9.80665f;
static constexpr float RAD_TO_DEG_F = 57.2957795f;

static int16_t clamp16(float v) {
  if (v > 32767) return 32767;
  if (v < -32768) return -32768;
  return static_cast<int16_t>(lroundf(v));
}

SensorStatus sensorsBegin() {
  Wire.begin(I2C_SDA, I2C_SCL, I2C_FREQ);

  status.baro = bmp.begin(0x76) || bmp.begin(0x77);
  if (status.baro) {
    // ~13 ms par mesure : compatible avec 50 Hz
    bmp.setSampling(Adafruit_BMP280::MODE_NORMAL, Adafruit_BMP280::SAMPLING_X1,
                    Adafruit_BMP280::SAMPLING_X4, Adafruit_BMP280::FILTER_X4,
                    Adafruit_BMP280::STANDBY_MS_1);
  }

  // Adafruit 4464 : 0x68 par défaut, 0x69 si la pastille AD0 est pontée
  status.imu = imu.begin_I2C(0x68) || imu.begin_I2C(0x69);
  if (status.imu) {
    imu.setAccelRange(ICM20649_ACCEL_RANGE_30_G);
    // ±2000 °/s : tient dans le champ int16 en dixièmes de °/s (le ±4000 °/s serait écrêté)
    imu.setGyroRange(ICM20649_GYRO_RANGE_2000_DPS);
    // ~220 Hz (1125/(1+4) et 1100/(1+4)) : plus de 4 fois la fréquence d'échantillonnage max (50 Hz)
    imu.setAccelRateDivisor(4);
    imu.setGyroRateDivisor(4);
  }
  return status;
}

bool sensorsRead(Sample& s) {
  s.tMs = millis();
  s.pressurePa = NAN;
  s.tempCenti = 0;
  for (int i = 0; i < 3; i++) {
    s.accMilliG[i] = 0;
    s.gyroDeci[i] = 0;
  }

  if (status.baro) {
    s.tempCenti = clamp16(bmp.readTemperature() * 100.0f);
    s.pressurePa = bmp.readPressure();
  }

  if (status.imu) {
    sensors_event_t a, g, t;
    imu.getEvent(&a, &g, &t);
    const float acc[3] = {a.acceleration.x, a.acceleration.y, a.acceleration.z};
    const float gyr[3] = {g.gyro.x, g.gyro.y, g.gyro.z};
    for (int i = 0; i < 3; i++) {
      s.accMilliG[i] = clamp16(acc[i] / G * 1000.0f);
      s.gyroDeci[i] = clamp16(gyr[i] * RAD_TO_DEG_F * 10.0f);
    }
  }
  return status.baro || status.imu;
}
