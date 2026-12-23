import { useEffect, useState } from 'react';
import { api } from '../api';
import { errorText, useT } from '../i18n';
import type { AppConfig, RocketAxis } from '../types';

const AXES: RocketAxis[] = ['z', '-z', 'x', '-x', 'y', '-y'];

export function ConfigPanel({ config }: { config: AppConfig | null }) {
  const [draft, setDraft] = useState<AppConfig | null>(config);
  const t = useT();
  // ok = envoyé ; sinon l'erreur, traduite à l'affichage
  const [message, setMessage] = useState<{ ok: true } | { error: unknown } | null>(null);

  useEffect(() => setDraft(config), [config]);

  if (!draft) return <section className="card">{t.loading}</section>;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.saveConfig(draft);
      setMessage({ ok: true });
    } catch (err) {
      setMessage({ error: err });
    }
  };

  return (
    <form className="card form" onSubmit={save}>
      <h2>{t.settings}</h2>
      <label>
        {t.sendInterval}
        <input
          type="number"
          min={50}
          max={10000}
          step={50}
          value={draft.sendIntervalMs}
          onChange={(e) => setDraft({ ...draft, sendIntervalMs: Number(e.target.value) })}
        />
      </label>
      <label>
        {t.sampleHz}
        <input
          type="number"
          min={1}
          max={100}
          value={draft.sampleHz}
          onChange={(e) => setDraft({ ...draft, sampleHz: Number(e.target.value) })}
        />
      </label>
      <label>
        {t.rocketAxis}
        <select
          value={draft.rocketAxis}
          onChange={(e) => setDraft({ ...draft, rocketAxis: e.target.value as RocketAxis })}
        >
          {AXES.map((a) => (
            <option key={a}>{a}</option>
          ))}
        </select>
      </label>
      <button type="submit">{t.save}</button>
      {message &&
        ('ok' in message ? (
          <p className="muted small">{t.sentToRocket}</p>
        ) : (
          <p className="error">{errorText(message.error, t)}</p>
        ))}
    </form>
  );
}
