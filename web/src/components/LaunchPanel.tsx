import { useState } from 'react';
import { api } from '../api';
import { errorText, useT } from '../i18n';
import type { LaunchInfo } from '../types';

export function LaunchPanel({ launch }: { launch: LaunchInfo | null }) {
  const [name, setName] = useState('');
  const t = useT();
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await action();
      setError(null);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  const start = (e: React.FormEvent) => {
    e.preventDefault();
    run(async () => {
      await api.newLaunch(name);
      setName('');
    });
  };

  const stop = () => run(api.stopLaunch);

  if (launch?.recording) {
    return (
      <div className="card form">
        <h2>{t.launch}</h2>
        <p className="muted small">
          {t.recordingNow} <strong>{launch.name}</strong> <span className="pill ok small">{t.recording}</span>
        </p>
        <p className="muted small">
          {t.samples(launch.sampleCount)} · {t.sizeKb(Math.round(launch.sizeBytes / 1024))}
        </p>
        <p className="muted small">
          {t.stopHint}
        </p>
        <button type="button" className="primary" onClick={stop} disabled={busy}>
          {t.stopLaunch}
        </button>
        {error !== null && <p className="error">{errorText(error, t)}</p>}
      </div>
    );
  }

  return (
    <form className="card form" onSubmit={start}>
      <h2>{t.launch}</h2>
      <p className="muted small">{t.noLaunch}</p>
      <p className="muted small">{t.startHint}</p>
      <label>
        {t.nameOptional}
        <input value={name} placeholder={t.namePlaceholder} onChange={(e) => setName(e.target.value)} />
      </label>
      <button type="submit" className="primary" disabled={busy}>
        {t.newLaunch}
      </button>
      {error !== null && <p className="error">{errorText(error, t)}</p>}
    </form>
  );
}
