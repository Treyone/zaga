import { useEffect, useState } from 'react';
import { CartesianGrid, Line, LineChart, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from '../api';
import { errorText, useT } from '../i18n';
import { useThemeColors } from '../theme';
import type { Trajectory as TrajectoryData } from '../types';

export function Trajectory({ launchId }: { launchId: string }) {
  const c = useThemeColors();
  const t = useT();
  const [data, setData] = useState<TrajectoryData | null>(null);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    setData(null);
    setError(null);
    api.trajectory(launchId).then(setData, setError);
  }, [launchId]);

  if (error !== null) return <p className="muted">{errorText(error, t)}</p>;
  if (!data) return <p className="muted">{t.computing}</p>;

  const distances = data.points.map((p) => p.distanceM);
  const maxAxis = Math.ceil(Math.max(data.apogeeM, ...distances, 1) / 5) * 5;
  const minX = Math.floor(Math.min(0, ...distances) / 5) * 5;

  return (
    <div className="chart">
      <h3>{t.trajectory}</h3>
      <div className="stats">
        <div className="stat">
          <span className="muted small">{t.apogee}</span>
          <span>
            <strong>{data.apogeeM.toFixed(1)}</strong> {t.apogeeAt(data.apogeeTimeS.toFixed(1))}
          </span>
        </div>
        <div className="stat">
          <span className="muted small">{t.launchAngle}</span>
          <span>
            <strong>{data.launchAngleDeg.toFixed(0)}</strong>
            {t.fromVertical}
          </span>
        </div>
        <div className="stat">
          <span className="muted small">{t.landingDistance}</span>
          <span>
            <strong>{data.rangeM.toFixed(1)}</strong> m
          </span>
        </div>
      </div>
      <LineChart
        responsive
        style={{ width: '100%', maxWidth: 800, aspectRatio: 1.6 }}
        data={data.points}
        margin={{ top: 8, right: 16, bottom: 16, left: 0 }}
      >
        <CartesianGrid stroke={c['--grid']} />
        <XAxis
          dataKey="distanceM"
          type="number"
          domain={[minX, maxAxis]}
          allowDecimals={false}
          unit=" m"
          stroke={c['--muted']}
          fontSize={12}
        />
        <YAxis
          dataKey="altitudeM"
          type="number"
          domain={[0, maxAxis]}
          unit=" m"
          stroke={c['--muted']}
          fontSize={12}
          width={48}
        />
        <Tooltip
          contentStyle={{ background: c['--surface'], border: `1px solid ${c['--grid']}`, color: c['--text'] }}
          formatter={(v, name) => [`${Number(v).toFixed(1)} m`, name === 'altitudeM' ? t.altitude : t.distance]}
          labelFormatter={(v) => t.distanceAt(Number(v).toFixed(1))}
        />
        <Line dataKey="altitudeM" stroke={c['--series-1']} strokeWidth={2} dot={false} isAnimationActive={false} />
      </LineChart>
      <p className="muted small">
        {t.trajectoryNote}
      </p>
    </div>
  );
}
