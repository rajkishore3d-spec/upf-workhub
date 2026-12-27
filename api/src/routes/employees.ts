import { Router, Response } from 'express';
import bcrypt from 'bcrypt';
import { prisma } from '../lib/prisma';
import { requireOwner, requireAuth, AuthRequest } from '../middleware/auth';
import { getCityCode, teamOf } from '../lib/teams';

const router = Router();


async function generateEmployeeCode(name: string, location?: string): Promise<string> {
  const city = location ? getCityCode(location) : 'GEN';
  const firstName = name.trim().split(' ')[0].replace(/[^a-zA-Z]/g, '');
  let seq = 1;
  let code = `UPF_${city}_${firstName}_${String(seq).padStart(2, '0')}`;
  
  while (await prisma.employee.findUnique({ where: { employeeCode: code } })) {
    seq++;
    code = `UPF_${city}_${firstName}_${String(seq).padStart(2, '0')}`;
  }
  return code;
}

// GET /api/employees - owner gets all employees
router.get('/', requireOwner, async (_req, res: Response) => {
  try {
    const employees = await prisma.employee.findMany({
      include: {
        user: { include: { role: true } },
        workSessions: { where: { date: (() => { const d = new Date(); d.setHours(0,0,0,0); return d; })() }, take: 1 },
      },
      orderBy: { user: { name: 'asc' } },
    });
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const absent = await prisma.attendance.findMany({ where: { date: today, status: 'absent' }, select: { employeeId: true } });
    const absentIds = new Set(absent.map(a => a.employeeId));
    res.json({ employees: employees.map(e => ({ ...e, team: teamOf(e.location), absentToday: absentIds.has(e.id) })) });
  } catch {
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/employees - owner creates employee
router.post('/', requireOwner, async (req: AuthRequest, res: Response) => {
  const { name, pin, employeeCode, location, department } = req.body;
  if (!name || !pin || pin.length < 4) {
    res.status(400).json({ error: 'name and pin (min 4) required' }); return;
  }
  try {
    const pinHash = await bcrypt.hash(pin, 12);
    const role = await prisma.role.findUnique({ where: { name: 'employee' } });
    if (!role) { res.status(500).json({ error: 'Employee role not found: run seed first' }); return; }
    
    // Auto-generate employee code with UPF_ prefix if not explicitly provided
    const finalCode = employeeCode?.trim()
      ? employeeCode.trim()
      : await generateEmployeeCode(name, location);

    const user = await prisma.user.create({
      data: {
        name, pinHash, roleId: role.id,
        employee: {
          create: { employeeCode: finalCode, location, department },
        },
      },
      include: { employee: true },
    });
    await prisma.auditLog.create({ data: { action: 'employee_created', targetType: 'employee', targetId: user.employee!.id } });
    res.status(201).json({ userId: user.id, employeeId: user.employee!.id, employeeCode: finalCode, name: user.name });
  } catch (err: any) {
    console.error('[employees/create]', err);
    if (err.code === 'P2002') {
      res.status(400).json({ error: 'Employee Code already exists. Please choose a different code or leave blank to auto-generate.' });
      return;
    }
    res.status(500).json({ error: 'Server error' });
  }
});

// Goals routes must stay above '/:id' so '/goals' is not captured as an employee id
// GET /api/employees/goals - employee gets own goals
router.get('/goals', requireAuth, async (req: AuthRequest, res: Response) => {
  const employeeId = req.user!.employeeId;
  if (!employeeId) { res.status(400).json({ error: 'employeeId required' }); return; }
  try {
    const goals = await prisma.goal.findMany({
      where: { employeeId },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ goals });
  } catch {
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/employees/goals - employee creates a goal
router.post('/goals', requireAuth, async (req: AuthRequest, res: Response) => {
  // Employees can only create goals for themselves; the owner may pass an employeeId
  const employeeId = req.user!.role === 'owner' ? (req.body.employeeId || req.user!.employeeId) : req.user!.employeeId;
  const { title, description, targetDate } = req.body;
  if (!title || !employeeId) { res.status(400).json({ error: 'title and employeeId required' }); return; }
  try {
    const goal = await prisma.goal.create({
      data: {
        employeeId,
        title,
        description,
        targetDate: targetDate ? new Date(targetDate) : undefined,
        status: 'active',
      },
    });
    res.status(201).json({ goal });
  } catch (err) {
    console.error('[goals/create]', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// PATCH /api/employees/goals/:id - update goal status
router.patch('/goals/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  const { id } = req.params;
  const { status } = req.body;
  try {
    const existing = await prisma.goal.findUnique({ where: { id: id as string } });
    if (!existing) { res.status(404).json({ error: 'Goal not found' }); return; }
    if (req.user!.role !== 'owner' && existing.employeeId !== req.user!.employeeId) { res.status(403).json({ error: 'Access denied' }); return; }
    const goal = await prisma.goal.update({ where: { id: id as string }, data: { status } });
    res.json({ goal });
  } catch {
    res.status(500).json({ error: 'Server error' });
  }
});

// GET /api/employees/:id - owner gets any employee; an employee can read only their own record
router.get('/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id as string;
    if (req.user!.role !== 'owner' && id !== req.user!.employeeId) { res.status(403).json({ error: 'Access denied' }); return; }
    const employee = await prisma.employee.findUnique({
      where: { id },
      include: {
        user: true,
        workSessions: { orderBy: { date: 'desc' }, take: 30 },
        tasks: { include: { category: true }, orderBy: { createdAt: 'desc' }, take: 20 },
        screenshots: { orderBy: { capturedAt: 'desc' }, take: 20 },
        performanceScores: { orderBy: { periodDate: 'desc' }, take: 12 },
      },
    });
    if (!employee) { res.status(404).json({ error: 'Not found' }); return; }
    res.json({ employee });
  } catch {
    res.status(500).json({ error: 'Server error' });
  }
});

// PATCH /api/employees/:id - owner edits employee
router.patch('/:id', requireOwner, async (req, res: Response) => {
  const id = req.params.id as string;
  const { name, location, department, isActive, managerRating } = req.body;
  try {
    const employee = await prisma.employee.findUnique({ where: { id } });
    if (!employee) { res.status(404).json({ error: 'Not found' }); return; }
    if (name !== undefined) await prisma.user.update({ where: { id: employee.userId }, data: { name } });
    const updated = await prisma.employee.update({
      where: { id },
      data: { location, department, isActive, managerRating },
    });
    res.json({ employee: updated });
  } catch {
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/employees/:id/reset-pin - owner resets employee PIN
router.post('/:id/reset-pin', requireOwner, async (req: AuthRequest, res: Response) => {
  const id = req.params.id as string;
  const { newPin } = req.body;
  if (!newPin || newPin.length < 4) { res.status(400).json({ error: 'newPin min 4 chars' }); return; }
  try {
    const employee = await prisma.employee.findUnique({ where: { id } });
    if (!employee) { res.status(404).json({ error: 'Not found' }); return; }
    const pinHash = await bcrypt.hash(newPin, 12);
    await prisma.user.update({ where: { id: employee.userId }, data: { pinHash } });
    await prisma.auditLog.create({ data: { userId: req.user!.userId, action: 'pin_reset', targetType: 'employee', targetId: id } });
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Server error' });
  }
});

export default router;
