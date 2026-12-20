import type { RawSample, RocketAxis } from './types.js';

// Accéléromètre ICM-20649 réglé sur ±30 g : au-delà, la valeur est écrêtée
export const ACCEL_SATURATION_G = 29.9;

// Formule barométrique internationale
export function pressureToAltitude(pressurePa: number, groundPa: number): number {
  return 44330 * (1 - Math.pow(pressurePa / groundPa, 1 / 5.255));
}

export function accelMagnitude(s: Pick<RawSample, 'ax' | 'ay' | 'az'>): number {
  return Math.hypot(s.ax, s.ay, s.az);
}

export function isSaturated(s: Pick<RawSample, 'ax' | 'ay' | 'az'>): boolean {
  return Math.max(Math.abs(s.ax), Math.abs(s.ay), Math.abs(s.az)) >= ACCEL_SATURATION_G;
}

// Filtre alpha-bêta : lisse l'altitude et en déduit la vitesse verticale
export class AltitudeFilter {
  private x = 0;
  private v = 0;
  private lastT: number | null = null;

  constructor(private readonly alpha = 0.3, private readonly beta = 0.05) {}

  update(altitude: number, tMs: number): { altitude: number; vspeed: number } {
    if (this.lastT === null || tMs <= this.lastT || tMs - this.lastT > 2000) {
      this.x = altitude;
      this.v = 0;
    } else {
      const dt = (tMs - this.lastT) / 1000;
      const predicted = this.x + this.v * dt;
      const residual = altitude - predicted;
      this.x = predicted + this.alpha * residual;
      this.v += (this.beta * residual) / dt;
    }
    this.lastT = tMs;
    return { altitude: this.x, vspeed: this.v };
  }
}

// Calcul en temps réel : altitude par rapport au sol, vitesse, accélération
export class LiveProcessor {
  private groundPa: number | null = null;
  private filter = new AltitudeFilter();
  private recent: { tMs: number; p: number }[] = [];

  // La pression au sol est la moyenne des 2 dernières secondes
  resetGround(): void {
    this.groundPa = this.recent.length ? mean(this.recent.map((r) => r.p)) : null;
    this.filter = new AltitudeFilter();
  }

  process(s: RawSample) {
    let altitudeM: number | null = null;
    let vspeedMs: number | null = null;
    if (s.pressurePa !== null) {
      this.recent.push({ tMs: s.tMs, p: s.pressurePa });
      while (this.recent.length && (this.recent[0].tMs < s.tMs - 2000 || this.recent[0].tMs > s.tMs)) {
        this.recent.shift();
      }
      this.groundPa ??= s.pressurePa;
      const f = this.filter.update(pressureToAltitude(s.pressurePa, this.groundPa), s.tMs);
      altitudeM = f.altitude;
      vspeedMs = f.vspeed;
    }
    return { altitudeM, vspeedMs, accelG: accelMagnitude(s), saturated: isSaturated(s) };
  }
}

// ---------------------------------------------------------------------------
// Estimation de la trajectoire après le vol
// ---------------------------------------------------------------------------

type Vec3 = [number, number, number];
type Quat = [number, number, number, number]; // w, x, y, z

export interface TrajectoryPoint {
  t: number; // s depuis le décollage
  distanceM: number; // distance horizontale dans la direction du vol
  altitudeM: number;
  tiltDeg: number; // angle de la fusée par rapport à la verticale
}

export interface Trajectory {
  points: TrajectoryPoint[];
  liftoffIndex: number;
  apogeeM: number;
  apogeeTimeS: number;
  maxVspeedMs: number;
  maxAccelG: number;
  launchAngleDeg: number;
  rangeM: number;
  saturatedCount: number;
}

const AXES: Record<RocketAxis, Vec3> = {
  x: [1, 0, 0],
  '-x': [-1, 0, 0],
  y: [0, 1, 0],
  '-y': [0, -1, 0],
  z: [0, 0, 1],
  '-z': [0, 0, -1],
};

