import { useMemo } from 'react';
import { CartesianGrid, Line, LineChart, ReferenceLine, Tooltip, XAxis, YAxis } from 'recharts';
import { useThemeColors } from '../theme';
import type { Sample } from '../types';

const MAX_POINTS = 1500;

interface Point {
  t: number;
  altitude: number | null;
  vspeed: number | null;
  accel: number;
  saturated: boolean;
}

// Réduit le nombre de points affichés en gardant les pics d'accélération
function decimate(samples: Sample[]): Point[] {
  if (samples.length === 0) return [];
  const t0 = samples[0].tMs;
  const stride = Math.ceil(samples.length / MAX_POINTS);
  const points: Point[] = [];
  for (let i = 0; i < samples.length; i += stride) {
    let peak = samples[i];
    for (let j = i; j < Math.min(i + stride, samples.length); j++) {
      if (samples[j].accelG > peak.accelG) peak = samples[j];
    }
    const s = samples[i];
    points.push({
      t: (s.tMs - t0) / 1000,
      altitude: s.altitudeM,
      vspeed: s.vspeedMs,
      accel: peak.accelG,
      saturated: peak.saturated,
    });
  }
  return points;
}

function Stat({ label, value, unit }: { label: string; value: number | null; unit: string }) {
  return (
    <div className="stat">
      <span className="muted small">{label}</span>
      <span>
        <strong>{value === null ? '—' : value.toFixed(1)}</strong> <span className="muted">{unit}</span>
      </span>
    </div>
  );
}

function Chart({
  data,
  dataKey,
  color,
  unit,
  title,
  reference,
}: {
  data: Point[];
  dataKey: keyof Point;
  color: string;
  unit: string;
  title: string;
  reference?: number;
}) {
  const c = useThemeColors();
  return (
    <div className="chart">
      <h3>
        {title} ({unit})
      </h3>
      <LineChart
        responsive
        style={{ width: '100%', height: 220 }}
        data={data}
        margin={{ top: 8, right: 16, bottom: 8, left: 0 }}
      >
        <CartesianGrid stroke={c['--grid']} vertical={false} />
        <XAxis
          dataKey="t"
          type="number"
          domain={['dataMin', 'dataMax']}
          tickFormatter={(v) => `${Math.round(v)} s`}
          stroke={c['--muted']}
          fontSize={12}
        />
        <YAxis stroke={c['--muted']} fontSize={12} width={40} />
        <Tooltip
          contentStyle={{ background: c['--surface'], border: `1px solid ${c['--grid']}`, color: c['--text'] }}
          labelFormatter={(v) => `${Number(v).toFixed(2)} s`}
          formatter={(v) => [`${Number(v).toFixed(2)} ${unit}`, title]}
        />
        {reference !== undefined && (
          <ReferenceLine
            y={reference}
            stroke={c['--warn']}
            strokeDasharray="4 4"
            label={{ value: 'saturation', fill: c['--warn'], fontSize: 11 }}
          />
        )}
        <Line dataKey={dataKey} stroke={color} strokeWidth={2} dot={false} isAnimationActive={false} connectNulls />
      </LineChart>
    </div>
  );
}

export function FlightCharts({ samples }: { samples: Sample[] }) {
  const c = useThemeColors();
  const data = useMemo(() => decimate(samples), [samples]);
  const stats = useMemo(() => {
    let apogee: number | null = null;
    let vmax: number | null = null;
    let amax: number | null = null;
    let saturated = false;
    for (const s of samples) {
      if (s.altitudeM !== null) apogee = Math.max(apogee ?? -Infinity, s.altitudeM);
      if (s.vspeedMs !== null) vmax = Math.max(vmax ?? -Infinity, s.vspeedMs);
      amax = Math.max(amax ?? 0, s.accelG);
      saturated ||= s.saturated;
    }
    return { apogee, vmax, amax, saturated };
  }, [samples]);

  if (samples.length === 0) {
    return <p className="muted">Aucune mesure pour l'instant. Connecte le PC au WiFi « fusee-axel ».</p>;
  }

  return (
    <>
      <div className="stats">
        <Stat label="Altitude max" value={stats.apogee} unit="m" />
        <Stat label="Vitesse verticale max" value={stats.vmax} unit="m/s" />
        <Stat label="Accélération max" value={stats.amax} unit="g" />
        {stats.saturated && (
          <p className="warn small">L'accéléromètre a saturé (±16 g) : l'accélération réelle était plus forte.</p>
        )}
      </div>
      <div className="charts">
        <Chart data={data} dataKey="altitude" color={c['--series-1']} unit="m" title="Altitude" />
        <Chart data={data} dataKey="accel" color={c['--series-2']} unit="g" title="Accélération" reference={16} />
        <Chart data={data} dataKey="vspeed" color={c['--series-3']} unit="m/s" title="Vitesse verticale" />
      </div>
    </>
  );
}
