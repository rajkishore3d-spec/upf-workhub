// Demo history seed - 30 working days of realistic data for ALL employees:
// attendance, work sessions, tasks (+time entries, submissions, reviews, work units),
// daily performance scores, incentive records, goals, notifications, audit logs, clients/projects.
//
// Safe to re-run: everything it creates is tagged ("[demo-history]" / metadata.demo) and is
// removed + regenerated on each run. Real/live rows (e.g. today's session) are never touched.
//
//   cd api && npx tsx prisma/demo_history_seed.ts

import { randomUUID } from 'crypto';
import { prisma } from '../src/lib/prisma';

// Invisible marker (U+2063) so demo rows can be found again without showing any tag in the UI.
// LEGACY is the visible tag used by the first version of this script; cleaned up too.
const TAG = String.fromCharCode(0x2063);
const LEGACY = '[demo-history]';
const tagged = (field: string, mode: 'startsWith' | 'endsWith') => ({ OR: [{ [field]: { [mode]: TAG } }, { [field]: { [mode]: LEGACY } }] });
const DAYS_BACK = 30;

// ── deterministic PRNG so reruns produce the same story ─────────────────────
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const at = (day: Date, h: number, m = 0) => new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m, 0, 0);
const addMin = (d: Date, m: number) => new Date(d.getTime() + m * 60000);
const tierOf = (s: number) => (s >= 90 ? 'Excellent' : s >= 80 ? 'Good' : s >= 70 ? 'Average' : s >= 60 ? 'Needs Improvement' : 'Critical');

interface Profile { present: number; partial: number; active: number; output: number; quality: number; onTime: number; rating: number; dept: string; }
const PROFILES: Record<string, Profile> = {
  'Rahul Sharma':   { present: 0.96, partial: 0.03, active: 0.84, output: 0.96, quality: 0.97, onTime: 0.92, rating: 92, dept: 'Operations' },
  'Priya Patel':    { present: 0.97, partial: 0.02, active: 0.86, output: 0.98, quality: 0.98, onTime: 0.95, rating: 94, dept: 'Content' },
  'Arjun Verma':    { present: 0.93, partial: 0.05, active: 0.78, output: 0.88, quality: 0.92, onTime: 0.85, rating: 84, dept: 'Operations' },
  'Sneha Reddy':    { present: 0.92, partial: 0.05, active: 0.76, output: 0.86, quality: 0.90, onTime: 0.84, rating: 82, dept: 'Support' },
  'Vikram Singh':   { present: 0.88, partial: 0.08, active: 0.68, output: 0.78, quality: 0.85, onTime: 0.74, rating: 74, dept: 'Operations' },
  'Ananya Gupta':   { present: 0.98, partial: 0.01, active: 0.88, output: 0.99, quality: 0.98, onTime: 0.97, rating: 96, dept: 'Content' },
  'Karan Malhotra': { present: 0.80, partial: 0.12, active: 0.58, output: 0.66, quality: 0.74, onTime: 0.62, rating: 64, dept: 'Support' },
  'Riya Sen':       { present: 0.88, partial: 0.07, active: 0.70, output: 0.76, quality: 0.86, onTime: 0.75, rating: 76, dept: 'Content' },
  'Aditya Nair':    { present: 0.85, partial: 0.10, active: 0.66, output: 0.74, quality: 0.82, onTime: 0.70, rating: 72, dept: 'Operations' },
  'Meera Joshi':    { present: 0.74, partial: 0.14, active: 0.52, output: 0.55, quality: 0.68, onTime: 0.55, rating: 58, dept: 'Support' },
};
const DEFAULT_PROFILE: Profile = { present: 0.9, partial: 0.06, active: 0.72, output: 0.8, quality: 0.88, onTime: 0.8, rating: 78, dept: 'Operations' };