/**
 * Principe : la fusée vole dans l'axe de son nez (elle est stable).
 * - l'orientation initiale vient de la gravité mesurée sur le pas de tir ;
 * - le gyroscope fait évoluer cette orientation pendant le vol ;
 * - le baromètre donne l'altitude et la vitesse verticale vz ;
 * - la vitesse horizontale vaut vz × (composante horizontale de l'axe / composante verticale).
 * Cette méthode ne dépend pas de l'accéléromètre en vol, qui sature au décollage.
 * Après l'apogée, si le nez ne pointe pas vers le bas (parachute), la dérive
 * horizontale est inconnue : on la considère nulle.
 */
export function estimateTrajectory(samples: RawSample[], rocketAxis: RocketAxis = 'z'): Trajectory | null {
  const data = samples.filter((s) => s.pressurePa !== null);
  if (data.length < 10) return null;

  const accel = data.map(accelMagnitude);
  let liftoff = accel.findIndex((a, i) => a > 3 && (accel[i + 1] ?? 0) > 2);
  if (liftoff < 0) return null;

  // Repos sur le pas de tir : entre 1,5 s et 0,2 s avant le décollage
  const t0 = data[liftoff].tMs;
  let rest = data.filter((s, i) => i < liftoff && s.tMs >= t0 - 1500 && s.tMs <= t0 - 200);
  if (rest.length < 3) rest = data.slice(0, Math.max(1, liftoff));
  const groundPa = mean(rest.map((s) => s.pressurePa!));
  const gravityBody: Vec3 = [mean(rest.map((s) => s.ax)), mean(rest.map((s) => s.ay)), mean(rest.map((s) => s.az))];
  const gyroBias: Vec3 = [mean(rest.map((s) => s.gx)), mean(rest.map((s) => s.gy)), mean(rest.map((s) => s.gz))];

  // Orientation initiale : la gravité mesurée doit pointer vers le haut (z monde)
  let q = quatFromTo(normalize(gravityBody), [0, 0, 1]);
  const axisBody = AXES[rocketAxis];
  const launchAngleDeg = tiltOf(rotate(q, axisBody));

  // Altitude lissée (moyenne centrée) et vitesse verticale (différence centrée)
  const alt = data.map((s) => pressureToAltitude(s.pressurePa!, groundPa));
  const altSmooth = centeredMean(alt, 4);
  const vz = altSmooth.map((_, i) => {
    const a = Math.max(0, i - 3);
    const b = Math.min(data.length - 1, i + 3);
    const dt = (data[b].tMs - data[a].tMs) / 1000;
    return dt > 0 ? (altSmooth[b] - altSmooth[a]) / dt : 0;
  });

  let apogeeIdx = liftoff;
  for (let i = liftoff; i < data.length && data[i].tMs - t0 < 60000; i++) {
    if (altSmooth[i] > altSmooth[apogeeIdx]) apogeeIdx = i;
  }

  const points: TrajectoryPoint[] = [];
  const horizontal: [number, number][] = [];
  let x = 0;
  let y = 0;
  let maxVspeed = 0;
  let maxAccel = 0;
  let saturatedCount = 0;
  for (let i = liftoff; i < data.length; i++) {
    const s = data[i];
    if (i > liftoff) {
      const dt = (s.tMs - data[i - 1].tMs) / 1000;
      const w: Vec3 = [s.gx - gyroBias[0], s.gy - gyroBias[1], s.gz - gyroBias[2]].map(
        (d) => (d * Math.PI) / 180
      ) as Vec3;
      q = integrateGyro(q, w, dt);

      const axis = rotate(q, axisBody);
      const ascending = i <= apogeeIdx;
      const noseDown = axis[2] < -0.5;
      if ((ascending && axis[2] > 0.15) || (!ascending && noseDown)) {
        const ratio = vz[i] / axis[2];
        x += clamp(ratio * axis[0], -50, 50) * dt;
        y += clamp(ratio * axis[1], -50, 50) * dt;
      }
    }
    if (i <= apogeeIdx) maxVspeed = Math.max(maxVspeed, vz[i]);
    maxAccel = Math.max(maxAccel, accel[i]);
    if (isSaturated(s)) saturatedCount++;

    horizontal.push([x, y]);
    points.push({
      t: (s.tMs - t0) / 1000,
      distanceM: 0,
      altitudeM: altSmooth[i],
      tiltDeg: tiltOf(rotate(q, axisBody)),
    });

    // Fin : retour au sol après l'apogée, ou 60 s de vol
    if ((i > apogeeIdx && altSmooth[i] < 0.3) || s.tMs - t0 > 60000) break;
  }

  // Projection sur la direction principale du vol (celle du point le plus éloigné),
  // pour obtenir une courbe distance / altitude dans un plan vertical.
  let far: [number, number] = [1, 0];
  for (const h of horizontal) if (Math.hypot(...h) > Math.hypot(...far)) far = h;
  const n = Math.hypot(...far);
  points.forEach((p, i) => {
    p.distanceM = (horizontal[i][0] * far[0] + horizontal[i][1] * far[1]) / n;
  });

  return {
    points,
    liftoffIndex: liftoff,
    apogeeM: altSmooth[apogeeIdx],
    apogeeTimeS: (data[apogeeIdx].tMs - t0) / 1000,
    maxVspeedMs: maxVspeed,
    maxAccelG: maxAccel,
    launchAngleDeg,
    rangeM: points.length ? points[points.length - 1].distanceM : 0,
    saturatedCount,
  };
}

