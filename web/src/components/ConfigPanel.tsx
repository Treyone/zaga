import { useEffect, useState } from 'react';
import { api } from '../api';
import type { AppConfig, RocketAxis } from '../types';

const AXES: RocketAxis[] = ['z', '-z', 'x', '-x', 'y', '-y'];

export function ConfigPanel({ config }: { config: AppConfig | null }) {
  const [draft, setDraft] = useState<AppConfig | null>(config);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);

  useEffect(() => setDraft(config), [config]);

  if (!draft) return <section className="card">Chargement…</section>;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.saveConfig(draft);
      setMessage({ text: 'Envoyé à la fusée', error: false });
    } catch (err) {
      setMessage({ text: (err as Error).message, error: true });
    }
  };

  return (
    <form className="card form" onSubmit={save}>
      <h2>Réglages</h2>
      <label>
        Intervalle d'envoi (ms)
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
        Fréquence de mesure (Hz)
        <input
          type="number"
          min={1}
          max={100}
          value={draft.sampleHz}
          onChange={(e) => setDraft({ ...draft, sampleHz: Number(e.target.value) })}
        />
      </label>
      <label>
        Axe du capteur vers le nez
        <select
          value={draft.rocketAxis}
          onChange={(e) => setDraft({ ...draft, rocketAxis: e.target.value as RocketAxis })}
        >
          {AXES.map((a) => (
            <option key={a}>{a}</option>
          ))}
        </select>
      </label>
      <button type="submit">Enregistrer</button>
      {message && <p className={message.error ? 'error' : 'muted small'}>{message.text}</p>}
    </form>
  );
}
