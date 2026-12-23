import { useT } from '../i18n';
import type { LiveState } from '../useLive';

export function StatusBar({ live }: { live: LiveState }) {
  const t = useT();
  const { serverConnected, status, launch } = live;
  const rocketOk = serverConnected && status?.connected;
  const catchingUp = rocketOk && (status?.lagMs ?? 0) > 2000;

  return (
    <div className="status">
      <span className={`pill ${serverConnected ? 'ok' : 'bad'}`}>
        {serverConnected ? t.serverConnected : t.serverDisconnected}
      </span>
      <span className={`pill ${rocketOk ? (catchingUp ? 'warn' : 'ok') : 'bad'}`}>
        {rocketOk
          ? catchingUp
            ? t.rocketCatchingUp(Math.round(status!.lagMs! / 1000))
            : t.rocketConnected
          : t.rocketOffline}
      </span>
      {launch && <span className="pill">{t.samples(launch.sampleCount)}</span>}
      {status?.firmware && <span className="muted small">{t.firmware(status.firmware)}</span>}
    </div>
  );
}
