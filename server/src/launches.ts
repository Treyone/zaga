import fs from 'node:fs';
import path from 'node:path';
import { CSV_HEADER, parseCsv, sampleToCsv } from './csv.js';
import type { LaunchInfo, Sample } from './types.js';

// En mémoire on garde les mesures du lancement courant pour l'affichage
const MAX_MEMORY_SAMPLES = 50_000;

function slug(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

function timestamp(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}-${p(d.getMinutes())}-${p(
    d.getSeconds()
  )}`;
}

interface CurrentLaunch {
  id: string;
  name: string;
  startedAt: string;
  file: string;
  samples: Sample[];
  sampleCount: number;
}

export class LaunchManager {
  private current!: CurrentLaunch;

  constructor(private readonly dir: string) {
    fs.mkdirSync(dir, { recursive: true });
    this.start('attente');
  }

  // Ferme le lancement courant et en commence un nouveau.
  // Le fichier n'est créé qu'à la première mesure.
  start(name = ''): LaunchInfo {
    const now = new Date();
    const s = slug(name);
    let id = s ? `${timestamp(now)}_${s}` : timestamp(now);
    for (let n = 2; fs.existsSync(this.fileFor(id)) || id === this.current?.id; n++) {
      id = `${timestamp(now)}${s ? `_${s}` : ''}-${n}`;
    }
    this.current = {
      id,
      name: name || 'lancement',
      startedAt: now.toISOString(),
      file: this.fileFor(id),
      samples: [],
      sampleCount: 0,
    };
    return this.currentInfo();
  }

  append(samples: Sample[]): void {
    if (samples.length === 0) return;
    const c = this.current;
    const lines = samples.map(sampleToCsv).join('\n') + '\n';
    if (!fs.existsSync(c.file)) fs.writeFileSync(c.file, CSV_HEADER + '\n');
    fs.appendFileSync(c.file, lines);
    c.sampleCount += samples.length;
    c.samples.push(...samples);
    if (c.samples.length > MAX_MEMORY_SAMPLES) c.samples.splice(0, c.samples.length - MAX_MEMORY_SAMPLES);
  }

  currentInfo(): LaunchInfo {
    const c = this.current;
    return { id: c.id, name: c.name, startedAt: c.startedAt, sampleCount: c.sampleCount, sizeBytes: this.size(c.file) };
  }

  currentSamples(): Sample[] {
    return this.current.samples;
  }

  list(): LaunchInfo[] {
    return fs
      .readdirSync(this.dir)
      .filter((f) => f.endsWith('.csv'))
      .map((f) => {
        const id = f.slice(0, -4);
        const file = this.fileFor(id);
        const stat = fs.statSync(file);
        const name = id.split('_').slice(2).join('_') || 'lancement';
        const sampleCount = Math.max(0, fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).length - 1);
        return { id, name, startedAt: stat.birthtime.toISOString(), sampleCount, sizeBytes: stat.size };
      })
      .sort((a, b) => b.id.localeCompare(a.id));
  }

  // Chemin du fichier CSV, ou null si l'identifiant est invalide/inexistant
  fileOf(id: string): string | null {
    if (!/^[\w-]+$/.test(id)) return null;
    const file = this.fileFor(id);
    return fs.existsSync(file) ? file : null;
  }

  read(id: string): Sample[] | null {
    const file = this.fileOf(id);
    return file ? parseCsv(fs.readFileSync(file, 'utf8')) : null;
  }

  private fileFor(id: string): string {
    return path.join(this.dir, `${id}.csv`);
  }

  private size(file: string): number {
    return fs.existsSync(file) ? fs.statSync(file).size : 0;
  }
}
