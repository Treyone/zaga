#include "sensors.h"

#include <Adafruit_BMP280.h>
#include <Adafruit_MPU6050.h>
#include <Wire.h>

#include "config.h"

static Adafruit_BMP280 bmp;
static Adafruit_MPU6050 mpu;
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

  status.imu = mpu.begin(0x68) || mpu.begin(0x69);
  if (status.imu) {
    mpu.setAccelerometerRange(MPU6050_RANGE_16_G);
    mpu.setGyroRange(MPU6050_RANGE_2000_DEG);
    mpu.setFilterBandwidth(MPU6050_BAND_44_HZ);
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
    mpu.getEvent(&a, &g, &t);
    const float acc[3] = {a.acceleration.x, a.acceleration.y, a.acceleration.z};
    const float gyr[3] = {g.gyro.x, g.gyro.y, g.gyro.z};
    for (int i = 0; i < 3; i++) {
      s.accMilliG[i] = clamp16(acc[i] / G * 1000.0f);
      s.gyroDeci[i] = clamp16(gyr[i] * RAD_TO_DEG_F * 10.0f);
    }
  }
  return status.baro || status.imu;
}
