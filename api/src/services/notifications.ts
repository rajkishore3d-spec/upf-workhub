// Notification helper service
import { prisma } from '../lib/prisma';
import { broadcast } from '../lib/sse';

export type NotificationType =
  | 'task_assigned'
  | 'task_submitted'
  | 'task_approved'
  | 'task_revision_required'
  | 'long_idle'
  | 'overdue_task'
  | 'agent_offline'
  | 'workload_high'
  | 'workload_low'
  | 'employee_absent'
  | 'task_pending_review';

export async function createNotification(
  userId: string,
  type: NotificationType,
  title: string,
  message: string,
  metadata?: Record<string, string | number | boolean | null>
): Promise<void> {
  try {
    await prisma.notification.create({
      data: { userId, type, title, message, metadata: metadata as any },
    });
    broadcast('notification_created', { userId, type, title });
  } catch (err) {
    console.error('[notification/create]', err);
  }
}
