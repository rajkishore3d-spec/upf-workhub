import { Router, Response } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { prisma } from '../lib/prisma';
import { requireOwner, requireDeviceToken, requireAuth, AuthRequest } from '../middleware/auth';
import { runScreenshotCleanup } from '../services/cleanup';
import { broadcast } from '../lib/sse';
import { queueRemoteCapture } from './agent';

const router = Router();

// Local storage (dev) - replace with cloud provider in production
const uploadDir = path.join(process.cwd(), 'uploads', 'screenshots');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => cb(null, `${Date.now()}-${Math.random().toString(36).slice(2)}${path.extname(file.originalname)}`),
});
const upload = multer({ storage, limits: { fileSize: 10 * 1024 * 1024 } }); // 10MB limit

// POST /api/screenshots/upload - agent uploads screenshot
router.post('/upload', upload.single('screenshot'), requireDeviceToken, async (req: AuthRequest, res: Response) => {
  const { employeeId, deviceId, sessionId, activeTaskId, isIdle, capturedAt, appName } = req.body || {};
  if (!req.file) {
    res.status(400).json({ error: 'screenshot file is required' }); return;
  }
  try {
    // Resolve valid employee UUID
    let emp = null;
    if (employeeId) {
      emp = await prisma.employee.findFirst({
        where: { OR: [{ id: employeeId }, { employeeCode: employeeId }] }
      });
    }
    if (!emp) {
      emp = await prisma.employee.findFirst();
    }
    if (!emp) {
      res.status(400).json({ error: 'No employee record found in database' }); return;
    }

    // Resolve valid device UUID
    let dev = null;
    if (deviceId) {
      dev = await prisma.device.findFirst({ where: { id: deviceId } });
    }
    if (!dev) {
      dev = await prisma.device.findFirst();
    }
    if (!dev) {
      dev = await prisma.device.create({
        data: {
          userId: emp.userId,
          deviceName: 'Windows Desktop Workstation',
        }
      });
    }

    const retentionDays = await prisma.setting.findUnique({ where: { key: 'screenshot_retention_days' } });
    const days = Number(retentionDays?.value || 30);
    const retainUntil = new Date();
    retainUntil.setDate(retainUntil.getDate() + days);
    const fileUrl = `/uploads/screenshots/${req.file.filename}`;

    const screenshot = await prisma.screenshot.create({
      data: {
        employeeId: emp.id,
        deviceId: dev.id,
        sessionId: sessionId || null,
        capturedAt: capturedAt ? new Date(capturedAt) : new Date(),
        fileUrl, fileSize: req.file.size,
        appName: appName || null,
        activeTaskId: activeTaskId || null,
        isIdle: isIdle === 'true',
        type: 'auto',
        retainUntil,
      },
    });

    await prisma.auditLog.create({
      data: { action: 'screenshot_captured', targetType: 'screenshot', targetId: screenshot.id }
    });

    res.json({ ok: true, screenshotId: screenshot.id, fileUrl });
  } catch (err) {
    console.error('[screenshots/upload error]', err);
    res.status(500).json({ error: 'Failed to process screenshot upload' });
  }
});

// GET /api/screenshots - owner sees employee screenshots; employee sees own
router.get('/', requireAuth, async (req: AuthRequest, res: Response) => {
  const { employeeId, date } = req.query as Record<string, string>;
  const isOwner = req.user!.role === 'owner';
  const targetEmployeeId = isOwner ? employeeId : req.user!.employeeId;
  
  try {
    const where: Record<string, unknown> = {};
    if (targetEmployeeId) {
      where.employeeId = targetEmployeeId;
    }
    if (date) {
      const d = new Date(date); d.setHours(0,0,0,0);
      const next = new Date(d); next.setDate(next.getDate() + 1);
      where.capturedAt = { gte: d, lt: next };
    }
    const screenshots = await prisma.screenshot.findMany({
      where,
      include: {
        employee: {
          select: { id: true, employeeCode: true, location: true, user: { select: { name: true } } }
        }
      },
      orderBy: { capturedAt: 'desc' },
      take: 100,
    });
    res.json({ screenshots });
  } catch {
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/screenshots/cleanup - owner manually triggers retention cleanup
router.post('/cleanup', requireOwner, async (_req: AuthRequest, res: Response) => {
  try {
    const result = await runScreenshotCleanup();
    res.json({ ok: true, deletedCount: result.deletedCount });
  } catch {
    res.status(500).json({ error: 'Failed to run cleanup' });
  }
});

// POST /api/screenshots/remote-capture - owner triggers on-demand screenshot of all open windows
// The agent polls /agent/commands every 5s and picks this up
router.post('/remote-capture', requireOwner, async (req: AuthRequest, res: Response) => {
  const { employeeId } = req.body;
  if (!employeeId) { res.status(400).json({ error: 'employeeId required' }); return; }
  try {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const session = await prisma.workSession.findFirst({
      where: { employeeId, date: { gte: today }, status: 'in_progress' },
    });
    if (!session) {
      res.status(404).json({ error: 'No active session: agent must be running' });
      return;
    }
    // Queue the command (EXE polls /agent/commands every 5s and picks it up)
    queueRemoteCapture(employeeId);
    // Also broadcast SSE so the dashboard knows the command was sent
    broadcast('remote_capture', { employeeId, sessionId: session.id, requestedAt: new Date().toISOString() });
    res.json({ ok: true, message: 'Screenshot command sent to agent' });
  } catch (err) {
    console.error('[remote-capture]', err);
    res.status(500).json({ error: 'Server error' });
  }
});

export default router;
