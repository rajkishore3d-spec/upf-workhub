import { useSyncExternalStore } from 'react';
import { api } from './api';

// Shared "needs attention" alerts: the page, the sidebar badge and the header bell all read from here,
// so resolving an alert updates every count at once.

export interface Task {
  id: string | number;
  title: string;
  deadline: string;
  employee: { user: { name: string } };
  submission?: unknown;
}

export interface Employee {
  id: string | number;
  user: { name: string };
  department: string;
}

export interface Device {
  id: string | number;
  deviceName: string;
  user: { name: string };
}

export interface NeedsAttentionResponse {
  overdueTasks: Task[];
  absentEmployees: Employee[];
  offlineDevices: Device[];
  pendingReviews: Task[];
}

// ── Normalised alert shape (matches existing JSX exactly) ───────────────────

export interface Alert {
  id: string;
  type: string;
  emp: string;
  code: string;
  detail: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM';
  time: string;
}

export function buildAlerts(data: NeedsAttentionResponse): Alert[] {
  const alerts: Alert[] = [];

  data.overdueTasks.forEach((t) => {
    alerts.push({
      id: `overdue-${t.id}`,
      type: 'Overdue Task',
      emp: t.employee?.user?.name ?? 'Unknown',
      code: `TASK-${t.id}`,
      detail: `Task "${t.title}" deadline ${new Date(t.deadline).toLocaleDateString()} passed without a submission.`,
      severity: 'CRITICAL',
      time: new Date(t.deadline).toLocaleDateString(),
    });
  });

  data.absentEmployees.forEach((e) => {
    alerts.push({
      id: `absent-${e.id}`,
      type: 'Unexcused Absence',
      emp: e.user?.name ?? 'Unknown',
      code: `EMP-${e.id}`,
      detail: `Employee from ${e.department} is absent without an approved leave record.`,
      severity: 'HIGH',
      time: 'Today',
    });
  });

  data.offlineDevices.forEach((d) => {
    alerts.push({
      id: `device-${d.id}`,
      type: 'Offline Agent Drop',
      emp: d.user?.name ?? 'Unknown',
      code: `DEV-${d.id}`,
      detail: `Device "${d.deviceName}" heartbeat lost. Workstation may be disconnected.`,
      severity: 'MEDIUM',
      time: 'Recently',
    });
  });

  data.pendingReviews.forEach((t) => {
    alerts.push({
      id: `review-${t.id}`,
      type: 'Pending Review',
      emp: t.employee?.user?.name ?? 'Unknown',
      code: `TASK-${t.id}`,
      detail: `Task "${t.title}" (due ${new Date(t.deadline).toLocaleDateString()}) has a submission awaiting review.`,
      severity: 'HIGH',
      time: new Date(t.deadline).toLocaleDateString(),
    });
  });

  return alerts;
}


// ── Shared store ─────────────────────────────────────────────────────────────

const STORAGE_KEY = 'upf_resolved_alerts';

export interface AttentionState {
  alerts: Alert[];
  resolved: string[];
  loading: boolean;
  error: string | null;
  openCount: number;
}

function readResolved(): string[] {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'); } catch { return []; }
}

function makeState(alerts: Alert[], resolved: string[], loading: boolean, error: string | null): AttentionState {
  return { alerts, resolved, loading, error, openCount: alerts.filter(a => !resolved.includes(a.id)).length };
}

let state: AttentionState = makeState([], readResolved(), true, null);
const listeners = new Set<() => void>();
const emit = () => listeners.forEach(l => l());
const set = (next: AttentionState) => { state = next; emit(); };

export async function refreshAttention() {
  try {
    const r = await api.get<NeedsAttentionResponse>('/owner/needs-attention');
    set(makeState(buildAlerts(r.data), state.resolved, false, null));
  } catch {
    set(makeState(state.alerts, state.resolved, false, 'Failed to load attention alerts'));
  }
}

function saveResolved(ids: string[]) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(ids)); } catch { /* storage unavailable */ }
  set(makeState(state.alerts, ids, state.loading, state.error));
}

export const resolveAlert = (id: string) => saveResolved(state.resolved.includes(id) ? state.resolved : [...state.resolved, id]);
export const resolveAllAlerts = () => saveResolved(Array.from(new Set([...state.resolved, ...state.alerts.map(a => a.id)])));

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => { listeners.delete(cb); };
}

export function useAttention(): AttentionState {
  return useSyncExternalStore(subscribe, () => state);
}
