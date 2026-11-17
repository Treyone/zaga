import { useState } from 'react';
import { api } from '../api';
import type { LaunchInfo } from '../types';

export function LaunchPanel({ launch }: { launch: LaunchInfo | null }) {
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);

  const start = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.newLaunch(name);
      setName('');
      setError(null);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <form className="card form" onSubmit={start}>
      <h2>Lancement</h2>
      <p className="muted small">
        En cours : <strong>{launch?.name ?? '—'}</strong>
      </p>
      <p className="muted small">
        Pose la fusée sur le pas de tir, attends 2 secondes sans bouger, puis déclare le lancement : la pression
        actuelle devient l'altitude 0.
      </p>
      <label>
        Nom (facultatif)
        <input value={name} placeholder="ex. essai 1 bar 4" onChange={(e) => setName(e.target.value)} />
      </label>
      <button type="submit" className="primary">
        Nouveau lancement
      </button>
      {error && <p className="error">{error}</p>}
    </form>
  );
}
