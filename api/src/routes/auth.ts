import { Router, Request, Response } from 'express';
import bcrypt from 'bcrypt';
import { prisma } from '../lib/prisma';
import { signToken } from '../lib/jwt';
import { requireAuth, AuthRequest } from '../middleware/auth';

const router = Router();

// POST /api/auth/login - PIN-based login for both owner and employee
router.post('/login', async (req: Request, res: Response) => {
  const { pin } = req.body as { pin: string };
  if (!pin || typeof pin !== 'string' || pin.length < 4) {
    res.status(400).json({ error: 'PIN is required (min 4 digits)' });
    return;
  }
  try {
    // Find all active users and check pin hash
    const users = await prisma.user.findMany({
      where: { isActive: true },
      include: { role: true, employee: true },
      omit: { pinHash: false }, // needed to verify the PIN
    });
    const matched = users.find((u: any) => bcrypt.compareSync(pin, u.pinHash));
    if (!matched) {
      res.status(401).json({ error: 'Invalid PIN' });
      return;
    }
    const payload = {
      userId: matched.id,
      role: matched.role.name,
      employeeId: matched.employee?.id,
    };
    const token = signToken(payload);
    // Audit log
    await prisma.auditLog.create({
      data: {
        userId: matched.id,
        action: 'login',
        details: { role: matched.role.name },
        ipAddress: req.ip,
      },
    });
    res.json({
      token,
      user: {
        id: matched.id,
        name: matched.name,
        role: matched.role.name,
        employeeId: matched.employee?.id,
      },
    });
  } catch (err) {
    console.error('[auth/login]', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// GET /api/auth/me - get current user info
router.get('/me', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.userId },
      include: { role: true, employee: true },
    });
    if (!user) { res.status(404).json({ error: 'User not found' }); return; }
    res.json({
      id: user.id,
      name: user.name,
      role: user.role.name,
      employeeId: user.employee?.id,
    });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

export default router;
