import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import { loadConfig, REPO_ROOT, saveConfig, validateConfig } from './config.js';
import { LaunchManager } from './launches.js';
import { estimateTrajectory, LiveProcessor } from './physics.js';
import { RocketLink } from './rocketLink.js';
import type { Sample } from './types.js';
import { UiSocket } from './uiSocket.js';

const PORT = Number(process.env.PORT ?? 3000);
const ROCKET_URL = process.env.ROCKET_URL ?? 'ws://192.168.4.1:81';
const DATA_DIR = process.env.DATA_DIR ?? path.join(REPO_ROOT, 'data', 'launches');
const WEB_DIST = path.join(REPO_ROOT, 'web', 'dist');

let config = loadConfig();
const launches = new LaunchManager(DATA_DIR);
const processor = new LiveProcessor();
const rocket = new RocketLink(ROCKET_URL, config);

const app = express();
app.use(express.json());

app.get('/api/config', (_req, res) => {
  res.json(config);
});

app.put('/api/config', (req, res) => {
  try {
    config = validateConfig(req.body ?? {}, config);
  } catch (err) {
    res.status(400).json({ error: (err as Error).message, code: (err as { code?: string }).code });
    return;
  }
  saveConfig(config);
  rocket.setConfig(config);
  ui.broadcast({ type: 'config', config });
  res.json(config);
});

app.get('/api/launches', (_req, res) => {
  res.json({ current: launches.currentInfo(), launches: launches.list() });
});

app.post('/api/launches', (req, res) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const launch = launches.start(name);
  processor.resetGround();
  ui.broadcast({ type: 'launch', launch });
  res.status(201).json(launch);
});

app.post('/api/launches/stop', (_req, res) => {
  const launch = launches.stop();
  if (!launch) {
    res.status(409).json({ error: 'Aucun lancement en cours', code: 'no_active_launch' });
    return;
  }
  ui.broadcast({ type: 'launch', launch: launches.currentInfo() });
  res.json(launch);
});

app.get('/api/launches/:id/csv', (req, res) => {
  const file = launches.fileOf(req.params.id);
  if (!file) {
    res.status(404).json({ error: 'Lancement introuvable', code: 'launch_not_found' });
    return;
  }
  res.download(file);
});

app.get('/api/launches/:id/samples', (req, res) => {
  const samples = launches.read(req.params.id);
  if (!samples) {
    res.status(404).json({ error: 'Lancement introuvable', code: 'launch_not_found' });
    return;
  }
  res.json(samples);
});

app.get('/api/launches/:id/trajectory', (req, res) => {
  const samples = launches.read(req.params.id);
  if (!samples) {
    res.status(404).json({ error: 'Lancement introuvable', code: 'launch_not_found' });
    return;
  }
  const trajectory = estimateTrajectory(samples, config.rocketAxis);
  if (!trajectory) {
    res.status(422).json({ error: 'Aucun décollage détecté dans ce lancement', code: 'no_liftoff' });
    return;
  }
  res.json(trajectory);
});

// Interface web compilée (yarn build)
if (fs.existsSync(WEB_DIST)) {
  app.use(express.static(WEB_DIST));
  app.get('/{*path}', (_req, res) => res.sendFile(path.join(WEB_DIST, 'index.html')));
}

const server = http.createServer(app);
const ui = new UiSocket(server, (send) => {
  send({ type: 'config', config });
  send({ type: 'status', status: rocket.status() });
  send({ type: 'launch', launch: launches.currentInfo() });
  send({ type: 'samples', samples: launches.currentSamples() });
});

rocket.on('samples', (raw, bootId, serverTimeOf) => {
  const samples: Sample[] = raw.map((r) => ({
    ...r,
    bootId,
    serverTime: serverTimeOf(r.tMs).toISOString(),
    ...processor.process(r),
  }));
  launches.append(samples);
  ui.broadcast({ type: 'samples', samples });
});

let lastStatusBroadcast = 0;
rocket.on('status', (status) => {
  // Limite à 4 messages d'état par seconde
  const now = Date.now();
  if (now - lastStatusBroadcast < 250 && status.connected) return;
  lastStatusBroadcast = now;
  ui.broadcast({ type: 'status', status });
  ui.broadcast({ type: 'launch', launch: launches.currentInfo() });
});

server.listen(PORT, () => {
  console.log(`Interface : http://localhost:${PORT}`);
  console.log(`Fusée attendue sur ${ROCKET_URL}`);
  rocket.start();
});
