import { Router, Response } from 'express';
import { prisma } from '../lib/prisma';
import { requireOwner, requireAuth, AuthRequest } from '../middleware/auth';
import { calculateDailyPerformance } from '../services/performance';

const router = Router();

// GET /api/reports/owner-daily - owner daily operations report (PRD §20)
router.get('/owner-daily', requireOwner, async (req: AuthRequest, res: Response) => {
  const { date } = req.query as { date?: string };
  try {
    const d = date ? new Date(date) : new Date();
    d.setHours(0, 0, 0, 0);
    const next = new Date(d); next.setDate(next.getDate() + 1);
    const [sessions, tasks, employees] = await Promise.all([
      prisma.workSession.findMany({
        where: { date: d },
        include: {
          employee: {
            include: {
              user: true,
              performanceScores: { where: { periodType: 'daily', periodDate: d }, take: 1 },
            },
          },
        },
      }),
      prisma.task.findMany({
        where: {
          OR: [
            { updatedAt: { gte: d, lt: next } },
            { deadline: d },
          ],
        },
        include: { employee: { include: { user: true } } },
      }),
      prisma.employee.findMany({ where: { isActive: true }, include: { user: true } }),
    ]);
    const present = sessions.length;
    const completedWorkdays = sessions.filter((s: any) => s.status === 'ended').length;
    const totalActiveHours = sessions.reduce((sum: number, s: any) => sum + s.activeSeconds / 3600, 0);
    const tasksAssigned = tasks.filter((t: any) => ['pending', 'in_progress'].includes(t.status)).length;
    const tasksCompleted = tasks.filter((t: any) => t.status === 'approved').length;
    const tasksPendingReview = tasks.filter((t: any) => t.status === 'submitted').length;
    const tasksOverdue = await prisma.task.count({ where: { deadline: { lt: d }, status: { in: ['pending', 'in_progress', 'paused', 'revision_required'] } } });
    const scoresDesc = sessions
      .map((s: any) => ({ name: s.employee.user.name, score: s.employee.performanceScores[0]?.overallScore ?? null }))
      .filter((x: any) => x.score !== null)
      .sort((a: any, b: any) => (b.score! - a.score!));
    const topPerformer = scoresDesc[0] || null;
    const needsAttention = scoresDesc.slice(-3) || [];
    res.json({
      date: d.toISOString().slice(0, 10),
      totalEmployees: employees.length,
      present, completedWorkdays,
      totalActiveHours: Math.round(totalActiveHours * 100) / 100,
      tasksAssigned, tasksCompleted, tasksPendingReview, tasksOverdue,
      topPerformer, needsAttention,
    });
  } catch (err) {
    console.error('[reports/owner-daily]', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// GET /api/reports/employee-daily - employee daily performance report (PRD §19)
router.get('/employee-daily', requireAuth, async (req: AuthRequest, res: Response) => {
  const { employeeId, date } = req.query as { employeeId?: string; date?: string };
  const targetId = req.user!.role === 'owner' ? employeeId : req.user!.employeeId;
  if (!targetId) { res.status(400).json({ error: 'employeeId required' }); return; }
  try {
    const d = date ? new Date(date) : new Date();
    d.setHours(0, 0, 0, 0);
    const next = new Date(d); next.setDate(next.getDate() + 1);
    const [session, tasks, score] = await Promise.all([
      prisma.workSession.findFirst({ where: { employeeId: targetId, date: d } }),
      prisma.task.findMany({ where: { employeeId: targetId, updatedAt: { gte: d, lt: next } }, include: { review: true } }),
      prisma.performanceScore.findFirst({ where: { employeeId: targetId, periodType: 'daily', periodDate: d } }),
    ]);
    const workSessionHours = session ? (session.workdayEnd && session.workdayStart
      ? (session.workdayEnd.getTime() - session.workdayStart.getTime()) / 3600000 : null) : null;
    const activeHours = session ? session.activeSeconds / 3600 : 0;
    const idleHours = session ? session.idleSeconds / 3600 : 0;
    const completed = tasks.filter((t: any) => t.status === 'approved').length;
    const pending = tasks.filter((t: any) => !['approved'].includes(t.status)).length;
    const submitted = tasks.filter((t: any) => t.status === 'submitted').length;
    const totalAccepted = tasks.reduce((s: number, t: any) => s + (t.review?.acceptedCount || 0), 0);
    const totalRejected = tasks.reduce((s: number, t: any) => s + (t.review?.rejectedCount || 0), 0);
    res.json({
      date: d.toISOString().slice(0, 10),
      workSessionHours: workSessionHours ? Math.round(workSessionHours * 100) / 100 : null,
      activeHours: Math.round(activeHours * 100) / 100,
      idleHours: Math.round(idleHours * 100) / 100,
      tasksTotal: tasks.length,
      tasksCompleted: completed,
      tasksPending: pending,
      tasksSubmitted: submitted,
      acceptedWork: totalAccepted,
      rejectedWork: totalRejected,
      dailyScore: score?.overallScore ?? null,
      tier: score?.tier ?? null,
      scoreBreakdown: score ? {
        outputScore: score.outputScore,
        qualityScore: score.qualityScore,
        onTimeScore: score.onTimeScore,
        attendanceScore: score.attendanceScore,
        managerRating: score.managerRating,
      } : null,
    });
  } catch {
    res.status(500).json({ error: 'Server error' });
  }
});

// GET /api/reports/performance/:employeeId - performance history (PRD §22)
router.get('/performance/:employeeId', requireAuth, async (req: AuthRequest, res: Response) => {
  const { employeeId } = req.params;
  const periodType = (req.query.periodType as string) || 'daily';
  if (req.user!.role === 'employee' && req.user!.employeeId !== employeeId) {
    res.status(403).json({ error: 'Access denied' }); return;
  }
  try {
    const scores = await prisma.performanceScore.findMany({
      where: { employeeId: employeeId as string, periodType: periodType },
      orderBy: { periodDate: 'desc' },
      take: 30,
    });
    res.json({ scores });
  } catch {
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/reports/performance/:employeeId/calculate - trigger calculation
router.post('/performance/:employeeId/calculate', requireOwner, async (req: AuthRequest, res: Response) => {
  const { employeeId } = req.params;
  const { date } = req.body as { date?: string };
  try {
    const d = date ? new Date(date) : new Date();
    d.setHours(0, 0, 0, 0);
    const result = await calculateDailyPerformance(employeeId as string, d);
    res.json(result);
  } catch (err) {
    console.error('[reports/calculate]', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// GET /api/reports/workload - workload distribution (PRD §21)
router.get('/workload', requireOwner, async (_req: AuthRequest, res: Response) => {
  try {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const employees = await prisma.employee.findMany({
      where: { isActive: true },
      include: {
        user: true,
        tasks: {
          where: { status: { in: ['pending', 'in_progress', 'submitted'] } },
          select: { id: true, status: true, priority: true, targetCount: true, estimatedMinutes: true },
        },
        workSessions: { where: { date: today }, take: 1 },
      },
    });
    const workload = employees.map((e: any) => {
      const activeTasks = e.tasks.length;
      const highPriority = e.tasks.filter((t: any) => t.priority === 'high').length;
      const totalTargetUnits = e.tasks.reduce((s: number, t: any) => s + (t.targetCount || 0), 0);
      const estimatedMinutes = e.tasks.reduce((s: number, t: any) => s + (t.estimatedMinutes || 0), 0);
      const session = e.workSessions[0];
      return {
        employeeId: e.id,
        name: e.user.name,
        employeeCode: e.employeeCode,
        department: e.department,
        activeTasks,
        highPriorityTasks: highPriority,
        totalTargetUnits,
        estimatedMinutes,
        activeSeconds: session?.activeSeconds || 0,
        status: session ? (session.status === 'in_progress' ? 'working' : 'completed') : 'offline',
      };
    });
    res.json({ workload });
  } catch (err) {
    console.error('[reports/workload]', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// GET /api/reports/notifications - notifications for current user (PRD §23)
router.get('/notifications', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const notifications = await prisma.notification.findMany({
      where: { userId: req.user!.userId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    const unreadCount = await prisma.notification.count({ where: { userId: req.user!.userId, isRead: false } });
    res.json({ notifications, unreadCount });
  } catch {
    res.status(500).json({ error: 'Server error' });
  }
});

// PATCH /api/reports/notifications/:id/read
router.patch('/notifications/:id/read', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    await prisma.notification.update({
      where: { id: req.params.id as string },
      data: { isRead: true },
    });
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Server error' });
  }
});

// GET /api/reports/audit-logs - audit trail (PRD §25)
router.get('/audit-logs', requireOwner, async (_req: AuthRequest, res: Response) => {
  try {
    const logs = await prisma.auditLog.findMany({
      include: { user: { select: { name: true } } }, // never return pinHash etc.
      orderBy: { occurredAt: 'desc' },
      take: 100,
    });
    res.json({ logs });
  } catch {
    res.status(500).json({ error: 'Server error' });
  }
});

// GET /api/reports/incentives - incentive recommendations (PRD §17)
router.get('/incentives', requireOwner, async (_req: AuthRequest, res: Response) => {
  try {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const firstOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);

    // Get employees with recent performance scores
    const employees = await prisma.employee.findMany({
      where: { isActive: true },
      include: {
        user: true,
        performanceScores: {
          where: { periodDate: { gte: firstOfMonth } },
          orderBy: { periodDate: 'desc' },
        },
        incentiveRecords: {
          where: { period: firstOfMonth },
          take: 1,
        },
      },
    });

    const recommendations = employees
      .filter((e: any) => e.performanceScores.length > 0)
      .map((e: any) => {
        const scores = e.performanceScores;
        const avgScore = scores.reduce((s: number, p: any) => s + p.overallScore, 0) / scores.length;
        const tier = avgScore >= 90 ? 'Excellent' : avgScore >= 80 ? 'Good' : avgScore >= 70 ? 'Average' : 'Needs Improvement';
        const existingRecord = e.incentiveRecords[0];
        return {
          employeeId: e.id,
          name: e.user.name,
          employeeCode: e.employeeCode,
          averageScore: Math.round(avgScore),
          tier,
          scorePeriods: scores.length,
          existingDecision: existingRecord?.ownerDecision || null,
          recordId: existingRecord?.id || null,
          systemRecommendation: avgScore >= 90
            ? 'Eligible for performance bonus: Excellent tier.'
            : avgScore >= 80
            ? 'Good performance: review for incentive eligibility.'
            : 'Standard review recommended.',
        };
      })
      .sort((a: any, b: any) => b.averageScore - a.averageScore);

    res.json({ recommendations });
  } catch (err) {
    console.error('[reports/incentives]', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/reports/incentives/:employeeId/decide - owner approves incentive
router.post('/incentives/:employeeId/decide', requireOwner, async (req: AuthRequest, res: Response) => {
  const empId = req.params.employeeId as string;
  const { decision, notes, performanceScore, tier } = req.body as { decision: string; notes?: string; performanceScore?: number; tier?: string };
  try {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const firstOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    const existing = await prisma.incentiveRecord.findFirst({ where: { employeeId: empId, period: firstOfMonth } });
    let record;
    if (existing) {
      record = await prisma.incentiveRecord.update({
        where: { id: existing.id },
        data: { ownerDecision: decision, ownerNotes: notes, decisionAt: new Date() },
      });
    } else {
      record = await prisma.incentiveRecord.create({
        data: {
          employeeId: empId,
          period: firstOfMonth,
          performanceScore: performanceScore || 0,
          tier: tier || 'Good',
          ownerDecision: decision,
          ownerNotes: notes,
          decisionAt: new Date(),
        },
      });
    }
    await prisma.auditLog.create({
      data: { userId: req.user!.userId, action: 'incentive_decision', targetType: 'employee', targetId: empId },
    });
    res.json({ record });
  } catch (err) {
    console.error('[reports/incentives/decide]', err);
    res.status(500).json({ error: 'Server error' });
  }
});

export default router;
