import { Router, Response } from 'express';
import { prisma } from '../lib/prisma';
import { requireOwner, requireEmployee, AuthRequest } from '../middleware/auth';
import { broadcast } from '../lib/sse';

const router = Router();

// GET /api/attendance - get attendance records with session login/logout times
router.get('/', requireOwner, async (req: AuthRequest, res: Response) => {
  const { date, employeeId } = req.query as Record<string, string>;
  try {
    const where: Record<string, unknown> = {};
    if (date) { const d = new Date(date); d.setHours(0,0,0,0); where.date = d; }
    if (employeeId) where.employeeId = employeeId;
    const records = await prisma.attendance.findMany({
      where,
      include: {
        employee: { include: { user: true } },
        session: true, // Includes loginAt, workdayStart, workdayEnd
      },
      orderBy: { date: 'desc' },
      take: 200,
    });
    res.json({ records });
  } catch {
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/attendance/manual - owner manually marks attendance with optional login/logout time
router.post('/manual', requireOwner, async (req: AuthRequest, res: Response) => {
  const { employeeId, date, status, notes, loginTime, logoutTime } = req.body;
  if (!employeeId || !date || !status) {
    res.status(400).json({ error: 'employeeId, date, status required' }); return;
  }
  try {
    const d = new Date(date); d.setHours(0,0,0,0);

    let sessionId: string | undefined = undefined;
    if (loginTime || logoutTime) {
      let loginAt: Date | undefined = undefined;
      let workdayEnd: Date | undefined = undefined;
      if (loginTime) {
        loginAt = new Date(`${date}T${loginTime}:00`);
      }
      if (logoutTime) {
        workdayEnd = new Date(`${date}T${logoutTime}:00`);
      }

      let device = await prisma.device.findFirst({ where: { userId: (await prisma.employee.findUnique({ where: { id: employeeId } }))?.userId } });
      let deviceId = device?.id || 'manual-device';

      const session = await prisma.workSession.upsert({
        where: { id: `manual-session-${employeeId}-${date}` },
        update: { loginAt, workdayStart: loginAt, workdayEnd, status: logoutTime ? 'ended' : 'in_progress' },
        create: {
          id: `manual-session-${employeeId}-${date}`,
          employeeId,
          deviceId,
          date: d,
          loginAt,
          workdayStart: loginAt,
          workdayEnd,
          status: logoutTime ? 'ended' : 'in_progress',
        },
      });
      sessionId = session.id;
    }

    const record = await prisma.attendance.upsert({
      where: { employeeId_date: { employeeId, date: d } },
      update: { status, source: 'manual', markedBy: req.user!.userId, notes, sessionId: sessionId || undefined },
      create: { employeeId, date: d, status, source: 'manual', markedBy: req.user!.userId, notes, sessionId },
    });
    res.json({ record });
  } catch (err) {
    console.error('[attendance/manual]', err);
    res.status(500).json({ error: 'Server error' });
  }
});

const todayDate = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };

// GET /api/attendance/me - the signed-in employee's attendance record for today
router.get('/me', requireEmployee, async (req: AuthRequest, res: Response) => {
  try {
    const record = await prisma.attendance.findUnique({ where: { employeeId_date: { employeeId: req.user!.employeeId!, date: todayDate() } } });
    res.json({ record, marked: !!record && record.status !== 'absent' });
  } catch {
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/attendance/self - employee marks their own attendance for today.
// Admin keeps full control: a record the admin entered manually is never overwritten from here.
router.post('/self', requireEmployee, async (req: AuthRequest, res: Response) => {
  const employeeId = req.user!.employeeId!;
  const date = todayDate();
  try {
    const existing = await prisma.attendance.findUnique({ where: { employeeId_date: { employeeId, date } } });
    if (existing?.source === 'manual') {
      res.status(409).json({ error: 'Your attendance for today was entered by the admin. Please contact the admin to change it.', record: existing }); return;
    }
    if (existing && existing.status !== 'absent') {
      res.json({ record: existing, already: true }); return;
    }
    const record = await prisma.attendance.upsert({
      where: { employeeId_date: { employeeId, date } },
      create: { employeeId, date, status: 'present', source: 'self', markedBy: req.user!.userId },
      update: { status: 'present', source: 'self', markedBy: req.user!.userId },
    });
    await prisma.auditLog.create({ data: { userId: req.user!.userId, action: 'attendance_self_marked', targetType: 'attendance', targetId: record.id } });
    broadcast('attendance_updated', { employeeId, status: 'present', source: 'self' });
    res.status(201).json({ record });
  } catch (err) {
    console.error('[attendance/self]', err);
    res.status(500).json({ error: 'Server error' });
  }
});

export default router;
