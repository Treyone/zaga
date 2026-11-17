import type { LiveState } from '../useLive';

export function StatusBar({ live }: { live: LiveState }) {
  const { serverConnected, status, launch } = live;
  const rocketOk = serverConnected && status?.connected;
  const catchingUp = rocketOk && (status?.lagMs ?? 0) > 2000;

  return (
    <div className="status">
      <span className={`pill ${serverConnected ? 'ok' : 'bad'}`}>
        Serveur {serverConnected ? 'connecté' : 'déconnecté'}
      </span>
      <span className={`pill ${rocketOk ? (catchingUp ? 'warn' : 'ok') : 'bad'}`}>
        Fusée{' '}
        {rocketOk
          ? catchingUp
            ? `rattrapage (${Math.round(status!.lagMs! / 1000)} s de retard)`
            : 'connectée'
          : 'hors ligne'}
      </span>
      {launch && <span className="pill">{launch.sampleCount} mesures</span>}
      {status?.firmware && <span className="muted small">firmware {status.firmware}</span>}
    </div>
  );
}
