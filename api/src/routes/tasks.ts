import { Router, Response } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { randomUUID } from 'crypto';
import { teamOf } from '../lib/teams';
import { sortTasksForWork } from '../lib/taskOrder';
import { prisma } from '../lib/prisma';
import { requireAuth, requireOwner, requireEmployee, AuthRequest } from '../middleware/auth';
import { upsertDailyPerformanceScore } from '../services/performance';
import { createNotification } from '../services/notifications';
import { broadcast } from '../lib/sse';

const router = Router();

// Allowed state transitions for the start / pause / resume controls
const START_FROM = ['pending', 'paused', 'revision_required'];
const SUBMIT_FROM = ['pending', 'in_progress', 'paused', 'revision_required'];
function conflict(res: Response, task: { status: string }, action: string) {
  res.status(409).json({ error: `Cannot ${action} a task that is "${task.status}"`, status: task.status });
}

// GET /api/tasks - list tasks (owner sees all, employee sees own)
router.get('/', requireAuth, async (req: AuthRequest, res: Response) => {
  const { employeeId, status } = req.query as Record<string, string>;
  const isOwner = req.user!.role === 'owner';
  try {
    const where: Record<string, unknown> = {};
    if (!isOwner) where.employeeId = req.user!.employeeId;
    else if (employeeId) where.employeeId = employeeId;
    if (status) where.status = status;
    const tasks = await prisma.task.findMany({
      where,
      include: {
        category: true,
        project: true,
        employee: { include: { user: true } },
        submission: true,
        review: true,
      },
    });
    res.json({ tasks: sortTasksForWork(tasks) });
  } catch {
    res.status(500).json({ error: 'Server error' });
  }
});

// GET /api/tasks/categories - must come before /:id
router.get('/categories', requireAuth, async (_req, res: Response) => {
  const cats = await prisma.taskCategory.findMany({ orderBy: { name: 'asc' } });
  res.json({ categories: cats });
});

// POST /api/tasks/categories - owner creates category
router.post('/categories', requireOwner, async (req: AuthRequest, res: Response) => {
  const { name } = req.body;
  if (!name) { res.status(400).json({ error: 'name required' }); return; }
  try {
    const cat = await prisma.taskCategory.create({ data: { name } });
    res.status(201).json({ category: cat });
  } catch {
    res.status(500).json({ error: 'Category may already exist' });
  }
});