const TASK_POOL: Record<string, string[]> = {
  'ID Creation': ['KYC ID Card Creation Batch', 'Employee ID Badge Generation', 'Customer ID Verification Entry'],
  'Social Media': ['Instagram Campaign Post Scheduling', 'Daily Social Media Engagement Report', 'Facebook Page Content Upload'],
  'Ecommerce': ['Amazon ASIN Listing Audit', 'Product Catalogue Data Entry', 'Flipkart Inventory Sync Check'],
  'Documents': ['Invoice Data Digitisation', 'Contract Document Indexing', 'Scanned Form Data Extraction'],
};
const GOAL_POOL = [
  ['Maintain 95%+ quality score', 'Keep accepted-to-submitted ratio above 95% for the month.'],
  ['Zero missed deadlines', 'Complete all assigned tasks before their deadline.'],
  ['Hit weekly output target', 'Reach 100% of weekly unit targets for 4 consecutive weeks.'],
  ['Improve active-time ratio', 'Raise active work time to at least 80% of the logged workday.'],
  ['Cross-train on a new category', 'Complete 3 tasks in a category outside the usual work.'],
];

async function cleanup() {
  const taggedAtt = await prisma.attendance.findMany({ where: tagged('notes', 'startsWith'), select: { id: true, employeeId: true, date: true, sessionId: true } });
  const taggedTasks = await prisma.task.findMany({ where: tagged('description', 'endsWith'), select: { id: true } });
  const tids = taggedTasks.map(t => t.id);
  if (tids.length) {
    await prisma.taskReview.deleteMany({ where: { taskId: { in: tids } } }); // review -> submission FK
    await prisma.taskSubmission.deleteMany({ where: { taskId: { in: tids } } });
    await prisma.taskTimeEntry.deleteMany({ where: { taskId: { in: tids } } });
    await prisma.workUnit.deleteMany({ where: { taskId: { in: tids } } });
    await prisma.task.deleteMany({ where: { id: { in: tids } } });
  }
  for (const a of taggedAtt) await prisma.performanceScore.deleteMany({ where: { employeeId: a.employeeId, periodType: 'daily', periodDate: a.date } });
  await prisma.attendance.deleteMany({ where: { id: { in: taggedAtt.map(a => a.id) } } });
  const sids = taggedAtt.map(a => a.sessionId).filter(Boolean) as string[];
  if (sids.length) await prisma.workSession.deleteMany({ where: { id: { in: sids } } });
  await prisma.incentiveRecord.deleteMany({ where: tagged('ownerNotes', 'startsWith') });
  await prisma.incentiveRecord.deleteMany({ where: tagged('systemRecommendation', 'startsWith') });
  await prisma.goal.deleteMany({ where: tagged('description', 'endsWith') });
  await prisma.notification.deleteMany({ where: { metadata: { path: ['demo'], equals: true } } });
  await prisma.auditLog.deleteMany({ where: { details: { path: ['demo'], equals: true } } });
  await prisma.project.deleteMany({ where: tagged('notes', 'startsWith') });
  await prisma.client.deleteMany({ where: tagged('notes', 'startsWith') });
}

