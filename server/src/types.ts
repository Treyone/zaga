// Mesure brute telle qu'envoyée par l'ESP32
export interface RawSample {
  seq: number;
  tMs: number; // millis() de l'ESP32
  pressurePa: number | null;
  tempC: number;
  ax: number; // g
  ay: number;
  az: number;
  gx: number; // °/s
  gy: number;
  gz: number;
}

// Mesure enrichie par le serveur
export interface Sample extends RawSample {
  bootId: number;
  serverTime: string; // ISO
  altitudeM: number | null;
  vspeedMs: number | null;
  accelG: number;
  saturated: boolean;
}

export type RocketAxis = 'x' | '-x' | 'y' | '-y' | 'z' | '-z';

export interface AppConfig {
  sendIntervalMs: number;
  sampleHz: number;
  // Axe de l'ICM-20649 aligné avec l'axe de la fusée (pointe vers le nez)
  rocketAxis: RocketAxis;
}

export interface LaunchInfo {
  id: string;
  name: string;
  startedAt: string;
  sampleCount: number;
  sizeBytes: number;
  // Vrai tant que le lancement est en cours d'enregistrement
  recording: boolean;
}

export interface RocketStatus {
  connected: boolean;
  url: string;
  bootId: number | null;
  firmware: string | null;
  lastSeq: number | null;
  // Retard entre la dernière mesure reçue et maintenant (ms) : élevé = rattrapage
  lagMs: number | null;
  receivedCount: number;
}
