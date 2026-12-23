// Doit correspondre à server/src/types.ts
export interface Sample {
  seq: number;
  tMs: number;
  bootId: number;
  serverTime: string;
  pressurePa: number | null;
  tempC: number;
  ax: number;
  ay: number;
  az: number;
  gx: number;
  gy: number;
  gz: number;
  altitudeM: number | null;
  vspeedMs: number | null;
  accelG: number;
  saturated: boolean;
}

export type RocketAxis = 'x' | '-x' | 'y' | '-y' | 'z' | '-z';

export interface AppConfig {
  sendIntervalMs: number;
  sampleHz: number;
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
  lagMs: number | null;
  receivedCount: number;
}

export interface TrajectoryPoint {
  t: number;
  distanceM: number;
  altitudeM: number;
  tiltDeg: number;
}

export interface Trajectory {
  points: TrajectoryPoint[];
  apogeeM: number;
  apogeeTimeS: number;
  maxVspeedMs: number;
  maxAccelG: number;
  launchAngleDeg: number;
  rangeM: number;
  saturatedCount: number;
}
