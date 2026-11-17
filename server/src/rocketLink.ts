import { EventEmitter } from 'node:events';
import WebSocket from 'ws';
import { SeqTracker } from './seqTracker.js';
import type { AppConfig, RawSample, RocketStatus } from './types.js';

const RECONNECT_DELAY_MS = 1000;

type RawTuple = [number, number, number | null, number, number, number, number, number, number, number];

interface RocketEvents {
  samples: [samples: RawSample[], bootId: number, serverTimeOf: (tMs: number) => Date];
  status: [status: RocketStatus];
}

// Connexion WebSocket vers l'ESP32 (qui est le serveur WebSocket)
export class RocketLink extends EventEmitter<RocketEvents> {
  private ws: WebSocket | null = null;
  private tracker = new SeqTracker();
  private firmware: string | null = null;
  private connected = false;
  private receivedCount = 0;
  private lastSampleTMs: number | null = null;
  // Décalage horloge PC - millis() de l'ESP32. La plus petite valeur observée
  // est la meilleure estimation (la latence réseau ne fait que l'augmenter).
  private clockOffset: number | null = null;
  private stopped = false;

  constructor(private readonly url: string, private config: AppConfig) {
    super();
  }

  start(): void {
    this.stopped = false;
    this.connect();
  }

  stop(): void {
    this.stopped = true;
    this.ws?.close();
  }

  setConfig(config: AppConfig): void {
    this.config = config;
    this.sendConfig();
  }

  status(): RocketStatus {
    const lagMs =
      this.connected && this.lastSampleTMs !== null && this.clockOffset !== null
        ? Math.max(0, Date.now() - (this.lastSampleTMs + this.clockOffset))
        : null;
    return {
      connected: this.connected,
      url: this.url,
      bootId: this.tracker.currentBoot,
      firmware: this.firmware,
      lastSeq: this.tracker.ackSeq >= 0 ? this.tracker.ackSeq : null,
      lagMs,
      receivedCount: this.receivedCount,
    };
  }

  private connect(): void {
    const ws = new WebSocket(this.url, { handshakeTimeout: 3000 });
    this.ws = ws;

    ws.on('open', () => {
      this.connected = true;
      console.log(`[fusée] connectée à ${this.url}`);
      this.sendConfig();
      this.emitStatus();
    });
    ws.on('message', (data) => this.onMessage(data.toString()));
    ws.on('close', () => {
      if (this.connected) console.log('[fusée] connexion perdue');
      this.connected = false;
      this.ws = null;
      this.emitStatus();
      if (!this.stopped) setTimeout(() => this.connect(), RECONNECT_DELAY_MS);
    });
    ws.on('error', () => {
      // 'close' suit toujours 'error' : la reconnexion est gérée là-bas
    });
  }

  private send(msg: object): void {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(msg));
  }

  private sendConfig(): void {
    this.send({ type: 'config', sendIntervalMs: this.config.sendIntervalMs, sampleHz: this.config.sampleHz });
  }

  private onMessage(text: string): void {
    let msg: any;
    try {
      msg = JSON.parse(text);
    } catch {
      return;
    }

    if (msg.type === 'hello') {
      this.firmware = msg.fw ?? null;
      if (msg.bootId !== this.tracker.currentBoot) this.clockOffset = null;
      this.tracker.setBoot(msg.bootId);
      this.updateOffset(msg.uptimeMs);
      console.log(`[fusée] firmware ${msg.fw}, démarrage ${msg.bootId}`);
      this.emitStatus();
      return;
    }

    if (msg.type === 'batch' && Array.isArray(msg.samples)) {
      this.tracker.setBoot(msg.bootId);
      const fresh: RawSample[] = [];
      for (const t of msg.samples as RawTuple[]) {
        if (!Array.isArray(t) || t.length < 10) continue;
        this.updateOffset(t[1]);
        if (!this.tracker.accept(t[0], msg.firstUnacked ?? 0)) continue;
        fresh.push({
          seq: t[0],
          tMs: t[1],
          pressurePa: t[2],
          tempC: t[3],
          ax: t[4],
          ay: t[5],
          az: t[6],
          gx: t[7],
          gy: t[8],
          gz: t[9],
        });
      }
      if (this.tracker.ackSeq >= 0) this.send({ type: 'ack', bootId: msg.bootId, seq: this.tracker.ackSeq });
      if (fresh.length) {
        this.receivedCount += fresh.length;
        this.lastSampleTMs = fresh[fresh.length - 1].tMs;
        const offset = this.clockOffset ?? 0;
        this.emit('samples', fresh, msg.bootId, (tMs) => new Date(tMs + offset));
      }
      this.emitStatus();
    }
  }

  private updateOffset(tMs: number): void {
    const offset = Date.now() - tMs;
    if (this.clockOffset === null || offset < this.clockOffset) this.clockOffset = offset;
  }

  private emitStatus(): void {
    this.emit('status', this.status());
  }
}
