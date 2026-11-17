import type { Sample } from './types.js';

export const CSV_HEADER = [
  'server_time_iso',
  'boot_id',
  'seq',
  't_ms',
  'pressure_pa',
  'temp_c',
  'ax_g',
  'ay_g',
  'az_g',
  'gx_dps',
  'gy_dps',
  'gz_dps',
  'altitude_m',
  'vspeed_ms',
  'accel_g',
  'saturated',
].join(',');

const fmt = (v: number | null, digits: number) => (v === null ? '' : v.toFixed(digits));

export function sampleToCsv(s: Sample): string {
  return [
    s.serverTime,
    s.bootId,
    s.seq,
    s.tMs,
    fmt(s.pressurePa, 1),
    fmt(s.tempC, 2),
    fmt(s.ax, 3),
    fmt(s.ay, 3),
    fmt(s.az, 3),
    fmt(s.gx, 1),
    fmt(s.gy, 1),
    fmt(s.gz, 1),
    fmt(s.altitudeM, 2),
    fmt(s.vspeedMs, 2),
    fmt(s.accelG, 3),
    s.saturated ? 1 : 0,
  ].join(',');
}

export function parseCsv(text: string): Sample[] {
  const lines = text.split(/\r?\n/).filter((l) => l.trim() !== '');
  if (lines.length === 0) return [];
  const header = lines[0].split(',');
  const col = (name: string) => header.indexOf(name);
  const idx = {
    time: col('server_time_iso'),
    boot: col('boot_id'),
    seq: col('seq'),
    t: col('t_ms'),
    p: col('pressure_pa'),
    temp: col('temp_c'),
    ax: col('ax_g'),
    ay: col('ay_g'),
    az: col('az_g'),
    gx: col('gx_dps'),
    gy: col('gy_dps'),
    gz: col('gz_dps'),
    alt: col('altitude_m'),
    vz: col('vspeed_ms'),
    acc: col('accel_g'),
    sat: col('saturated'),
  };
  const num = (v: string | undefined) => (v === undefined || v === '' ? null : Number(v));
  return lines.slice(1).map((line) => {
    const c = line.split(',');
    return {
      serverTime: c[idx.time],
      bootId: Number(c[idx.boot]),
      seq: Number(c[idx.seq]),
      tMs: Number(c[idx.t]),
      pressurePa: num(c[idx.p]),
      tempC: num(c[idx.temp]) ?? 0,
      ax: num(c[idx.ax]) ?? 0,
      ay: num(c[idx.ay]) ?? 0,
      az: num(c[idx.az]) ?? 0,
      gx: num(c[idx.gx]) ?? 0,
      gy: num(c[idx.gy]) ?? 0,
      gz: num(c[idx.gz]) ?? 0,
      altitudeM: num(c[idx.alt]),
      vspeedMs: num(c[idx.vz]),
      accelG: num(c[idx.acc]) ?? 0,
      saturated: c[idx.sat] === '1',
    };
  });
}
