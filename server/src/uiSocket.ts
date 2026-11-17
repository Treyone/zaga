import type { Server } from 'node:http';
import { WebSocket, WebSocketServer } from 'ws';

// WebSocket vers les navigateurs (/live) : diffusion des données en temps réel
export class UiSocket {
  private wss: WebSocketServer;

  constructor(server: Server, onConnect: (send: (msg: object) => void) => void) {
    this.wss = new WebSocketServer({ server, path: '/live' });
    this.wss.on('connection', (ws) => onConnect((msg) => ws.send(JSON.stringify(msg))));
  }

  broadcast(msg: object): void {
    const text = JSON.stringify(msg);
    for (const client of this.wss.clients) {
      if (client.readyState === WebSocket.OPEN) client.send(text);
    }
  }
}
