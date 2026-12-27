import { EventEmitter } from 'events';

// Global in-process SSE event bus
// Clients subscribe; we emit when state changes
export const eventBus = new EventEmitter();
eventBus.setMaxListeners(200);

export type SSEEventType =
  | 'session_started'
  | 'session_ended'
  | 'heartbeat'
  | 'activity_update'
  | 'task_updated'
  | 'notification_created'
  | 'live_board_update'
  | 'agent_online'
  | 'agent_offline'
  | 'remote_capture'
  | 'attendance_updated';

export function broadcast(event: SSEEventType, data: unknown) {
  eventBus.emit('broadcast', { event, data, ts: Date.now() });
}
