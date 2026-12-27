// Shared server-health signalling.
// The API client (axios) and the agent screen (fetch) report failures here;
// <ServerStatusGate /> listens and shows the "server not responding" screen.

export type ServerIssue = 'timeout' | 'unreachable' | 'unavailable';

export interface ServerStatusDetail {
  down: boolean;
  kind?: ServerIssue;
  at: number;
}

export const SERVER_EVENT = 'hrc-server-status';
export const API_ORIGIN: string =
  ((import.meta as any).env?.VITE_API_URL as string | undefined)?.replace(/\/api\/?$/, '') || 'http://localhost:3001';

let currentlyDown = false;

export function reportServerIssue(kind: ServerIssue) {
  currentlyDown = true;
  window.dispatchEvent(new CustomEvent<ServerStatusDetail>(SERVER_EVENT, { detail: { down: true, kind, at: Date.now() } }));
}

// Called after any successful response. Only emits when we were previously down.
export function reportServerOk() {
  if (!currentlyDown) return;
  currentlyDown = false;
  window.dispatchEvent(new CustomEvent<ServerStatusDetail>(SERVER_EVENT, { detail: { down: false, at: Date.now() } }));
}

// Classify a failed axios/fetch error. Returns null when the server did answer (4xx/5xx other than gateway errors).
export function classifyError(err: any): ServerIssue | null {
  const status: number | undefined = err?.response?.status;
  if (status === 502 || status === 503 || status === 504) return 'unavailable';
  if (status) return null;
  const msg = String(err?.message || '').toLowerCase();
  if (err?.code === 'ECONNABORTED' || err?.name === 'AbortError' || msg.includes('timeout') || msg.includes('aborted')) return 'timeout';
  return 'unreachable';
}

// Lightweight reachability probe (does not need a login).
export async function pingServer(timeoutMs = 6000): Promise<boolean> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`${API_ORIGIN}/health`, { signal: ctrl.signal, cache: 'no-store' });
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}