// --- utilitaires ---

function mean(values: number[]): number {
  return values.reduce((a, b) => a + b, 0) / values.length;
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function centeredMean(values: number[], half: number): number[] {
  return values.map((_, i) => {
    const a = Math.max(0, i - half);
    const b = Math.min(values.length - 1, i + half);
    let sum = 0;
    for (let j = a; j <= b; j++) sum += values[j];
    return sum / (b - a + 1);
  });
}

function normalize(v: Vec3): Vec3 {
  const n = Math.hypot(...v) || 1;
  return [v[0] / n, v[1] / n, v[2] / n];
}

function tiltOf(axisWorld: Vec3): number {
  return (Math.acos(clamp(axisWorld[2], -1, 1)) * 180) / Math.PI;
}

function quatMul(a: Quat, b: Quat): Quat {
  return [
    a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3],
    a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2],
    a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1],
    a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0],
  ];
}

// Rotation la plus courte qui amène u sur v (vecteurs unitaires)
function quatFromTo(u: Vec3, v: Vec3): Quat {
  const d = u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  if (d < -0.999999) return [0, 1, 0, 0]; // demi-tour autour de x
  const c: Vec3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const q: Quat = [1 + d, c[0], c[1], c[2]];
  const n = Math.hypot(...q);
  return [q[0] / n, q[1] / n, q[2] / n, q[3] / n];
}

// Applique la rotation q (repère fusée -> repère sol) au vecteur v
function rotate(q: Quat, v: Vec3): Vec3 {
  const r = quatMul(quatMul(q, [0, v[0], v[1], v[2]]), [q[0], -q[1], -q[2], -q[3]]);
  return [r[1], r[2], r[3]];
}

// w : vitesse angulaire dans le repère fusée (rad/s)
function integrateGyro(q: Quat, w: Vec3, dt: number): Quat {
  const angle = Math.hypot(...w) * dt;
  if (angle < 1e-9) return q;
  const axis = normalize(w);
  const h = angle / 2;
  const dq: Quat = [Math.cos(h), axis[0] * Math.sin(h), axis[1] * Math.sin(h), axis[2] * Math.sin(h)];
  const r = quatMul(q, dq);
  const n = Math.hypot(...r);
  return [r[0] / n, r[1] / n, r[2] / n, r[3] / n];
}
