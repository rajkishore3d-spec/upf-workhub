import { Router, Response } from 'express';
import { requireAuth, AuthRequest } from '../middleware/auth';
import { eventBus } from '../lib/sse';

const router = Router();

/**
 * GET /api/events/stream
 * SSE endpoint - web clients connect here to receive live pushes.
 * Auth required (Bearer token). Owner sees all events; employee sees their own.
 */
router.get('/stream', requireAuth, (req: AuthRequest, res: Response) => {
  const userId = req.user!.userId;
  const role = req.user!.role;
  const employeeId = req.user!.employeeId;

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no'); // disable nginx buffering if behind proxy
  res.flushHeaders();

  const write = (event: string, data: unknown) => {
    try {
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    } catch {
      // client disconnected mid-write
    }
  };

  // Confirm connection
  write('connected', { userId, role, ts: Date.now() });

  // Keep-alive ping every 25s (prevent proxy timeout)
  const ping = setInterval(() => {
    try { res.write(': ping\n\n'); } catch { /* ignore */ }
  }, 25000);

  const handler = (payload: { event: string; data: unknown; ts: number }) => {
    const { event, data } = payload;

    // Owner sees everything; employee only sees events scoped to them
    if (role === 'owner') {
      write(event, data);
    } else {
      // Only deliver events relevant to this employee
      const d = data as Record<string, unknown>;
      if (
        d?.employeeId === employeeId ||
        d?.userId === userId ||
        event === 'connected'
      ) {
        write(event, data);
      }
    }
  };

  eventBus.on('broadcast', handler);

  req.on('close', () => {
    clearInterval(ping);
    eventBus.off('broadcast', handler);
  });
});

export default router;
