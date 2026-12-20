// Modèle simplifié d'un vol de fusée à eau, pour le simulateur et les tests.
// Repère sol : x horizontal, z vertical. La fusée s'incline dans le plan x-z.

const G = 9.80665;
const GROUND_PA = 96000; // ~ 450 m d'altitude

export interface FlightOptions {
  padTimeS?: number; // attente sur le pas de tir
  launchAngleDeg?: number; // inclinaison du pas de tir par rapport à la verticale
  thrustMs2?: number; // accélération de poussée
  thrustTimeS?: number;
  dragK?: number; // traînée : a = k v²
  parachuteSinkMs?: number;
  noise?: boolean;
}

export interface FlightState {
  x: number;
  z: number;
  thetaDeg: number;
}

export interface SensorReading {
  pressurePa: number;
  tempC: number;
  ax: number; // g, repère capteur (z = axe de la fusée)
  ay: number;
  az: number;
  gx: number; // °/s
  gy: number;
  gz: number;
}

export class FlightModel {
  private opts: Required<FlightOptions>;
  private t = 0;
  private x = 0;
  private z = 0;
  private vx = 0;
  private vz = 0;
  private theta: number; // rad, depuis la verticale
  private phase: 'pad' | 'boost' | 'coast' | 'parachute' | 'landed' = 'pad';
  private apogeeT = 0;

  constructor(options: FlightOptions = {}) {
    this.opts = {
      padTimeS: 5,
      launchAngleDeg: 15,
      thrustMs2: 200,
      thrustTimeS: 0.2,
      dragK: 0.012,
      parachuteSinkMs: 4,
      noise: true,
      ...options,
    };
    this.theta = (this.opts.launchAngleDeg * Math.PI) / 180;
  }

  get state(): FlightState & { phase: string; t: number } {
    return { x: this.x, z: this.z, thetaDeg: (this.theta * 180) / Math.PI, phase: this.phase, t: this.t };
  }

  get landed(): boolean {
    return this.phase === 'landed';
  }

  // Avance la simulation de dt secondes et retourne les mesures des capteurs
  step(dt: number): SensorReading {
    const o = this.opts;
    this.t += dt;
    let axw = 0; // accélération réelle (monde)
    let azw = 0;
    let pitchRate = 0;

    if (this.phase === 'pad' && this.t >= o.padTimeS) this.phase = 'boost';
    if (this.phase === 'boost' && this.t >= o.padTimeS + o.thrustTimeS) this.phase = 'coast';

    if (this.phase === 'boost' || this.phase === 'coast') {
      const v = Math.hypot(this.vx, this.vz);
      const thrust = this.phase === 'boost' ? o.thrustMs2 : 0;
      axw = thrust * Math.sin(this.theta) - o.dragK * v * this.vx;
      azw = thrust * Math.cos(this.theta) - o.dragK * v * this.vz - G;
      // Fusée stable : son axe suit la direction de la vitesse
      if (v > 3) {
        const target = Math.atan2(this.vx, this.vz);
        pitchRate = (target - this.theta) / Math.max(dt, 0.05);
        this.theta += pitchRate * dt;
      }
      if (this.phase === 'coast' && this.vz < 0) {
        if (this.apogeeT === 0) this.apogeeT = this.t;
        if (this.t > this.apogeeT + 0.4) this.phase = 'parachute';
      }
    }

    if (this.phase === 'parachute') {
      // Freinage rapide vers la vitesse de descente, légère dérive due au vent
      axw = (1 - this.vx) * 3;
      azw = (-o.parachuteSinkMs - this.vz) * 3;
      // La fusée se balance sous le parachute (±60 °/s)
      pitchRate = ((60 * Math.PI) / 180) * Math.sin(this.t * 3);
      this.theta += pitchRate * dt;
    }

    if (this.phase !== 'pad' && this.phase !== 'landed') {
      this.vx += axw * dt;
      this.vz += azw * dt;
      this.x += this.vx * dt;
      this.z += this.vz * dt;
      if (this.z <= 0 && this.phase !== 'boost') {
        this.z = 0;
        this.vx = this.vz = 0;
        this.phase = 'landed';
        axw = azw = 0;
        pitchRate = 0;
      }
    }

    // Force spécifique mesurée (accélération + réaction à la gravité), en g
    const fx = axw / G;
    const fz = (azw + G) / G;
    // Axes capteur : z le long de la fusée, x perpendiculaire dans le plan de vol
    const st = Math.sin(this.theta);
    const ct = Math.cos(this.theta);
    const n = (amp: number) => (o.noise ? (Math.random() - 0.5) * 2 * amp : 0);
    const clip = (g: number) => Math.max(-30, Math.min(30, g)); // ICM-20649 : ±30 g
    return {
      pressurePa: GROUND_PA * Math.pow(1 - this.z / 44330, 5.255) + n(3),
      tempC: 18 + n(0.05),
      ax: clip(fx * ct - fz * st + n(0.01)),
      ay: clip(n(0.01)),
      az: clip(fx * st + fz * ct + n(0.01)),
      gx: n(0.3),
      gy: (pitchRate * 180) / Math.PI + n(0.3) + 0.5, // 0,5 °/s de biais
      gz: n(0.3),
    };
  }
}