async function main() {
  console.log('Cleaning previous demo-history rows…');
  await cleanup();

  const employees = await prisma.employee.findMany({ where: { isActive: true }, include: { user: true }, orderBy: { employeeCode: 'asc' } });
  if (!employees.length) throw new Error('No employees found: run the base seed first.');
  const ownerRole = await prisma.role.findUnique({ where: { name: 'owner' } });
  const owner = ownerRole ? await prisma.user.findFirst({ where: { roleId: ownerRole.id } }) : null;
  const cats = await prisma.taskCategory.findMany();

  // ── clients & projects ───────────────────────────────────────────────────
  const clientDefs = [
    { name: 'Daluci Interiors', projects: ['Catalogue Digitisation', 'Product Listing Refresh'] },
    { name: 'Nova Retail Pvt Ltd', projects: ['Marketplace Onboarding'] },
    { name: 'BrightPath Media', projects: ['Social Campaign Q4'] },
  ];
  const projectIds: string[] = [];
  for (const c of clientDefs) {
    const client = await prisma.client.create({ data: { name: c.name, notes: `${TAG} demo client` } });
    for (const p of c.projects) {
      const pr = await prisma.project.create({ data: { name: p, clientId: client.id, notes: `${TAG} demo project` } });
      projectIds.push(pr.id);
    }
  }

  // ── day list (last N calendar days, weekdays only, excluding today) ───────
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const days: { date: Date; age: number }[] = [];
  for (let age = DAYS_BACK; age >= 1; age--) {
    const d = new Date(today); d.setDate(d.getDate() - age);
    if (d.getDay() === 0 || d.getDay() === 6) continue;
    days.push({ date: d, age });
  }

  const att: any[] = [], sess: any[] = [], tasks: any[] = [], subs: any[] = [], revs: any[] = [], tes: any[] = [], wus: any[] = [], perf: any[] = [], notifs: any[] = [], audits: any[] = [];
  const monthScores = new Map<string, Map<string, number[]>>(); // employeeId -> monthKey -> scores

  for (let ei = 0; ei < employees.length; ei++) {
    const emp = employees[ei];
    const p = PROFILES[emp.user.name] || DEFAULT_PROFILE;
    const rand = rng(1000 + ei * 7919);

    // fill missing employee fields
    await prisma.employee.update({ where: { id: emp.id }, data: { department: emp.department || p.dept, managerRating: emp.managerRating ?? p.rating } });
    const managerRating = emp.managerRating ?? p.rating;

    // device for sessions
    let device = await prisma.device.findFirst({ where: { userId: emp.userId } });
    if (!device) device = await prisma.device.create({ data: { userId: emp.userId, deviceName: `${emp.employeeCode || emp.user.name}-PC`, deviceFingerprint: `DEMO-${emp.employeeCode}`, agentVersion: '1.2.1', isActive: true, lastHeartbeatAt: new Date() } });

    const existingAtt = new Set((await prisma.attendance.findMany({ where: { employeeId: emp.id }, select: { date: true } })).map(a => a.date.getTime()));
    const existingPerf = new Set((await prisma.performanceScore.findMany({ where: { employeeId: emp.id, periodType: 'daily' }, select: { periodDate: true } })).map(a => a.periodDate.getTime()));

    for (const { date, age } of days) {
      if (existingAtt.has(date.getTime())) continue; // real data for this day - keep

      const r = rand();
      const status = r < p.present ? 'present' : r < p.present + p.partial ? 'partial' : 'absent';
      const attId = randomUUID();

      if (status === 'absent') {
        att.push({ id: attId, employeeId: emp.id, sessionId: null, date, status: 'absent', source: 'manual', markedBy: owner?.id ?? null, notes: `${TAG} ${rand() < 0.5 ? 'Approved leave' : 'Unplanned absence'}`, createdAt: at(date, 18), updatedAt: at(date, 18) });
        audits.push({ id: randomUUID(), userId: owner?.id ?? null, action: 'attendance_marked', targetType: 'employee', targetId: emp.id, details: { demo: true, status: 'absent' }, ipAddress: '127.0.0.1', occurredAt: at(date, 18) });
        continue;
      }

      // work session
      const sessId = randomUUID();
      const startMin = Math.round(rand() * 50) - 10;                       // 08:50 - 09:40
      const loginAt = at(date, 9, 0); loginAt.setMinutes(startMin);
      const workMin = status === 'partial' ? 180 + Math.round(rand() * 100) : 440 + Math.round(rand() * 100);
      const endAt = addMin(loginAt, workMin);
      const activeRatio = clamp(p.active + (rand() - 0.5) * 0.16, 0.3, 0.97);
      const activeSec = Math.round(workMin * 60 * activeRatio);
      sess.push({ id: sessId, employeeId: emp.id, deviceId: device.id, date, loginAt, workdayStart: addMin(loginAt, 1), workdayEnd: endAt, activeSeconds: activeSec, idleSeconds: workMin * 60 - activeSec, status: 'ended', createdAt: loginAt, updatedAt: endAt });
      att.push({ id: attId, employeeId: emp.id, sessionId: sessId, date, status, source: 'agent', markedBy: null, notes: status === 'partial' ? `${TAG} Left early` : TAG, createdAt: loginAt, updatedAt: endAt });

      // tasks for the day
      const nTasks = status === 'partial' ? 1 : 2 + (rand() < 0.4 ? 1 : 0);
      let sumTarget = 0, sumAccepted = 0, sumRejected = 0, sumReviewedAcc = 0, dlTasks = 0, onTimeTasks = 0;
      for (let t = 0; t < nTasks; t++) {
        const cat = cats.length ? cats[Math.floor(rand() * cats.length)] : null;
        const pool = (cat && TASK_POOL[cat.name]) || ['General Operations Task', 'Data Entry Batch', 'Quality Verification Run'];
        const title = pool[Math.floor(rand() * pool.length)];
        const target = (1 + Math.floor(rand() * 8)) * 25;
        const taskId = randomUUID();
        const createdAt = at(date, 9, 5);
        const deadline = at(date, 18, 0);

        // lifecycle outcome
        const rs = rand();
        let tStatus: string;
        if (status === 'partial' && rs < 0.35) tStatus = 'carried_forward';
        else if (age >= 4) { const pa = clamp(p.quality + 0.02, 0.8, 0.99); tStatus = rs < pa ? 'approved' : rs < pa + (1 - pa) * 0.6 ? 'revision_required' : 'carried_forward'; }
        else { const pa = clamp(p.quality - 0.3, 0.4, 0.69); tStatus = rs < pa ? 'approved' : rs < pa + 0.18 ? 'submitted' : rs < pa + 0.26 ? 'in_progress' : rs < pa + 0.30 ? 'paused' : 'revision_required'; }

        const doneFrac = clamp(p.output + (rand() - 0.5) * 0.2, 0.2, 1.0);
        const completed = tStatus === 'carried_forward' ? 0 : Math.min(target, Math.round(target * doneFrac));
        const qualF = clamp(p.quality + (rand() - 0.5) * 0.12, 0.4, 1.0);
        const accepted = tStatus === 'approved' ? Math.round(completed * qualF) : tStatus === 'revision_required' ? Math.round(completed * Math.min(qualF, 0.7)) : 0;
        const rejected = (tStatus === 'approved' || tStatus === 'revision_required') ? completed - accepted : 0;

        const late = rand() > p.onTime;
        const startT = addMin(at(date, 9, 40), Math.round(rand() * 40));
        const pauseT = addMin(startT, 60 + Math.round(rand() * 40));
        const resumeT = addMin(pauseT, 20 + Math.round(rand() * 20));
        const submitT = late ? at(date, 18, 20 + Math.round(rand() * 60)) : addMin(resumeT, 90 + Math.round(rand() * 120));
        const taskUpdated = ['approved', 'revision_required', 'submitted'].includes(tStatus) ? addMin(submitT, 25) : addMin(startT, 40);
        const reviewedAt = addMin(submitT, 45 + Math.round(rand() * 120));

        tasks.push({
          id: taskId, title, description: `Demo task: ${title}. ${TAG}`, employeeId: emp.id,
          projectId: rand() < 0.6 ? projectIds[Math.floor(rand() * projectIds.length)] : null,
          categoryId: cat?.id ?? null, priority: rand() < 0.2 ? 'high' : rand() < 0.2 ? 'low' : 'normal',
          deadline, estimatedMinutes: 120 + Math.round(rand() * 180), targetUnit: 'items', targetCount: target,
          status: tStatus, createdAt, updatedAt: taskUpdated,
        });
        wus.push({ id: randomUUID(), taskId, date, targetCount: target, completedCount: completed, acceptedCount: accepted, rejectedCount: rejected, createdAt, updatedAt: taskUpdated });

        if (tStatus !== 'carried_forward' && tStatus !== 'pending') {
          tes.push({ id: randomUUID(), taskId, action: 'start', occurredAt: startT, createdAt: startT });
          if (tStatus !== 'in_progress' || rand() < 0.5) {
            tes.push({ id: randomUUID(), taskId, action: 'pause', occurredAt: pauseT, createdAt: pauseT });
            tes.push({ id: randomUUID(), taskId, action: 'resume', occurredAt: resumeT, createdAt: resumeT });
          }
          if (tStatus === 'paused') { tes.pop(); } // last event is the pause
        }
        if (['approved', 'revision_required', 'submitted'].includes(tStatus)) {
          const subId = randomUUID();
          const minutes = Math.round(((pauseT.getTime() - startT.getTime()) + (submitT.getTime() - resumeT.getTime())) / 60000);
          tes.push({ id: randomUUID(), taskId, action: 'submit', occurredAt: submitT, createdAt: submitT });
          subs.push({ id: subId, taskId, submittedAt: submitT, completedCount: completed, notes: ['All items processed as per checklist.', 'Completed; a few edge cases flagged in sheet.', 'Done: proof link attached.'][Math.floor(rand() * 3)], linkUrl: `https://drive.example.com/proof/${taskId.slice(0, 8)}`, proofFileUrl: null, proofScreenshotUrl: null, totalTaskMinutes: minutes });
          if (tStatus !== 'submitted') {
            revs.push({ id: randomUUID(), taskId, submissionId: subId, reviewedAt, decision: tStatus === 'approved' ? 'approved' : 'revision_required', acceptedCount: accepted, rejectedCount: rejected, notes: tStatus === 'approved' ? 'Good work.' : 'Too many rejected items: please re-check and resubmit.' });
            audits.push({ id: randomUUID(), userId: owner?.id ?? null, action: tStatus === 'approved' ? 'task_approved' : 'task_revision_required', targetType: 'task', targetId: taskId, details: { demo: true, employee: emp.user.name }, ipAddress: '127.0.0.1', occurredAt: reviewedAt });
            if (age <= 12) notifs.push({ id: randomUUID(), userId: emp.userId, type: tStatus === 'approved' ? 'task_approved' : 'task_revision_required', title: tStatus === 'approved' ? 'Task Approved' : 'Revision Required', message: tStatus === 'approved' ? `Your submission for "${title}" has been approved. Accepted: ${accepted} units.` : `Your submission for "${title}" requires revision. Manager notes: Too many rejected items: please re-check and resubmit.`, isRead: age > 3, metadata: { demo: true, taskId }, createdAt: reviewedAt });
          } else if (owner && age <= 12) {
            notifs.push({ id: randomUUID(), userId: owner.id, type: 'task_submitted', title: 'Task Submitted for Review', message: `"${title}" has been submitted and awaits your review.`, isRead: false, metadata: { demo: true, taskId }, createdAt: submitT });
          }
          audits.push({ id: randomUUID(), userId: emp.userId, action: 'task_submitted', targetType: 'task', targetId: taskId, details: { demo: true }, ipAddress: '192.168.1.' + (40 + ei), occurredAt: submitT });
        }
        if (age <= 12) notifs.push({ id: randomUUID(), userId: emp.userId, type: 'task_assigned', title: 'New Task Assigned', message: `You have been assigned: "${title}" with target of ${target} items.`, isRead: true, metadata: { demo: true, taskId }, createdAt });

        sumTarget += target;
        sumAccepted += tStatus === 'approved' ? accepted : (tStatus === 'submitted' || tStatus === 'revision_required') ? completed : 0;
        sumReviewedAcc += accepted; sumRejected += rejected;
        dlTasks++; if (tStatus === 'approved' && !late) onTimeTasks++;
      }

      // daily performance (same formula as services/performance.ts)
      if (!existingPerf.has(date.getTime())) {
        const outputScore = sumTarget ? Math.min(100, (sumAccepted / sumTarget) * 100) : 0;
        const qualityScore = sumReviewedAcc + sumRejected > 0 ? (sumReviewedAcc / (sumReviewedAcc + sumRejected)) * 100 : managerRating;
        const onTimeScore = dlTasks ? (onTimeTasks / dlTasks) * 100 : 0;
        const attendanceScore = status === 'partial' ? 50 : Math.min(100, 60 + activeRatio * 40);
        const overall = Math.min(100, Math.round(outputScore * 0.35 + qualityScore * 0.25 + onTimeScore * 0.15 + attendanceScore * 0.10 + managerRating * 0.15));
        perf.push({ id: randomUUID(), employeeId: emp.id, periodType: 'daily', periodDate: date, outputScore: Math.round(outputScore), qualityScore: Math.round(qualityScore), onTimeScore: Math.round(onTimeScore), attendanceScore: Math.round(attendanceScore), managerRating, overallScore: overall, tier: tierOf(overall), createdAt: endAt });
        const mk = `${date.getFullYear()}-${date.getMonth()}`;
        if (!monthScores.has(emp.id)) monthScores.set(emp.id, new Map());
        const mm = monthScores.get(emp.id)!;
        mm.set(mk, [...(mm.get(mk) || []), overall]);
      }
    }
  }

  // ── bulk insert ───────────────────────────────────────────────────────────
  const ins = async (label: string, fn: () => Promise<{ count: number }>) => console.log(`  ${label}: ${(await fn()).count}`);
  console.log('Inserting…');
  await ins('work sessions', () => prisma.workSession.createMany({ data: sess }));
  await ins('attendance', () => prisma.attendance.createMany({ data: att }));
  await ins('tasks', () => prisma.task.createMany({ data: tasks }));
  await ins('task time entries', () => prisma.taskTimeEntry.createMany({ data: tes }));
  await ins('task submissions', () => prisma.taskSubmission.createMany({ data: subs }));
  await ins('task reviews', () => prisma.taskReview.createMany({ data: revs }));
  await ins('work units', () => prisma.workUnit.createMany({ data: wus }));
  await ins('performance scores', () => prisma.performanceScore.createMany({ data: perf }));
  await ins('notifications', () => prisma.notification.createMany({ data: notifs }));

  // ── incentive records: previous 2 months decided, current month open ─────
  const incentives: any[] = [];
  const nowM = new Date(today.getFullYear(), today.getMonth(), 1);
  for (const emp of employees) {
    const mm = monthScores.get(emp.id);
    for (let back = 2; back >= 0; back--) {
      const period = new Date(nowM.getFullYear(), nowM.getMonth() - back, 1);
      const scores = mm?.get(`${period.getFullYear()}-${period.getMonth()}`);
      if (!scores || !scores.length) continue;
      {
        const already = await prisma.incentiveRecord.count({ where: { employeeId: emp.id, period } });
        if (already) continue;
      }
      const avg = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
      const tier = tierOf(avg);
      const rec = avg >= 90 ? 'Eligible for performance bonus: Excellent tier.' : avg >= 80 ? 'Good performance: review for incentive eligibility.' : 'Standard review recommended.';
      // past months: all decided; current month: top performers approved, weakest deferred, the rest left open for the demo
      const decision = avg >= 82 ? 'approved' : 'review_later';
      const decided = back > 0 || avg >= 90 || avg < 60;
      incentives.push({
        id: randomUUID(), employeeId: emp.id, period, performanceScore: avg, tier,
        systemRecommendation: rec, ownerDecision: decided ? decision : null,
        ownerNotes: decided ? `${TAG} ${decision === 'approved' ? 'Monthly performance incentive approved.' : 'Revisit next month after improvement.'}` : `${TAG}`,
        decisionAt: decided ? (back > 0 ? new Date(period.getFullYear(), period.getMonth() + 1, 3, 11, 0) : new Date()) : null,
        createdAt: new Date(period.getFullYear(), period.getMonth() + 1, 1, 9, 0),
      });
      if (decided && decision === 'approved') {
        await prisma.notification.create({ data: { userId: emp.userId, type: 'incentive_decision', title: 'Incentive Approved', message: `Your monthly performance incentive (${tier}, score ${avg}) has been approved.`, isRead: back > 1, metadata: { demo: true }, createdAt: new Date(period.getFullYear(), period.getMonth() + 1, 3, 11, 5) } });
      }
    }
  }
  await ins('incentive records', () => prisma.incentiveRecord.createMany({ data: incentives }));

  // ── goals ─────────────────────────────────────────────────────────────────
  const goals: any[] = [];
  for (let ei = 0; ei < employees.length; ei++) {
    const rand = rng(5000 + ei);
    const picks = [...GOAL_POOL].sort(() => rand() - 0.5).slice(0, 3);
    picks.forEach(([title, desc], i) => {
      const td = new Date(today); td.setDate(td.getDate() + (i === 0 ? -5 : 14 + i * 10));
      goals.push({ id: randomUUID(), employeeId: employees[ei].id, title, description: `${desc} ${TAG}`, targetDate: td, status: i === 0 ? (rand() < 0.6 ? 'completed' : 'active') : 'active', createdAt: new Date(today.getTime() - 25 * 86400000), updatedAt: new Date() });
    });
  }
  await ins('goals', () => prisma.goal.createMany({ data: goals }));
  await ins('audit logs', () => prisma.auditLog.createMany({ data: audits }));

  // ── summary ───────────────────────────────────────────────────────────────
  console.log('\nDone. Per-employee 30-day average score:');
  for (const emp of employees) {
    const all = [...(monthScores.get(emp.id)?.values() || [])].flat();
    const avg = all.length ? Math.round(all.reduce((a, b) => a + b, 0) / all.length) : 0;
    console.log(`  ${emp.user.name.padEnd(16)} ${String(avg).padStart(3)}  ${tierOf(avg)}  (${all.length} scored days)`);
  }
}

main().then(() => process.exit(0)).catch(e => { console.error(e); process.exit(1); });
