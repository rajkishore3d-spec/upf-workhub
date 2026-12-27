import { Router, Response } from 'express';
import { prisma } from '../lib/prisma';
import { requireOwner, AuthRequest } from '../middleware/auth';

const router = Router();

// GET /api/owner/dashboard - live summary counts (PRD §12)
router.get('/dashboard', requireOwner, async (_req: AuthRequest, res: Response) => {
  try {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today); tomorrow.setDate(tomorrow.getDate() + 1);
    const tenMinAgo = new Date(Date.now() - 10 * 60 * 1000);

    const [totalEmployees, todaySessions, tasks, offlineDeviceCount, pendingReviewCount] = await Promise.all([
      prisma.employee.count({ where: { isActive: true } }),
      prisma.workSession.findMany({
        where: { date: today, status: 'in_progress' },
        include: {
          employee: true,
          activityEvents: { orderBy: { occurredAt: 'desc' }, take: 1 },
        },
      }),
      prisma.task.findMany({
        where: {
          OR: [
            { deadline: { gte: today, lt: tomorrow } },
            { status: { in: ['pending', 'in_progress', 'submitted', 'under_review'] } },
          ],
        },
      }),
      prisma.device.count({
        where: { isActive: true, OR: [{ lastHeartbeatAt: null }, { lastHeartbeatAt: { lt: tenMinAgo } }] },
      }),
      prisma.task.count({ where: { status: 'submitted' } }),
    ]);

    const overdueTasks = await prisma.task.count({
      where: { deadline: { lt: today }, status: { in: ['pending', 'in_progress', 'paused', 'revision_required'] } },
    });

    // Idle detection: last activity event was idle for sessions in progress
    const idleCount = todaySessions.filter((s: any) => {
      const lastEvent = s.activityEvents[0];
      return lastEvent?.eventType === 'idle';
    }).length;

    const workingCount = todaySessions.length - idleCount;
    const totalActiveSeconds = todaySessions.reduce((sum: number, s: any) => sum + s.activeSeconds, 0);
    const tasksCompletedToday = tasks.filter((t: any) => t.status === 'approved').length;

    res.json({
      totalEmployees,
      presentToday: todaySessions.length,
      working: workingCount,
      idle: idleCount,
      offlineDevices: offlineDeviceCount,
      activeHoursTotal: Math.round(totalActiveSeconds / 3600 * 100) / 100,
      tasksCompletedToday,
      overdueTasks,
      tasksPendingReview: pendingReviewCount,
    });
  } catch (err) {
    console.error('[owner/dashboard]', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// GET /api/owner/needs-attention (PRD §23 alerts)
router.get('/needs-attention', requireOwner, async (_req: AuthRequest, res: Response) => {
  try {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const tenMinAgo = new Date(Date.now() - 10 * 60 * 1000);
    const [overdueTasks, absentEmployees, offlineDevices, pendingReviews] = await Promise.all([
      prisma.task.findMany({
        where: { deadline: { lt: today }, status: { in: ['pending', 'in_progress', 'paused', 'revision_required'] } },
        include: { employee: { include: { user: true } } },
        take: 20,
      }),
      prisma.employee.findMany({
        where: { isActive: true, workSessions: { none: { date: today } } },
        include: { user: true },
        take: 20,
      }),
      prisma.device.findMany({
        where: { isActive: true, OR: [{ lastHeartbeatAt: null }, { lastHeartbeatAt: { lt: tenMinAgo } }] },
        include: { user: true },
        take: 10,
      }),
      prisma.task.findMany({
        where: { status: 'submitted' },
        include: { employee: { include: { user: true } }, submission: true },
        take: 20,
      }),
    ]);
    res.json({ overdueTasks, absentEmployees, offlineDevices, pendingReviews });
  } catch {
    res.status(500).json({ error: 'Server error' });
  }
});

// GET /api/owner/live-board - real live work board (PRD §13)
router.get('/live-board', requireOwner, async (_req, res: Response) => {
  try {
    const now = new Date();
    const todayStart = new Date(now); todayStart.setHours(0, 0, 0, 0);
    const threeMinAgo = new Date(Date.now() - 3 * 60 * 1000);

    const employees = await prisma.employee.findMany({
      where: { isActive: true },
      include: {
        user: {
          include: {
            devices: { orderBy: { updatedAt: 'desc' }, take: 1 },
          },
        },
        workSessions: {
          where: { date: { gte: todayStart } },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
        activityEvents: {
          orderBy: { occurredAt: 'desc' },
          take: 1,
        },
        tasks: {
          where: { status: { in: ['in_progress', 'paused', 'pending'] } },
          orderBy: [{ status: 'asc' }, { priority: 'asc' }],
          take: 5,
        },
      },
    });

    const liveBoard = employees.map((emp: any, idx: number) => {
      const session = emp.workSessions[0];
      const lastEvent = emp.activityEvents[0];
      const device = emp.user?.devices[0];
      
      // Prioritize active (in_progress), then paused, then pending
      const activeTask = emp.tasks.find((t: any) => t.status === 'in_progress');
      const pausedTask = emp.tasks.find((t: any) => t.status === 'paused');
      const pendingTask = emp.tasks.find((t: any) => t.status === 'pending');
      const currentTask = activeTask || pausedTask || pendingTask;

      // Strict online detection: session MUST be in_progress AND received heartbeat/event within last 3 mins
      const hasActiveSession = session && session.status === 'in_progress';
      const heartbeatRecent = device?.lastHeartbeatAt && new Date(device.lastHeartbeatAt) > threeMinAgo;
      const eventRecent = lastEvent?.occurredAt && new Date(lastEvent.occurredAt) > threeMinAgo;

      const isOnline = Boolean(hasActiveSession && (heartbeatRecent || eventRecent));
      const isIdle = lastEvent?.eventType === 'idle';

      const currentApp = isOnline ? (lastEvent?.appName || 'Chrome') : null;

      return {
        employeeId: emp.id,
        name: emp.user.name,
        employeeCode: emp.employeeCode || `UPF_EMP_${idx + 1}`,
        department: emp.department || 'Operations',
        status: !isOnline ? 'offline' : isIdle ? 'idle' : 'active',
        currentTask: currentTask ? currentTask.title : (isOnline ? 'General Work' : null),
        currentTaskId: currentTask ? currentTask.id : null,
        currentTaskStatus: currentTask ? currentTask.status : null,
        currentApp,
        activeSeconds: session ? session.activeSeconds : 0,
        idleSeconds: session ? session.idleSeconds : 0,
        workdayStart: session ? session.workdayStart : null,
        deviceFingerprint: device?.deviceFingerprint || null,
        lastHeartbeat: device?.lastHeartbeatAt || null,
      };
    });

    res.json({ liveBoard });
  } catch (err) {
    console.error('[owner/live-board]', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// GET /api/owner/agent-status - agent health monitoring (PRD §24, §29)
router.get('/agent-status', requireOwner, async (_req, res: Response) => {
  try {
    const tenMinAgo = new Date(Date.now() - 10 * 60 * 1000);
    const devices = await prisma.device.findMany({
      include: { user: { include: { employee: true } } },
      orderBy: { lastHeartbeatAt: 'desc' },
    });
    const statuses = devices.map((d: any) => ({
      deviceId: d.id,
      deviceName: d.deviceName,
      deviceFingerprint: d.deviceFingerprint,
      agentVersion: d.agentVersion,
      userId: d.userId,
      userName: d.user.name,
      employeeId: d.user.employee?.id,
      isOnline: d.lastHeartbeatAt && d.lastHeartbeatAt > tenMinAgo,
      lastHeartbeatAt: d.lastHeartbeatAt,
      registeredAt: d.registeredAt,
    }));
    const onlineCount = statuses.filter((s: any) => s.isOnline).length;
    res.json({ devices: statuses, onlineCount, totalCount: statuses.length });
  } catch {
    res.status(500).json({ error: 'Server error' });
  }
});

// GET /api/owner/device-health - hardware telemetry (PRD §24)
router.get('/device-health', requireOwner, async (_req, res: Response) => {
  try {
    const devices = await prisma.device.findMany({
      include: { user: { include: { employee: true } } },
      where: { isActive: true },
      orderBy: { lastHeartbeatAt: 'desc' },
    });
    const tenMinAgo = new Date(Date.now() - 10 * 60 * 1000);
    const health = devices.map((d: any) => ({
      deviceId: d.id,
      deviceName: d.deviceName,
      deviceFingerprint: d.deviceFingerprint,
      agentVersion: d.agentVersion,
      userName: d.user.name,
      employeeCode: d.user.employee?.employeeCode,
      isOnline: d.lastHeartbeatAt && d.lastHeartbeatAt > tenMinAgo,
      lastHeartbeatAt: d.lastHeartbeatAt,
      registeredAt: d.registeredAt,
    }));
    res.json({ health });
  } catch {
    res.status(500).json({ error: 'Server error' });
  }
});

export default router;
