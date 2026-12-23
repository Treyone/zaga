import { ApiError } from './i18n';
import type { AppConfig, LaunchInfo, Sample, Trajectory } from './types';

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(body.error ?? '', res.status, body.code);
  return body as T;
}

export const api = {
  saveConfig: (config: Partial<AppConfig>) =>
    request<AppConfig>('/api/config', { method: 'PUT', body: JSON.stringify(config) }),
  newLaunch: (name: string) => request<LaunchInfo>('/api/launches', { method: 'POST', body: JSON.stringify({ name }) }),
  stopLaunch: () => request<LaunchInfo>('/api/launches/stop', { method: 'POST' }),
  launches: () => request<{ current: LaunchInfo; launches: LaunchInfo[] }>('/api/launches'),
  samples: (id: string) => request<Sample[]>(`/api/launches/${encodeURIComponent(id)}/samples`),
  trajectory: (id: string) => request<Trajectory>(`/api/launches/${encodeURIComponent(id)}/trajectory`),
  csvUrl: (id: string) => `/api/launches/${encodeURIComponent(id)}/csv`,
};