// POST /api/tasks - owner creates task
router.post('/', requireOwner, async (req: AuthRequest, res: Response) => {
  const { title, description, employeeId, team, projectId, categoryId, subCategory, priority, deadline, estimatedMinutes, targetUnit, targetCount } = req.body;
  if (!title || (!employeeId && !team)) { res.status(400).json({ error: 'title and employeeId (or team) required' }); return; }
  if (deadline && isNaN(new Date(deadline).getTime())) { res.status(400).json({ error: 'deadline is not a valid date' }); return; }
  if (targetCount != null && targetCount !== '' && !Number.isInteger(Number(targetCount))) { res.status(400).json({ error: 'targetCount must be a whole number' }); return; }
  try {
    // Work out who gets the task: one employee, or every active employee on a team (BLR, AMD, ...)
    let assignees: any[];
    let skipped: { id: string; name: string }[] = [];
    const teamCode = team ? String(team).trim().toUpperCase() : '';
    if (teamCode) {
      const all = await prisma.employee.findMany({ where: { isActive: true, user: { isActive: true } }, include: { user: true } });
      const members = all.filter(e => teamOf(e.location) === teamCode);
      if (members.length === 0) { res.status(404).json({ error: `No active employees in team ${teamCode}` }); return; }
      // Anyone marked absent today is skipped: no task is created for them, so it will not show up when they return
      const today = new Date(); today.setHours(0, 0, 0, 0);
      const absentRows = await prisma.attendance.findMany({ where: { date: today, status: 'absent', employeeId: { in: members.map(m => m.id) } }, select: { employeeId: true } });
      const absentIds = new Set(absentRows.map(r => r.employeeId));
      assignees = members.filter(m => !absentIds.has(m.id));
      skipped = members.filter(m => absentIds.has(m.id)).map(m => ({ id: m.id, name: m.user.name }));
      if (assignees.length === 0) { res.status(409).json({ error: `Everyone in team ${teamCode} is marked absent today, so no task was created` }); return; }
    } else {
      const assignee = await prisma.employee.findUnique({ where: { id: employeeId }, include: { user: true } });
      if (!assignee) { res.status(404).json({ error: 'Employee not found' }); return; }
      assignees = [assignee];
    }

    const tasks = await prisma.$transaction(assignees.map(a => prisma.task.create({
      data: {
        title, description, employeeId: a.id, projectId, categoryId, subCategory,
        priority: priority || 'normal',
        deadline: deadline ? new Date(deadline) : undefined,
        estimatedMinutes,
        targetUnit,
        targetCount,
        status: 'pending',
      },
      include: { category: true, employee: { include: { user: true } } },
    })));

    for (const task of tasks) {
      const emp = assignees.find(a => a.id === task.employeeId);
      if (emp) {
        await createNotification(
          emp.userId,
          'task_assigned',
          'New Task Assigned',
          `You have been assigned: "${title}" with ${targetCount ? `target of ${targetCount} ${targetUnit || 'units'}` : 'no unit target'}.`,
          { taskId: task.id }
        );
      }
      await prisma.auditLog.create({ data: { userId: req.user!.userId, action: 'task_created', targetType: 'task', targetId: task.id } });
      broadcast('task_updated', { taskId: task.id, employeeId: task.employeeId, status: 'pending', action: 'created', title });
    }
    res.status(201).json({ task: tasks[0], tasks, count: tasks.length, team: teamCode || undefined, skipped });
  } catch (err) {
    console.error('[tasks/create]', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// GET /api/tasks/:id
router.get('/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  const id = req.params.id as string;
  try {
    const task = await prisma.task.findUnique({
      where: { id },
      include: { category: true, project: true, timeEntries: true, submission: true, review: true, workUnits: true },
    });
    if (!task) { res.status(404).json({ error: 'Task not found' }); return; }
    if (req.user!.role === 'employee' && task.employeeId !== req.user!.employeeId) {
      res.status(403).json({ error: 'Access denied' }); return;
    }
    res.json({ task });
  } catch {
    res.status(500).json({ error: 'Server error' });
  }
});

// PATCH /api/tasks/:id - owner updates/reassigns task
router.patch('/:id', requireOwner, async (req: AuthRequest, res: Response) => {
  const id = req.params.id as string;
  const { title, description, employeeId, categoryId, subCategory, priority, deadline, targetUnit, targetCount, status } = req.body;
  if (deadline && isNaN(new Date(deadline).getTime())) { res.status(400).json({ error: 'deadline is not a valid date' }); return; }
  try {
    const existing = await prisma.task.findUnique({ where: { id }, include: { employee: true } });
    if (existing && employeeId && employeeId !== existing.employeeId && !(await prisma.employee.findUnique({ where: { id: employeeId } }))) { res.status(404).json({ error: 'Employee not found' }); return; }
    if (!existing) { res.status(404).json({ error: 'Task not found' }); return; }

    const updateData: any = {};
    if (title !== undefined) updateData.title = title;
    if (description !== undefined) updateData.description = description;
    if (employeeId !== undefined) updateData.employeeId = employeeId;
    if (categoryId !== undefined) updateData.categoryId = categoryId;
    if (subCategory !== undefined) updateData.subCategory = subCategory;
    if (priority !== undefined) updateData.priority = priority;
    if (deadline !== undefined) updateData.deadline = deadline ? new Date(deadline) : null;
    if (targetUnit !== undefined) updateData.targetUnit = targetUnit;
    if (targetCount !== undefined) updateData.targetCount = targetCount ? Number(targetCount) : null;
    if (status !== undefined) updateData.status = status;

    const updated = await prisma.task.update({
      where: { id },
      data: updateData,
      include: { category: true, employee: { include: { user: true } } },
    });

    if (employeeId && employeeId !== existing.employeeId) {
      const newEmployee = await prisma.employee.findUnique({ where: { id: employeeId } });
      if (newEmployee) {
        await createNotification(
          newEmployee.userId,
          'task_assigned',
          'Task Reassigned to You',
          `You have been assigned: "${updated.title}".`,
          { taskId: updated.id }
        );
      }
    }

    await prisma.auditLog.create({
      data: { userId: req.user!.userId, action: 'task_updated', targetType: 'task', targetId: id },
    });

    broadcast('task_updated', { taskId: id, employeeId: updated.employeeId, action: 'updated', title: updated.title });
    broadcast('live_board_update', { ts: Date.now() });

    res.json({ task: updated });
  } catch (err) {
    console.error('[tasks/update]', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// DELETE /api/tasks/:id - owner deletes task
router.delete('/:id', requireOwner, async (req: AuthRequest, res: Response) => {
  const id = req.params.id as string;
  try {
    const task = await prisma.task.findUnique({ where: { id } });
    if (!task) { res.status(404).json({ error: 'Task not found' }); return; }

    // Delete child dependencies in transaction
    await prisma.$transaction([
      prisma.taskTimeEntry.deleteMany({ where: { taskId: id } }),
      prisma.taskReview.deleteMany({ where: { taskId: id } }), // review -> submission FK, so delete review first
      prisma.taskSubmission.deleteMany({ where: { taskId: id } }),
      prisma.workUnit.deleteMany({ where: { taskId: id } }),
      prisma.task.delete({ where: { id } }),
    ]);

    await prisma.auditLog.create({
      data: { userId: req.user!.userId, action: 'task_deleted', targetType: 'task', targetId: id },
    });

    broadcast('task_updated', { taskId: id, employeeId: task.employeeId, action: 'deleted' });
    broadcast('live_board_update', { ts: Date.now() });

    res.json({ ok: true, message: 'Task deleted successfully' });
  } catch (err) {
    console.error('[tasks/delete]', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// PATCH /api/tasks/:id/start - employee or owner starts task
router.patch('/:id/start', requireAuth, async (req: AuthRequest, res: Response) => {
  const id = req.params.id as string;
  try {
    const task = await prisma.task.findUnique({ where: { id } });
    if (!task) { res.status(404).json({ error: 'Task not found' }); return; }
    if (req.user!.role !== 'owner' && task.employeeId !== req.user!.employeeId) {
      res.status(403).json({ error: 'Access denied' }); return;
    }
    if (!START_FROM.includes(task.status)) { conflict(res, task, 'start'); return; }
    const updated = await prisma.task.update({ where: { id }, data: { status: 'in_progress' } });
    await prisma.taskTimeEntry.create({ data: { taskId: id, action: 'start', occurredAt: new Date() } });
    await prisma.auditLog.create({ data: { userId: req.user!.userId, action: 'task_started', targetType: 'task', targetId: id } });
    broadcast('task_updated', { taskId: id, employeeId: task.employeeId, status: 'in_progress', action: 'started', title: task.title });
    broadcast('live_board_update', { ts: Date.now() });
    res.json({ task: updated });
  } catch {
    res.status(500).json({ error: 'Server error' });
  }
});

// PATCH /api/tasks/:id/pause - employee or owner pauses task
router.patch('/:id/pause', requireAuth, async (req: AuthRequest, res: Response) => {
  const id = req.params.id as string;
  try {
    const task = await prisma.task.findUnique({ where: { id } });
    if (!task) { res.status(404).json({ error: 'Task not found' }); return; }
    if (req.user!.role !== 'owner' && task.employeeId !== req.user!.employeeId) {
      res.status(403).json({ error: 'Access denied' }); return;
    }
    if (task.status !== 'in_progress') { conflict(res, task, 'pause'); return; }
    const updated = await prisma.task.update({ where: { id }, data: { status: 'paused' } });
    await prisma.taskTimeEntry.create({ data: { taskId: id, action: 'pause', occurredAt: new Date() } });
    await prisma.auditLog.create({ data: { userId: req.user!.userId, action: 'task_paused', targetType: 'task', targetId: id } });
    broadcast('task_updated', { taskId: id, employeeId: task.employeeId, status: 'paused', action: 'paused', title: task.title });
    broadcast('live_board_update', { ts: Date.now() });
    res.json({ task: updated });
  } catch {
    res.status(500).json({ error: 'Server error' });
  }
});

// PATCH /api/tasks/:id/resume - employee or owner resumes task
router.patch('/:id/resume', requireAuth, async (req: AuthRequest, res: Response) => {
  const id = req.params.id as string;
  try {
    const task = await prisma.task.findUnique({ where: { id } });
    if (!task) { res.status(404).json({ error: 'Task not found' }); return; }
    if (req.user!.role !== 'owner' && task.employeeId !== req.user!.employeeId) {
      res.status(403).json({ error: 'Access denied' }); return;
    }
    if (task.status !== 'paused') { conflict(res, task, 'resume'); return; }
    const updated = await prisma.task.update({ where: { id }, data: { status: 'in_progress' } });
    await prisma.taskTimeEntry.create({ data: { taskId: id, action: 'resume', occurredAt: new Date() } });
    await prisma.auditLog.create({ data: { userId: req.user!.userId, action: 'task_resumed', targetType: 'task', targetId: id } });
    broadcast('task_updated', { taskId: id, employeeId: task.employeeId, status: 'in_progress', action: 'resumed', title: task.title });
    broadcast('live_board_update', { ts: Date.now() });
    res.json({ task: updated });
  } catch {
    res.status(500).json({ error: 'Server error' });
  }
});

// ─── PROOF IMAGE UPLOAD ──────────────────────────────────────────────────────
const proofDir = path.join(process.cwd(), 'uploads', 'proofs');
if (!fs.existsSync(proofDir)) fs.mkdirSync(proofDir, { recursive: true });
const PROOF_TYPES: Record<string, string> = { 'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp', 'image/gif': '.gif' };
const PROOF_MAX_BYTES = 8 * 1024 * 1024;
const proofUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, proofDir),
    filename: (_req, file, cb) => cb(null, randomUUID() + PROOF_TYPES[file.mimetype]),
  }),
  limits: { fileSize: PROOF_MAX_BYTES, files: 1 },
  fileFilter: (_req, file, cb) => (PROOF_TYPES[file.mimetype] ? cb(null, true) : cb(new Error('Only PNG, JPG, WEBP or GIF images are allowed'))),
});
const PROOF_URL_RE = /^[/]uploads[/]proofs[/][0-9a-f-]{36}[.](png|jpg|webp|gif)$/;

// POST /api/tasks/:id/proof-image - employee uploads one proof image (multipart field "image")
router.post('/:id/proof-image', requireEmployee,
  async (req: AuthRequest, res: Response, next) => {
    // Check ownership before anything is written to disk
    try {
      const task = await prisma.task.findUnique({ where: { id: req.params.id as string } });
      if (!task || task.employeeId !== req.user!.employeeId) { res.status(403).json({ error: 'Access denied' }); return; }
      if (!SUBMIT_FROM.includes(task.status)) { conflict(res, task, 'submit'); return; }
      next();
    } catch { res.status(500).json({ error: 'Server error' }); }
  },
  (req: AuthRequest, res: Response, next) => {
    proofUpload.single('image')(req, res, (err: any) => {
      if (err) { res.status(400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'Image is larger than 8 MB' : err.message || 'Upload failed' }); return; }
      next();
    });
  },
  (req: AuthRequest, res: Response) => {
    const file = (req as any).file as { filename: string } | undefined;
    if (!file) { res.status(400).json({ error: 'No image received' }); return; }
    res.status(201).json({ url: '/uploads/proofs/' + file.filename });
  }
);

// POST /api/tasks/:id/submit - employee submits task with proof
router.post('/:id/submit', requireEmployee, async (req: AuthRequest, res: Response) => {
  const id = req.params.id as string;
  const { completedCount, notes, linkUrl, proofScreenshotUrl } = req.body;
  try {
    const task = await prisma.task.findUnique({ where: { id } });
    if (!task || task.employeeId !== req.user!.employeeId) { res.status(403).json({ error: 'Access denied' }); return; }
    if (!SUBMIT_FROM.includes(task.status)) { conflict(res, task, 'submit'); return; }
    if (completedCount != null && completedCount !== '' && (!Number.isInteger(Number(completedCount)) || Number(completedCount) < 0)) {
      res.status(400).json({ error: 'completedCount must be a non-negative whole number' }); return;
    }
    if (proofScreenshotUrl && !PROOF_URL_RE.test(String(proofScreenshotUrl))) {
      res.status(400).json({ error: 'proofScreenshotUrl must be an uploaded proof image' }); return;
    }
    if (linkUrl && !/^https?:[/][/]/i.test(String(linkUrl))) { res.status(400).json({ error: 'linkUrl must start with http:// or https://' }); return; }

    // Calculate total task time from time entries
    const entries = await prisma.taskTimeEntry.findMany({ where: { taskId: id }, orderBy: { occurredAt: 'asc' } });
    let totalMs = 0; let startTime: Date | null = null;
    for (const e of entries) {
      if (e.action === 'start' || e.action === 'resume') startTime = e.occurredAt;
      if ((e.action === 'pause' || e.action === 'submit') && startTime) {
        totalMs += e.occurredAt.getTime() - startTime.getTime();
        startTime = null;
      }
    }
    // If still active (no pause before submit), close from now
    if (startTime) totalMs += Date.now() - startTime.getTime();
    const totalTaskMinutes = Math.round(totalMs / 60000);
    const count = completedCount == null || completedCount === '' ? undefined : Number(completedCount);

    await prisma.taskTimeEntry.create({ data: { taskId: id, action: 'submit', occurredAt: new Date() } });

    // Upsert submission (handles resubmission after revision_required)
    const submission = await prisma.taskSubmission.upsert({
      where: { taskId: id },
      create: { taskId: id, completedCount: count, notes, linkUrl, proofScreenshotUrl, totalTaskMinutes },
      update: { completedCount: count, notes, linkUrl, proofScreenshotUrl, totalTaskMinutes, submittedAt: new Date() },
    });

    await prisma.task.update({ where: { id }, data: { status: 'submitted' } });
    await prisma.auditLog.create({ data: { userId: req.user!.userId, action: 'task_submitted', targetType: 'task', targetId: id } });

    // Notify owner(s)
    const owners = await prisma.user.findMany({ include: { role: true } });
    for (const u of owners.filter(u => u.role.name === 'owner')) {
      await createNotification(u.id, 'task_submitted', 'Task Submitted for Review', `"${task.title}" has been submitted and awaits your review.`, { taskId: id });
    }
    broadcast('task_updated', { taskId: id, employeeId: task.employeeId, status: 'submitted', action: 'submitted' });
    res.json({ submission });
  } catch (err) {
    console.error('[tasks/submit]', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/tasks/:id/review - owner approves or requests revision
router.post('/:id/review', requireOwner, async (req: AuthRequest, res: Response) => {
  const id = req.params.id as string;
  const { decision, acceptedCount, rejectedCount, notes } = req.body;
  if (!['approved', 'revision_required'].includes(decision)) {
    res.status(400).json({ error: 'decision must be approved or revision_required' }); return;
  }
  try {
    const task = await prisma.task.findUnique({ where: { id }, include: { employee: { include: { user: true } } } });
    if (!task) { res.status(404).json({ error: 'Task not found' }); return; }
    const submission = await prisma.taskSubmission.findUnique({ where: { taskId: id } });
    if (!submission) { res.status(404).json({ error: 'No submission found' }); return; }

    // Upsert review (handles re-reviews)
    const review = await prisma.taskReview.upsert({
      where: { taskId: id },
      create: { taskId: id, submissionId: submission.id, decision, acceptedCount, rejectedCount, notes },
      update: { decision, acceptedCount, rejectedCount, notes, reviewedAt: new Date() },
    });

    await prisma.task.update({
      where: { id },
      data: { status: decision === 'approved' ? 'approved' : 'revision_required' },
    });
    await prisma.auditLog.create({
      data: {
        userId: req.user!.userId,
        action: decision === 'approved' ? 'task_approved' : 'task_revision_required',
        targetType: 'task',
        targetId: id,
      },
    });

    // Notify employee
    if (task.employee) {
      const notifType = decision === 'approved' ? 'task_approved' : 'task_revision_required';
      const notifTitle = decision === 'approved' ? 'Task Approved' : 'Revision Required';
      const notifMsg = decision === 'approved'
        ? `Your submission for "${task.title}" has been approved. Accepted: ${acceptedCount ?? 'N/A'} units.`
        : `Your submission for "${task.title}" requires revision. Manager notes: ${notes || 'No notes provided.'}`;
      await createNotification(task.employee.userId, notifType, notifTitle, notifMsg, { taskId: id });
    }

    // Recalculate performance score if approved
    if (decision === 'approved' && task.employee) {
      const today = new Date(); today.setHours(0, 0, 0, 0);
      await upsertDailyPerformanceScore(task.employeeId, today).catch(console.error);
    }
    broadcast('task_updated', { taskId: id, employeeId: task.employeeId, status: decision, action: 'reviewed' });
    res.json({ review });
  } catch (err) {
    console.error('[tasks/review]', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/tasks/:id/carry-forward - owner or system carries forward unfinished task
router.post('/:id/carry-forward', requireOwner, async (req: AuthRequest, res: Response) => {
  const id = req.params.id as string;
  try {
    const task = await prisma.task.findUnique({ where: { id } });
    if (!task) { res.status(404).json({ error: 'Task not found' }); return; }
    if (['approved', 'submitted'].includes(task.status)) {
      res.status(400).json({ error: 'Cannot carry forward a submitted or approved task' }); return;
    }
    // Create a new task for the next workday, referencing the original
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(0, 0, 0, 0);
    const carried = await prisma.task.create({
      data: {
        title: `[Carried Forward] ${task.title}`,
        description: task.description,
        employeeId: task.employeeId,
        categoryId: task.categoryId,
        priority: task.priority,
        deadline: tomorrow,
        targetUnit: task.targetUnit,
        targetCount: task.targetCount,
        estimatedMinutes: task.estimatedMinutes,
        status: 'pending',
      },
    });
    // Mark original as carried forward
    await prisma.task.update({ where: { id }, data: { status: 'carried_forward' } });
    await prisma.auditLog.create({
      data: { userId: req.user!.userId, action: 'task_carried_forward', targetType: 'task', targetId: id },
    });
    res.json({ carried });
  } catch (err) {
    console.error('[tasks/carry-forward]', err);
    res.status(500).json({ error: 'Server error' });
  }
});

export default router;
