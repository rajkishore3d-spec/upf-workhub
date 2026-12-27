import { Router, Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import { prisma } from '../lib/prisma';
import { signToken } from '../lib/jwt';
import { requireDeviceToken, AuthRequest } from '../middleware/auth';
import { broadcast } from '../lib/sse';

const router = Router();

// GET /api/agent/download-exe - Direct download for standalone Windows Agent executable
router.get('/download-exe', (_req: Request, res: Response) => {
  const candidates = [
    // Self-contained portable build (works when downloaded on its own)
    path.join(process.cwd(), '..', 'electron-agent', 'dist-electron', 'HRC WorkHub 1.2.1.exe'),
    path.join(process.cwd(), '..', 'agent', 'UPF_Agent.exe'),
    path.join(process.cwd(), 'agent', 'UPF_Agent.exe'),
    path.join(process.cwd(), '..', 'agent', 'HRCWorkHubAgent.exe'),
    path.join(process.cwd(), 'agent', 'HRCWorkHubAgent.exe'),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) {
      res.download(c, 'UPF_Agent.exe');
      return;
    }
  }
  res.status(404).json({ error: 'UPF_Agent.exe binary not found.' });
});

// POST /api/agent/register - agent registers device, gets device token
router.post('/register', async (req: Request, res: Response) => {
  const { deviceName, deviceFingerprint, agentVersion, userId } = req.body;
  if (!deviceName || !userId) {
    res.status(400).json({ error: 'deviceName and userId are required' });
    return;
  }
  try {
    const user = await prisma.user.findUnique({ where: { id: userId }, include: { role: true } });
    if (!user || !user.isActive) { res.status(404).json({ error: 'User not found' }); return; }
    let device = await prisma.device.findFirst({ where: { userId, deviceFingerprint } });
    if (!device) {
      device = await prisma.device.create({
        data: { userId, deviceName, deviceFingerprint, agentVersion, isActive: true },
      });
    } else {
      device = await prisma.device.update({
        where: { id: device.id },
        data: { agentVersion, isActive: true },
      });
    }
    const token = signToken({ userId, role: user.role.name, employeeId: undefined });
    res.json({ deviceId: device.id, deviceToken: token });
  } catch (err) {
    console.error('[agent/register]', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/agent/heartbeat
router.post('/heartbeat', requireDeviceToken, async (req: AuthRequest, res: Response) => {
  const { deviceId } = req.body;
  try {
    await prisma.device.update({
      where: { id: deviceId },
      data: { lastHeartbeatAt: new Date() },
    });
    // Broadcast live board update so owner dashboard refreshes
    broadcast('heartbeat', { deviceId, ts: Date.now() });
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/agent/online - agent app just opened, mark immediately online
router.post('/online', requireDeviceToken, async (req: AuthRequest, res: Response) => {
  const { deviceId, employeeId } = req.body;
  try {
    await prisma.device.update({
      where: { id: deviceId },
      data: { lastHeartbeatAt: new Date() },
    });
    broadcast('agent_online', { deviceId, employeeId, ts: Date.now() });
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/agent/offline - agent app is closing, mark immediately offline
router.post('/offline', requireDeviceToken, async (req: AuthRequest, res: Response) => {
  const { deviceId, employeeId } = req.body;
  try {
    // Set heartbeat to epoch so they immediately show offline (no recent heartbeat)
    await prisma.device.update({
      where: { id: deviceId },
      data: { lastHeartbeatAt: new Date(0) },
    });
    broadcast('agent_offline', { deviceId, employeeId, ts: Date.now() });
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Server error' });
  }
});

// In-memory command queue per employee (lightweight - no DB needed for transient commands)
const pendingCaptures = new Set<string>();

// GET /api/agent/commands?employeeId=xxx - agent polls for pending owner commands
router.get('/commands', requireDeviceToken, async (req: AuthRequest, res: Response) => {
  const { employeeId } = req.query as Record<string, string>;
  if (!employeeId) { res.status(400).json({ error: 'employeeId required' }); return; }
  const remoteCaptureRequested = pendingCaptures.has(employeeId);
  if (remoteCaptureRequested) pendingCaptures.delete(employeeId); // consume once
  res.json({ remoteCaptureRequested });
});

// Called by /screenshots/remote-capture to queue a command for the agent
export function queueRemoteCapture(employeeId: string) {
  pendingCaptures.add(employeeId);
}

// GET /api/agent/config - agent fetches configuration settings
router.get('/config', requireDeviceToken, async (_req: AuthRequest, res: Response) => {
  try {
    const settings = await prisma.setting.findMany();
    const config: Record<string, string> = {};
    settings.forEach((s: any) => { config[s.key] = s.value; });
    res.json({
      idleThresholdMinutes: Number(config['idle_threshold_minutes'] || 5),
      screenshotIntervalMinutes: Number(config['screenshot_interval_minutes'] || 30),
      screenshotEnabled: config['screenshot_enabled'] !== 'false',
      workingHoursStart: config['working_hours_start'] || '09:00',
      workingHoursEnd: config['working_hours_end'] || '18:00',
      screenshotRetentionDays: Number(config['screenshot_retention_days'] || 30),
    });
  } catch {
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/agent/session/start
router.post('/session/start', requireDeviceToken, async (req: AuthRequest, res: Response) => {
  const { employeeId, deviceId } = req.body;
  try {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    let session = await prisma.workSession.findFirst({
      where: { employeeId, date: today },
    });
    if (!session) {
      session = await prisma.workSession.create({
        data: {
          employeeId, deviceId,
          date: today,
          loginAt: new Date(),
          workdayStart: new Date(),
          status: 'in_progress',
        },
      });
    } else {
      // Always resume - set status back to in_progress (handles re-open after close)
      session = await prisma.workSession.update({
        where: { id: session.id },
        data: {
          status: 'in_progress',
          deviceId,
          ...(session.workdayStart ? {} : { workdayStart: new Date(), loginAt: new Date() }),
        },
      });
    }
    await prisma.auditLog.create({
      data: { action: 'workday_start', targetType: 'work_session', targetId: session.id },
    });
    broadcast('session_started', { sessionId: session.id, employeeId, date: today.toISOString() });
    res.json({
      sessionId: session.id,
      activeSeconds: session.activeSeconds || 0,
      idleSeconds: session.idleSeconds || 0,
    });
  } catch (err) {
    console.error('[agent/session/start]', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/agent/session/end
router.post('/session/end', requireDeviceToken, async (req: AuthRequest, res: Response) => {
  const { sessionId, employeeId } = req.body;
  try {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const session = await prisma.workSession.update({
      where: { id: sessionId },
      data: { status: 'ended', workdayEnd: new Date() },
    });
    await prisma.auditLog.create({
      data: { action: 'workday_end', targetType: 'work_session', targetId: sessionId },
    });

    // Derive attendance record
    const activeHours = (session.activeSeconds || 0) / 3600;
    const attendanceStatus = activeHours >= 6 ? 'present' : activeHours >= 3 ? 'incomplete' : 'absent';
    const existingAttendance = await prisma.attendance.findUnique({ where: { employeeId_date: { employeeId, date: today } } });
    // Keep records the employee marked themselves or the admin entered manually
    if (!existingAttendance || (existingAttendance.source !== 'manual' && existingAttendance.source !== 'self')) {
      await prisma.attendance.upsert({
        where: { employeeId_date: { employeeId, date: today } },
        create: { employeeId, date: today, status: attendanceStatus, source: 'agent' },
        update: { status: attendanceStatus, source: 'agent' },
      });
    }

    // Trigger daily performance score calculation
    const { upsertDailyPerformanceScore } = await import('../services/performance');
    await upsertDailyPerformanceScore(employeeId, today).catch(console.error);

    broadcast('session_ended', { sessionId, employeeId });
    res.json({ ok: true });
  } catch (err) {
    console.error('[agent/session/end]', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/agent/events - batch activity events
router.post('/events', requireDeviceToken, async (req: AuthRequest, res: Response) => {
  const { events } = req.body as { events: Array<{
    employeeId: string; deviceId: string; sessionId?: string;
    eventType: string; appName?: string; domainContext?: string; occurredAt: string;
  }> };
  if (!Array.isArray(events) || events.length === 0) {
    res.status(400).json({ error: 'events array required' });
    return;
  }
  try {
    await prisma.activityEvent.createMany({
      data: events.map(e => ({
        employeeId: e.employeeId,
        deviceId: e.deviceId,
        sessionId: e.sessionId,
        eventType: e.eventType,
        appName: e.appName,
        domainContext: e.domainContext,
        occurredAt: new Date(e.occurredAt),
      })),
      skipDuplicates: true,
    });

    // Increment work session activeSeconds & idleSeconds in DB
    const last = events[events.length - 1];
    const activeCount = events.filter(e => e.eventType !== 'idle').length;
    const idleCount = events.filter(e => e.eventType === 'idle').length;

    if (last.sessionId && (activeCount > 0 || idleCount > 0)) {
      await prisma.workSession.update({
        where: { id: last.sessionId },
        data: {
          activeSeconds: { increment: activeCount * 15 },
          idleSeconds: { increment: idleCount * 15 },
        },
      }).catch(console.error);
    }

    // Broadcast last activity event for live board
    broadcast('activity_update', {
      employeeId: last.employeeId,
      eventType: last.eventType,
      appName: last.appName || null,
      ts: last.occurredAt,
    });
    res.json({ ok: true, count: events.length });
  } catch (err) {
    console.error('[agent/events]', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// GET /api/agent/tasks - today's tasks for briefing screen
router.get('/tasks', requireDeviceToken, async (req: AuthRequest, res: Response) => {
  const { employeeId } = req.query as { employeeId: string };
  if (!employeeId) { res.status(400).json({ error: 'employeeId required' }); return; }
  try {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today); tomorrow.setDate(tomorrow.getDate() + 1);
    const tasks = await prisma.task.findMany({
      where: {
        employeeId,
        status: { in: ['pending', 'in_progress', 'paused', 'revision_required'] },
        OR: [
          { deadline: { gte: today, lt: tomorrow } },
          { deadline: null },
          { status: { in: ['in_progress', 'paused'] } },
        ],
      },
      include: { category: true },
      orderBy: [{ priority: 'asc' }, { deadline: 'asc' }],
      take: 20,
    });
    res.json({ tasks });
  } catch {
    res.status(500).json({ error: 'Server error' });
  }
});

export default router;
