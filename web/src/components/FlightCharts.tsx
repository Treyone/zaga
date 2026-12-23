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

// Réduit le nombre de points affichés en gardant les pics d'accélération.
// Avec windowS, on ne garde que les dernières secondes (fenêtre glissante) et le temps
// est relatif à la dernière mesure. L'horloge du serveur sert de base de temps, car
// millis() de l'ESP32 repart de zéro à chaque redémarrage.
function decimate(samples: Sample[], windowS?: number): Point[] {
  if (samples.length === 0) return [];
  let rows: { ms: number; s: Sample }[];
  let t0: number;
  if (windowS !== undefined) {
    const tEnd = Date.parse(samples[samples.length - 1].serverTime);
    rows = [];
    for (let i = samples.length - 1; i >= 0; i--) {
      const ms = Date.parse(samples[i].serverTime);
      if (ms < tEnd - windowS * 1000 - 1000) break;
      if (ms >= tEnd - windowS * 1000 && ms <= tEnd) rows.push({ ms, s: samples[i] });
    }
    rows.sort((a, b) => a.ms - b.ms);
    t0 = tEnd;
  } else {
    rows = samples.map((s) => ({ ms: s.tMs, s }));
    t0 = samples[0].tMs;
  }
  const stride = Math.max(1, Math.ceil(rows.length / MAX_POINTS));
  const points: Point[] = [];
  for (let i = 0; i < rows.length; i += stride) {
    let peak = rows[i].s;
    for (let j = i; j < Math.min(i + stride, rows.length); j++) {
      if (rows[j].s.accelG > peak.accelG) peak = rows[j].s;
    }
    const s = rows[i].s;
    points.push({
      t: (rows[i].ms - t0) / 1000,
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
  domain,
}: {
  data: Point[];
  domain: [number | string, number | string];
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
          domain={domain}
          allowDataOverflow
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

// windowS : affiche seulement les dernières secondes (suivi en direct)
export function FlightCharts({ samples, windowS }: { samples: Sample[]; windowS?: number }) {
  const c = useThemeColors();
  const data = useMemo(() => decimate(samples, windowS), [samples, windowS]);
  const domain: [number | string, number | string] = windowS !== undefined ? [-windowS, 0] : ['dataMin', 'dataMax'];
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
    return <p className="muted">Aucune mesure pour l'instant. Connecte le PC au WiFi « ZAGA ».</p>;
  }

  return (
    <>
      <div className="stats">
        <Stat label="Altitude max" value={stats.apogee} unit="m" />
        <Stat label="Vitesse verticale max" value={stats.vmax} unit="m/s" />
        <Stat label="Accélération max" value={stats.amax} unit="g" />
        {stats.saturated && (
          <p className="warn small">L'accéléromètre a saturé (±30 g) : l'accélération réelle était plus forte.</p>
        )}
      </div>
      <div className="charts">
        <Chart data={data} domain={domain} dataKey="altitude" color={c['--series-1']} unit="m" title="Altitude" />
        <Chart data={data} domain={domain} dataKey="accel" color={c['--series-2']} unit="g" title="Accélération" reference={30} />
        <Chart data={data} domain={domain} dataKey="vspeed" color={c['--series-3']} unit="m/s" title="Vitesse verticale" />
      </div>
    </>
  );
}
