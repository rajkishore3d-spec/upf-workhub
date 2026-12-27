// Work-queue ordering for task lists:
//   1. tasks that still need doing (pending, in progress, paused, revision required)
//   2. tasks waiting for review (submitted)
//   3. finished tasks (approved and anything else), newest first
// Inside the first group: high priority first, then the earliest deadline, then newest.

const PRIORITY_RANK: Record<string, number> = { urgent: 0, high: 0, normal: 1, medium: 1, low: 2 };

function group(status: string): number {
  if (status === 'submitted') return 1;
  if (status === 'approved' || status === 'completed' || status === 'cancelled') return 2;
  return 0;
}

const time = (d: unknown, fallback: number) => (d ? new Date(d as any).getTime() : fallback);

export function sortTasksForWork<T extends { status: string; priority?: string | null; deadline?: any; createdAt?: any; updatedAt?: any }>(tasks: T[]): T[] {
  return [...tasks].sort((a, b) => {
    const ga = group(a.status), gb = group(b.status);
    if (ga !== gb) return ga - gb;
    if (ga === 2) return time(b.updatedAt ?? b.createdAt, 0) - time(a.updatedAt ?? a.createdAt, 0);
    const pa = PRIORITY_RANK[(a.priority || 'normal').toLowerCase()] ?? 1;
    const pb = PRIORITY_RANK[(b.priority || 'normal').toLowerCase()] ?? 1;
    if (pa !== pb) return pa - pb;
    const da = time(a.deadline, Infinity), db = time(b.deadline, Infinity);
    if (da !== db) return da < db ? -1 : 1;
    return time(b.createdAt, 0) - time(a.createdAt, 0);
  });
}
