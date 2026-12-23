import { useState } from 'react';
import { api } from '../api';
import type { LaunchInfo } from '../types';

export function LaunchPanel({ launch }: { launch: LaunchInfo | null }) {
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await action();
      setError(null);
    } catch (err) {
      setError((err as Error).message);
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
        <h2>Lancement</h2>
        <p className="muted small">
          En cours : <strong>{launch.name}</strong> <span className="pill ok small">enregistrement</span>
        </p>
        <p className="muted small">
          {launch.sampleCount} mesures · {(launch.sizeBytes / 1024).toFixed(0)} Ko
        </p>
        <p className="muted small">
          Une fois la fusée récupérée, arrête le lancement : le fichier CSV est finalisé et apparaît dans la liste.
        </p>
        <button type="button" className="primary" onClick={stop} disabled={busy}>
          Arrêter le lancement
        </button>
        {error && <p className="error">{error}</p>}
      </div>
    );
  }

  return (
    <form className="card form" onSubmit={start}>
      <h2>Lancement</h2>
      <p className="muted small">Aucun lancement en cours : les mesures s'affichent mais ne sont pas enregistrées.</p>
      <p className="muted small">
        Pose la fusée sur le pas de tir, attends 2 secondes sans bouger, puis déclare le lancement : la pression
        actuelle devient l'altitude 0.
      </p>
      <label>
        Nom (facultatif)
        <input value={name} placeholder="ex. essai 1 bar 4" onChange={(e) => setName(e.target.value)} />
      </label>
      <button type="submit" className="primary" disabled={busy}>
        Nouveau lancement
      </button>
      {error && <p className="error">{error}</p>}
    </form>
  );
}
