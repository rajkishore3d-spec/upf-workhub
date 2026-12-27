import { useEffect, useRef, useCallback } from 'react';

const API_BASE = (import.meta as any).env?.VITE_API_URL || 'http://localhost:3001/api';

export type SSEEventType =
  | 'connected'
  | 'heartbeat'
  | 'session_started'
  | 'session_ended'
  | 'activity_update'
  | 'task_updated'
  | 'notification_created'
  | 'live_board_update'
  | 'agent_online'
  | 'agent_offline';

type Handler = (data: Record<string, unknown>) => void;

/**
 * useSSE - subscribes to the server-sent events stream.
 * Auto-reconnects on disconnect. Cleans up on unmount.
 * 
 * @param handlers  Map of SSEEventType to callback
 * @param enabled   Whether the connection is active (default true)
 */
export function useSSE(
  handlers: Partial<Record<SSEEventType | string, Handler>>,
  enabled = true
) {
  const esRef = useRef<EventSource | null>(null);
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  const connect = useCallback(() => {
    const token = localStorage.getItem('hrc_token');
    if (!token || !enabled) return;

    // Native EventSource doesn't support custom headers.
    // Pass token as query param (server reads from Authorization header OR from ?token=)
    const url = `${API_BASE}/events/stream?token=${encodeURIComponent(token)}`;
    const es = new EventSource(url);
    esRef.current = es;

    // Handle all registered event types
    // Dynamically register listeners for all passed handlers + known types
    const knownEvents: (SSEEventType | string)[] = [
      'connected', 'heartbeat', 'session_started', 'session_ended',
      'activity_update', 'task_updated', 'notification_created', 'live_board_update',
      'agent_online', 'agent_offline',
    ];
    const allEvents = Array.from(new Set([...knownEvents, ...Object.keys(handlersRef.current)]));

    allEvents.forEach(eventName => {
      es.addEventListener(eventName, (e: MessageEvent) => {
        try {
          const data = JSON.parse(e.data);
          handlersRef.current[eventName]?.(data);
        } catch { /* ignore parse error */ }
      });
    });

    es.onerror = () => {
      es.close();
      esRef.current = null;
      // Reconnect after 3s
      if (enabled) {
        setTimeout(() => connect(), 3000);
      }
    };
  }, [enabled]);

  useEffect(() => {
    if (enabled) connect();
    return () => {
      esRef.current?.close();
      esRef.current = null;
    };
  }, [enabled, connect]);
}
