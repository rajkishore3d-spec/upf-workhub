import { Router, Response } from 'express';
import { prisma } from '../lib/prisma';
import { requireOwner, requireAuth, AuthRequest } from '../middleware/auth';

const router = Router();

const ALLOWED_KEYS = new Set([
  'idle_threshold_minutes',
  'screenshot_interval_minutes',
  'screenshot_enabled',
  'screenshot_retention_days',
  'working_hours_start',
  'working_hours_end',
  'performance_weight_output',
  'performance_weight_quality',
  'performance_weight_ontime',
  'performance_weight_attendance',
  'performance_weight_manager',
  'performance_tier_excellent',
  'performance_tier_good',
  'performance_tier_average',
  'performance_tier_needs_improvement',
]);

// GET /api/settings - all settings
router.get('/', requireAuth, async (_req, res: Response) => {
  try {
    const settings = await prisma.setting.findMany();
    const map: Record<string, string> = {};
    settings.forEach((s: any) => { map[s.key] = s.value; });
    res.json({ settings: map });
  } catch {
    res.status(500).json({ error: 'Server error' });
  }
});

// PATCH /api/settings - owner updates settings
router.patch('/', requireOwner, async (req: AuthRequest, res: Response) => {
  const updates = req.body as Record<string, string>;
  const invalid = Object.keys(updates).filter(k => !ALLOWED_KEYS.has(k));
  if (invalid.length) {
    res.status(400).json({ error: `Unknown settings keys: ${invalid.join(', ')}` }); return;
  }
  try {
    await Promise.all(
      Object.entries(updates).map(([key, value]) =>
        prisma.setting.upsert({ where: { key }, update: { value }, create: { key, value } })
      )
    );
    await prisma.auditLog.create({
      data: { userId: req.user!.userId, action: 'settings_changed', details: updates },
    });
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Server error' });
  }
});

export default router;
