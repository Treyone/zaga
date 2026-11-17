import { useEffect, useState } from 'react';
import type { AppConfig, LaunchInfo, RocketStatus, Sample } from './types';

export interface LiveState {
  serverConnected: boolean;
  config: AppConfig | null;
  status: RocketStatus | null;
  launch: LaunchInfo | null;
  samples: Sample[];
}

const MAX_SAMPLES = 50_000;

// Connexion WebSocket au serveur Node, avec reconnexion automatique
export function useLive(): LiveState {
  const [state, setState] = useState<LiveState>({
    serverConnected: false,
    config: null,
    status: null,
    launch: null,
    samples: [],
  });

  useEffect(() => {
    let ws: WebSocket | null = null;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let closed = false;

    const connect = () => {
      const proto = location.protocol === 'https:' ? 'wss' : 'ws';
      ws = new WebSocket(`${proto}://${location.host}/live`);
      ws.onopen = () => setState((s) => ({ ...s, serverConnected: true, samples: [] }));
      ws.onclose = () => {
        setState((s) => ({ ...s, serverConnected: false }));
        if (!closed) retry = setTimeout(connect, 1000);
      };
      ws.onmessage = (ev) => {
        const msg = JSON.parse(ev.data);
        setState((s) => {
          switch (msg.type) {
            case 'config':
              return { ...s, config: msg.config };
            case 'status':
              return { ...s, status: msg.status };
            case 'launch':
              // Nouveau lancement : on repart d'une courbe vide
              return s.launch?.id === msg.launch.id
                ? { ...s, launch: msg.launch }
                : { ...s, launch: msg.launch, samples: [] };
            case 'samples': {
              const samples = s.samples.concat(msg.samples);
              return { ...s, samples: samples.length > MAX_SAMPLES ? samples.slice(-MAX_SAMPLES) : samples };
            }
            default:
              return s;
          }
        });
      };
    };

    connect();
    return () => {
      closed = true;
      clearTimeout(retry);
      ws?.close();
    };
  }, []);

  return state;
}
