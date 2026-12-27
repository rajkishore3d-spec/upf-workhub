// Performance Calculation Service - PRD §15, §16
// Formula: Output 35% + Quality 25% + On-time 15% + Attendance 10% + Manager Rating 15%

import { prisma } from '../lib/prisma';

interface PerformanceWeights {
  output: number;
  quality: number;
  onTime: number;
  attendance: number;
  managerRating: number;
}

const DEFAULT_WEIGHTS: PerformanceWeights = {
  output: 35,
  quality: 25,
  onTime: 15,
  attendance: 10,
  managerRating: 15,
};

function getTier(score: number): string {
  if (score >= 90) return 'Excellent';
  if (score >= 80) return 'Good';
  if (score >= 70) return 'Average';
  if (score >= 60) return 'Needs Improvement';
  return 'Critical';
}

export async function calculateDailyPerformance(
  employeeId: string,
  date: Date
): Promise<{ overallScore: number; tier: string; breakdown: Record<string, number> }> {
  const nextDay = new Date(date);
  nextDay.setDate(nextDay.getDate() + 1);

  const [employee, session, tasks, attendance] = await Promise.all([
    prisma.employee.findUnique({ where: { id: employeeId } }),
    prisma.workSession.findFirst({ where: { employeeId, date } }),
    prisma.task.findMany({
      where: { employeeId, updatedAt: { gte: date, lt: nextDay } },
      include: { review: true, submission: true },
    }),
    prisma.attendance.findFirst({ where: { employeeId, date } }),
  ]);

  // --- Output Score (35%): Accepted units / Target units
  let outputScore = 0;
  const tasksWithTargets = tasks.filter(t => t.targetCount && t.targetCount > 0);
  if (tasksWithTargets.length > 0) {
    const totalTarget = tasksWithTargets.reduce((s, t) => s + (t.targetCount || 0), 0);
    const totalAccepted = tasksWithTargets.reduce((s, t) => s + (t.review?.acceptedCount || t.submission?.completedCount || 0), 0);
    outputScore = Math.min(100, (totalAccepted / totalTarget) * 100);
  } else {
    // Fallback: completion rate
    const completed = tasks.filter(t => t.status === 'approved').length;
    outputScore = tasks.length > 0 ? (completed / tasks.length) * 100 : 0;
  }

  // --- Quality Score (25%): Accepted / (Accepted + Rejected)
  let qualityScore = 0;
  const reviewedTasks = tasks.filter(t => t.review);
  if (reviewedTasks.length > 0) {
    const totalAccepted = reviewedTasks.reduce((s, t) => s + (t.review?.acceptedCount || 0), 0);
    const totalRejected = reviewedTasks.reduce((s, t) => s + (t.review?.rejectedCount || 0), 0);
    const total = totalAccepted + totalRejected;
    qualityScore = total > 0 ? (totalAccepted / total) * 100 : (employee?.managerRating || 75);
  } else {
    qualityScore = employee?.managerRating || 75;
  }

  // --- On-time Score (15%): tasks completed before deadline
  let onTimeScore = 0;
  const tasksWithDeadlines = tasks.filter(t => t.deadline);
  if (tasksWithDeadlines.length > 0) {
    const onTime = tasksWithDeadlines.filter(t =>
      t.status === 'approved' &&
      t.updatedAt <= t.deadline!
    ).length;
    onTimeScore = (onTime / tasksWithDeadlines.length) * 100;
  } else {
    onTimeScore = tasks.filter(t => t.status === 'approved').length > 0 ? 85 : 0;
  }

  // --- Attendance Score (10%)
  let attendanceScore = 0;
  if (attendance?.status === 'present') {
    attendanceScore = 100;
    // Adjust for active ratio - PRD says PC ON != working
    if (session) {
      const totalSession = session.activeSeconds + session.idleSeconds;
      if (totalSession > 0) {
        const activeRatio = session.activeSeconds / totalSession;
        attendanceScore = Math.min(100, 60 + activeRatio * 40); // 60 base + up to 40 for active ratio
      }
    }
  } else if (attendance?.status === 'partial') {
    attendanceScore = 50;
  }

  // --- Manager Rating (15%)
  const managerRating = employee?.managerRating ?? 75;

  // --- Weighted Score
  const w = DEFAULT_WEIGHTS;
  const overallScore = Math.round(
    (outputScore * w.output +
      qualityScore * w.quality +
      onTimeScore * w.onTime +
      attendanceScore * w.attendance +
      managerRating * w.managerRating) / 100
  );

  const tier = getTier(overallScore);

  return {
    overallScore: Math.min(100, overallScore),
    tier,
    breakdown: {
      outputScore: Math.round(outputScore),
      qualityScore: Math.round(qualityScore),
      onTimeScore: Math.round(onTimeScore),
      attendanceScore: Math.round(attendanceScore),
      managerRating: Math.round(managerRating),
    },
  };
}

export async function upsertDailyPerformanceScore(employeeId: string, date: Date): Promise<void> {
  const result = await calculateDailyPerformance(employeeId, date);
  await prisma.performanceScore.upsert({
    where: { employeeId_periodType_periodDate: { employeeId, periodType: 'daily', periodDate: date } },
    create: {
      employeeId,
      periodType: 'daily',
      periodDate: date,
      outputScore: result.breakdown.outputScore,
      qualityScore: result.breakdown.qualityScore,
      onTimeScore: result.breakdown.onTimeScore,
      attendanceScore: result.breakdown.attendanceScore,
      managerRating: result.breakdown.managerRating,
      overallScore: result.overallScore,
      tier: result.tier,
    },
    update: {
      outputScore: result.breakdown.outputScore,
      qualityScore: result.breakdown.qualityScore,
      onTimeScore: result.breakdown.onTimeScore,
      attendanceScore: result.breakdown.attendanceScore,
      managerRating: result.breakdown.managerRating,
      overallScore: result.overallScore,
      tier: result.tier,
    },
  });
}
