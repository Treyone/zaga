// Faux ESP32 : point de terminaison WebSocket qui imite le firmware
// (tampon, numéros de séquence, accusés, renvoi), avec un vol simulé.
//
//   npm run sim                  -> ws://localhost:8081
//   npm run sim -- --drop        -> perd des messages et coupe la connexion de temps en temps
import { WebSocket, WebSocketServer } from 'ws';
import { FlightModel } from './flight.js';

const PORT = Number(process.env.SIM_PORT ?? 8081);
const DROP = process.argv.includes('--drop');
const BUFFER_CAPACITY = 3000;
const MAX_PER_MESSAGE = 60;
const ACK_TIMEOUT_MS = 1000;
const CYCLE_S = 40; // un vol toutes les 40 s

const bootId = Math.floor(Math.random() * 2 ** 31);
const start = Date.now();
const millis = () => Date.now() - start;

let sendIntervalMs = 250;
let sampleHz = 50;

type Tuple = (number | null)[];
const buffer: Tuple[] = [];
let nextSeq = 0;
let firstUnacked = 0;
let sendCursor = 0;
let lastAck = millis();

let flight = new FlightModel();
let flightStart = millis();

function sample(): void {
  if (flight.landed && millis() - flightStart > CYCLE_S * 1000) {
    flight = new FlightModel();
    flightStart = millis();
    console.log('[sim] nouveau vol dans 5 s');
  }
  const r = flight.step(1 / sampleHz);
  buffer[nextSeq % BUFFER_CAPACITY] = [
    nextSeq,
    millis(),
    +r.pressurePa.toFixed(1),
    +r.tempC.toFixed(2),
    +r.ax.toFixed(3),
    +r.ay.toFixed(3),
    +r.az.toFixed(3),
    +r.gx.toFixed(1),
    +r.gy.toFixed(1),
    +r.gz.toFixed(1),
  ];
  nextSeq++;
  const oldest = Math.max(0, nextSeq - BUFFER_CAPACITY);
  firstUnacked = Math.max(firstUnacked, oldest);
  sendCursor = Math.max(sendCursor, oldest);
}

let sampleTimer = setInterval(sample, 1000 / sampleHz);

const wss = new WebSocketServer({ port: PORT });
let client: WebSocket | null = null;

function sendPending(): void {
  if (!client || client.readyState !== WebSocket.OPEN) return;
  if (firstUnacked < nextSeq && millis() - lastAck > ACK_TIMEOUT_MS) {
    sendCursor = firstUnacked;
    lastAck = millis();
  }
  for (let m = 0; m < 8 && sendCursor < nextSeq; m++) {
    const samples: Tuple[] = [];
    while (samples.length < MAX_PER_MESSAGE && sendCursor < nextSeq) {
      samples.push(buffer[sendCursor % BUFFER_CAPACITY]);
      sendCursor++;
    }
    if (DROP && Math.random() < 0.1) continue; // message perdu
    client.send(JSON.stringify({ type: 'batch', bootId, firstUnacked, samples }));
  }
}

let sendTimer = setInterval(sendPending, sendIntervalMs);

wss.on('connection', (ws) => {
  console.log('[sim] client connecté');
  client = ws;
  sendCursor = firstUnacked;
  lastAck = millis();
  ws.send(JSON.stringify({ type: 'hello', bootId, fw: 'sim', uptimeMs: millis(), sendIntervalMs, sampleHz }));

  ws.on('message', (data) => {
    const msg = JSON.parse(data.toString());
    if (msg.type === 'config') {
      sendIntervalMs = msg.sendIntervalMs;
      sampleHz = msg.sampleHz;
      clearInterval(sendTimer);
      clearInterval(sampleTimer);
      sendTimer = setInterval(sendPending, sendIntervalMs);
      sampleTimer = setInterval(sample, 1000 / sampleHz);
      console.log(`[sim] config : envoi ${sendIntervalMs} ms, mesure ${sampleHz} Hz`);
    } else if (msg.type === 'ack' && msg.bootId === bootId && msg.seq < nextSeq && msg.seq >= firstUnacked) {
      firstUnacked = msg.seq + 1;
      sendCursor = Math.max(sendCursor, firstUnacked);
      lastAck = millis();
    }
  });
  ws.on('close', () => {
    console.log('[sim] client déconnecté');
    if (client === ws) client = null;
  });
});

if (DROP) {
  // Simule la fusée hors de portée : coupure de 3 s toutes les 15 s
  setInterval(() => {
    console.log('[sim] coupure de la connexion');
    client?.terminate();
    wss.options.verifyClient = () => false;
    setTimeout(() => (wss.options.verifyClient = undefined), 3000);
  }, 15000);
}

console.log(`[sim] fusée simulée sur ws://localhost:${PORT}${DROP ? ' (avec pertes)' : ''}`);
