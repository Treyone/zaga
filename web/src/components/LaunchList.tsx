import { useEffect, useState } from 'react';
import { api } from '../api';
import { useT } from '../i18n';
import type { LaunchInfo, Sample } from '../types';
import { FlightCharts } from './FlightCharts';
import { Trajectory } from './Trajectory';

export function LaunchList({ currentId }: { currentId: string | null }) {
  const t = useT();
  const [launches, setLaunches] = useState<LaunchInfo[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [samples, setSamples] = useState<Sample[] | null>(null);

  const refresh = () =>
    api.launches().then(
      (r) => setLaunches(r.launches),
      () => {}
    );

  // Recharge la liste quand un nouveau lancement commence
  useEffect(() => {
    refresh();
  }, [currentId]);

  const open = (id: string) => {
    if (selected === id) {
      setSelected(null);
      return;
    }
    setSelected(id);
    setSamples(null);
    api.samples(id).then(setSamples, () => setSamples([]));
  };

  return (
    <section className="card">
      <div className="row">
        <h2>{t.savedLaunches}</h2>
        <button onClick={refresh}>{t.refresh}</button>
      </div>
      {launches.length === 0 && <p className="muted">{t.noFiles}</p>}
      <ul className="launches">
        {launches.map((l) => (
          <li key={l.id}>
            <div className="row">
              <div>
                <strong>{l.name}</strong> <span className="muted small">{l.id}</span>
                {l.recording && <span className="pill ok small">{t.inProgress}</span>}
                <div className="muted small">
                  {t.samples(l.sampleCount)} · {t.sizeKb(Math.round(l.sizeBytes / 1024))}
                </div>
              </div>
              <div className="actions">
                <button onClick={() => open(l.id)}>{selected === l.id ? t.close : t.view}</button>
                <a className="button" href={api.csvUrl(l.id)}>
                  CSV
                </a>
              </div>
            </div>
            {selected === l.id && (
              <div className="detail">
                {samples === null ? <p className="muted">{t.loading}</p> : <FlightCharts samples={samples} />}
                <Trajectory launchId={l.id} />
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
