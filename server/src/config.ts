import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AppConfig, RocketAxis } from './types.js';

export const SERVER_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const REPO_ROOT = path.resolve(SERVER_ROOT, '..');
const CONFIG_FILE = path.join(SERVER_ROOT, 'config.json');

export const DEFAULT_CONFIG: AppConfig = { sendIntervalMs: 250, sampleHz: 50, rocketAxis: 'z' };
const AXES: RocketAxis[] = ['x', '-x', 'y', '-y', 'z', '-z'];

// Retourne une config valide, ou lève une erreur avec un message lisible
export function validateConfig(input: Partial<AppConfig>, base: AppConfig): AppConfig {
  const next = { ...base, ...input };
  const interval = Number(next.sendIntervalMs);
  const hz = Number(next.sampleHz);
  if (!Number.isInteger(interval) || interval < 50 || interval > 10000) {
    throw new Error("L'intervalle d'envoi doit être un entier entre 50 et 10000 ms");
  }
  if (!Number.isInteger(hz) || hz < 1 || hz > 100) {
    throw new Error('La fréquence de mesure doit être un entier entre 1 et 100 Hz');
  }
  if (!AXES.includes(next.rocketAxis)) {
    throw new Error(`L'axe de la fusée doit être l'un de ${AXES.join(', ')}`);
  }
  return { sendIntervalMs: interval, sampleHz: hz, rocketAxis: next.rocketAxis };
}

export function loadConfig(): AppConfig {
  try {
    return validateConfig(JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8')), DEFAULT_CONFIG);
  } catch {
    return { ...DEFAULT_CONFIG };
  }
}

export function saveConfig(config: AppConfig): void {
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2) + '\n');
}
