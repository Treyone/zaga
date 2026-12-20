import { describe, expect, it } from 'vitest';
import { AltitudeFilter, estimateTrajectory, pressureToAltitude } from '../src/physics.js';
import { FlightModel } from '../src/sim/flight.js';
import type { RawSample } from '../src/types.js';

function simulate(options: ConstructorParameters<typeof FlightModel>[0] = {}, hz = 50) {
  const flight = new FlightModel(options);
  const samples: RawSample[] = [];
  const truth: { x: number; z: number }[] = [];
  for (let seq = 0; seq < hz * 60 && !(flight.landed && seq > hz * 10); seq++) {
    const r = flight.step(1 / hz);
    samples.push({ seq, tMs: Math.round((seq * 1000) / hz), ...r });
    truth.push({ x: flight.state.x, z: flight.state.z });
  }
  return { samples, truth };
}

describe('pressureToAltitude', () => {
  it('vaut 0 à la pression de référence', () => {
    expect(pressureToAltitude(96000, 96000)).toBeCloseTo(0, 6);
  });

  it('donne environ 8,4 m par hPa près du niveau de la mer', () => {
    expect(pressureToAltitude(101225, 101325)).toBeCloseTo(8.3, 0);
  });
});

describe('AltitudeFilter', () => {
  it('estime la vitesse d’une montée régulière', () => {
    const f = new AltitudeFilter();
    let last = { altitude: 0, vspeed: 0 };
    for (let i = 0; i <= 250; i++) last = f.update(i * 0.1, i * 20); // 5 m/s
    expect(last.vspeed).toBeCloseTo(5, 1);
    expect(last.altitude).toBeCloseTo(25, 0);
  });
});

describe('estimateTrajectory', () => {
  it('retrouve apogée et distance d’un vol simulé', () => {
    const { samples, truth } = simulate({ noise: false, launchAngleDeg: 20 });
    const traj = estimateTrajectory(samples, 'z')!;
    expect(traj).not.toBeNull();

    const trueApogee = Math.max(...truth.map((p) => p.z));
    const apogeeIdx = truth.findIndex((p) => p.z === trueApogee);
    expect(traj.apogeeM).toBeGreaterThan(trueApogee * 0.9);
    expect(traj.apogeeM).toBeLessThan(trueApogee * 1.1);
    expect(traj.launchAngleDeg).toBeCloseTo(20, 0);

    const atApogee = traj.points.reduce((a, b) => (b.altitudeM > a.altitudeM ? b : a));
    const trueX = truth[apogeeIdx].x;
    expect(atApogee.distanceM).toBeGreaterThan(trueX * 0.7);
    expect(atApogee.distanceM).toBeLessThan(trueX * 1.3);
    // ≈ 21 g au décollage : sous la limite de ±30 g de l'ICM-20649
    expect(traj.saturatedCount).toBe(0);
  });

  it('reste juste quand l’accéléromètre sature (≈ 41 g)', () => {
    const { samples, truth } = simulate({ noise: false, launchAngleDeg: 20, thrustMs2: 400, thrustTimeS: 0.12 });
    const traj = estimateTrajectory(samples, 'z')!;
    expect(traj.saturatedCount).toBeGreaterThan(0);

    const trueApogee = Math.max(...truth.map((p) => p.z));
    const apogeeIdx = truth.findIndex((p) => p.z === trueApogee);
    expect(traj.apogeeM).toBeGreaterThan(trueApogee * 0.9);
    expect(traj.apogeeM).toBeLessThan(trueApogee * 1.1);
    const atApogee = traj.points.reduce((a, b) => (b.altitudeM > a.altitudeM ? b : a));
    expect(atApogee.distanceM).toBeGreaterThan(truth[apogeeIdx].x * 0.7);
    expect(atApogee.distanceM).toBeLessThan(truth[apogeeIdx].x * 1.3);
  });

  it('fonctionne avec le bruit des capteurs', () => {
    const { samples, truth } = simulate({ launchAngleDeg: 10 });
    const traj = estimateTrajectory(samples, 'z')!;
    const trueApogee = Math.max(...truth.map((p) => p.z));
    expect(Math.abs(traj.apogeeM - trueApogee)).toBeLessThan(2);
  });

  it('retourne null sans décollage', () => {
    const { samples } = simulate({ padTimeS: 100 });
    expect(estimateTrajectory(samples.slice(0, 200))).toBeNull();
  });
});
