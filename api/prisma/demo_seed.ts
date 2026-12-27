import { prisma } from '../src/lib/prisma';
import bcrypt from 'bcrypt';

async function main() {
  console.log('Generating realistic demo progress data for 5 employees...');

  const employeeRole = await prisma.role.findUnique({ where: { name: 'employee' } });
  if (!employeeRole) throw new Error('Employee role not found. Run seed first.');

  const categories = await prisma.taskCategory.findMany();
  const amazonCat = categories.find(c => c.name.includes('Amazon'))?.id;
  const socialCat = categories.find(c => c.name.includes('Social'))?.id;
  const youtubeCat = categories.find(c => c.name.includes('YouTube'))?.id;
  const groceryCat = categories.find(c => c.name.includes('Grocery'))?.id;
  const generalCat = categories.find(c => c.name.includes('General'))?.id;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const demoEmployeesData = [
    {
      name: 'Rahul Sharma',
      pin: '1111',
      code: 'UPF_BLR_Rahul_01',
      location: 'Bengaluru, Karnataka',
      activeSec: 23400, // 6.5 hrs
      idleSec: 2700,    // 0.75 hrs
      managerRating: 92,
      tasks: [
        {
          title: 'Amazon ASIN Product Listing Audit',
          cat: amazonCat,
          priority: 'high',
          targetCount: 200,
          targetUnit: 'records',
          completedCount: 185,
          acceptedCount: 180,
          rejectedCount: 5,
          status: 'submitted',
          notes: 'Audited 185 listing records. 5 records flagged for missing mandatory attributes.',
          app: 'Chrome - Amazon Seller Central',
        },
        {
          title: 'Daily Social Media Campaign Post Scheduling',
          cat: socialCat,
          priority: 'normal',
          targetCount: 15,
          targetUnit: 'posts',
          completedCount: 10,
          acceptedCount: 10,
          rejectedCount: 0,
          status: 'in_progress',
          notes: '10 out of 15 promotional posts scheduled across platforms.',
          app: 'Hootsuite / Buffer',
        },
      ],
    },
    {
      name: 'Priya Patel',
      pin: '2222',
      code: 'UPF_HYD_Priya_01',
      location: 'Hyderabad, Telangana',
      activeSec: 25200, // 7.0 hrs
      idleSec: 1800,    // 0.5 hrs
      managerRating: 95,
      tasks: [
        {
          title: 'Grocery Warehouse SKU Stock Inventory Verification',
          cat: groceryCat,
          priority: 'high',
          targetCount: 500,
          targetUnit: 'SKUs',
          completedCount: 500,
          acceptedCount: 495,
          rejectedCount: 5,
          status: 'approved',
          notes: 'Full SKU physical vs database tally completed.',
          app: 'ERP Inventory System',
        },
        {
          title: 'Delivery Route Efficiency Audit',
          cat: groceryCat,
          priority: 'normal',
          targetCount: 50,
          targetUnit: 'routes',
          completedCount: 50,
          acceptedCount: 50,
          rejectedCount: 0,
          status: 'approved',
          notes: 'Optimized 50 delivery zone manifests.',
          app: 'Google Maps Engine',
        },
      ],
    },
    {
      name: 'Arjun Verma',
      pin: '3333',
      code: 'UPF_MUM_Arjun_01',
      location: 'Mumbai, Maharashtra',
      activeSec: 21600, // 6.0 hrs
      idleSec: 3600,    // 1.0 hrs
      managerRating: 88,
      tasks: [
        {
          title: 'YouTube Channel Video SEO Metadata Tagging',
          cat: youtubeCat,
          priority: 'normal',
          targetCount: 30,
          targetUnit: 'videos',
          completedCount: 30,
          acceptedCount: 30,
          rejectedCount: 0,
          status: 'approved',
          notes: 'Updated tags, descriptions, and timestamps for 30 uploaded videos.',
          app: 'YouTube Studio',
        },
        {
          title: 'Thumbnail Graphic Design Asset Upload',
          cat: youtubeCat,
          priority: 'high',
          targetCount: 10,
          targetUnit: 'designs',
          completedCount: 6,
          acceptedCount: 6,
          rejectedCount: 0,
          status: 'in_progress',
          notes: '6 high-resolution thumbnail templates produced.',
          app: 'Adobe Photoshop / Canva',
        },
      ],
    },
    {
      name: 'Sneha Reddy',
      pin: '4444',
      code: 'UPF_DEL_Sneha_01',
      location: 'Delhi, NCR',
      activeSec: 27000, // 7.5 hrs
      idleSec: 1200,    // 0.33 hrs
      managerRating: 97,
      tasks: [
        {
          title: 'Amazon Customer Review Moderation & Response',
          cat: amazonCat,
          priority: 'high',
          targetCount: 150,
          targetUnit: 'reviews',
          completedCount: 150,
          acceptedCount: 150,
          rejectedCount: 0,
          status: 'approved',
          notes: 'All 150 customer reviews processed and polite responses published.',
          app: 'Amazon Buyer-Seller Messaging',
        },
        {
          title: 'Support Ticket Inquiry Resolution',
          cat: generalCat,
          priority: 'normal',
          targetCount: 80,
          targetUnit: 'tickets',
          completedCount: 80,
          acceptedCount: 80,
          rejectedCount: 0,
          status: 'approved',
          notes: 'Resolved 80 pending tier-1 customer inquiries.',
          app: 'Zendesk Portal',
        },
      ],
    },
    {
      name: 'Vikram Singh',
      pin: '5555',
      code: 'UPF_PNQ_Vikram_01',
      location: 'Pune, Maharashtra',
      activeSec: 19800, // 5.5 hrs
      idleSec: 4200,    // 1.16 hrs
      managerRating: 78,
      tasks: [
        {
          title: 'Vendor Invoice Discrepancy Reconciliation',
          cat: generalCat,
          priority: 'high',
          targetCount: 120,
          targetUnit: 'invoices',
          completedCount: 120,
          acceptedCount: 100,
          rejectedCount: 20,
          status: 'revision_required',
          notes: '20 invoices require tax calculation re-checking.',
          app: 'Microsoft Excel - Finance Sheet',
        },
        {
          title: 'Supplier Delivery SLA Feedback Logging',
          cat: generalCat,
          priority: 'normal',
          targetCount: 25,
          targetUnit: 'suppliers',
          completedCount: 15,
          acceptedCount: 15,
          rejectedCount: 0,
          status: 'in_progress',
          notes: '15 supplier scorecards uploaded.',
          app: 'Google Forms / Sheets',
        },
      ],
    },
  ];

  // Placeholder SVG data URLs for realistic screenshot gallery thumbnails
  const colors = ['#6366f1', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6'];

  for (let idx = 0; idx < demoEmployeesData.length; idx++) {
    const data = demoEmployeesData[idx];
    const pinHash = await bcrypt.hash(data.pin, 12);

    // Create or update user
    const user = await prisma.user.upsert({
      where: { id: `demo-user-${idx + 1}` },
      update: { name: data.name, pinHash },
      create: {
        id: `demo-user-${idx + 1}`,
        name: data.name,
        pinHash,
        roleId: employeeRole.id,
      },
    });

    // Create or update employee
    const emp = await prisma.employee.upsert({
      where: { userId: user.id },
      update: {
        employeeCode: data.code,
        location: data.location,
        managerRating: data.managerRating,
      },
      create: {
        userId: user.id,
        employeeCode: data.code,
        location: data.location,
        managerRating: data.managerRating,
      },
    });

    // Create device
    const device = await prisma.device.upsert({
      where: { id: `demo-device-${idx + 1}` },
      update: { lastHeartbeatAt: new Date() },
      create: {
        id: `demo-device-${idx + 1}`,
        userId: user.id,
        deviceName: `${data.name.split(' ')[0]}-WORK-PC`,
        deviceFingerprint: `FINGERPRINT-${data.code}`,
        agentVersion: '1.0.4',
        lastHeartbeatAt: new Date(),
      },
    });

    // Create Work Session for today
    const sessionStart = new Date(today);
    sessionStart.setHours(9, 0, 0, 0); // 9:00 AM

    const sessionEnd = new Date(today);
    sessionEnd.setHours(17, 30, 0, 0); // 5:30 PM

    const workSession = await prisma.workSession.upsert({
      where: { id: `demo-session-${idx + 1}` },
      update: {
        activeSeconds: data.activeSec,
        idleSeconds: data.idleSec,
        status: data.name === 'Sneha Reddy' ? 'ended' : 'in_progress',
        workdayEnd: data.name === 'Sneha Reddy' ? sessionEnd : null,
      },
      create: {
        id: `demo-session-${idx + 1}`,
        employeeId: emp.id,
        deviceId: device.id,
        date: today,
        loginAt: sessionStart,
        workdayStart: sessionStart,
        workdayEnd: data.name === 'Sneha Reddy' ? sessionEnd : null,
        activeSeconds: data.activeSec,
        idleSeconds: data.idleSec,
        status: data.name === 'Sneha Reddy' ? 'ended' : 'in_progress',
      },
    });

    // Attendance record
    await prisma.attendance.upsert({
      where: { employeeId_date: { employeeId: emp.id, date: today } },
      update: { status: 'present', source: 'agent' },
      create: { employeeId: emp.id, sessionId: workSession.id, date: today, status: 'present', source: 'agent' },
    });

    // Create Tasks & Work Units
    for (let tIdx = 0; tIdx < data.tasks.length; tIdx++) {
      const taskData = data.tasks[tIdx];
      const taskId = `demo-task-${idx + 1}-${tIdx + 1}`;

      const task = await prisma.task.upsert({
        where: { id: taskId },
        update: { status: taskData.status, targetCount: taskData.targetCount, targetUnit: taskData.targetUnit },
        create: {
          id: taskId,
          title: taskData.title,
          employeeId: emp.id,
          categoryId: taskData.cat,
          priority: taskData.priority,
          deadline: today,
          targetCount: taskData.targetCount,
          targetUnit: taskData.targetUnit,
          status: taskData.status,
        },
      });

      // Work Unit record
      await prisma.workUnit.upsert({
        where: { id: `demo-unit-${idx + 1}-${tIdx + 1}` },
        update: {
          completedCount: taskData.completedCount,
          acceptedCount: taskData.acceptedCount,
          rejectedCount: taskData.rejectedCount,
        },
        create: {
          id: `demo-unit-${idx + 1}-${tIdx + 1}`,
          taskId: task.id,
          date: today,
          targetCount: taskData.targetCount,
          completedCount: taskData.completedCount,
          acceptedCount: taskData.acceptedCount,
          rejectedCount: taskData.rejectedCount,
        },
      });

      // Task Submission & Review if completed/submitted/approved
      if (['submitted', 'approved', 'revision_required'].includes(taskData.status)) {
        const sub = await prisma.taskSubmission.upsert({
          where: { taskId: task.id },
          update: { completedCount: taskData.completedCount, notes: taskData.notes },
          create: {
            taskId: task.id,
            completedCount: taskData.completedCount,
            notes: taskData.notes,
            totalTaskMinutes: 180,
          },
        });

        if (['approved', 'revision_required'].includes(taskData.status)) {
          await prisma.taskReview.upsert({
            where: { taskId: task.id },
            update: { decision: taskData.status, acceptedCount: taskData.acceptedCount, rejectedCount: taskData.rejectedCount },
            create: {
              taskId: task.id,
              submissionId: sub.id,
              decision: taskData.status === 'approved' ? 'approved' : 'revision_required',
              acceptedCount: taskData.acceptedCount,
              rejectedCount: taskData.rejectedCount,
              notes: taskData.status === 'approved' ? 'Great output and accuracy!' : 'Please correct the tax calculations.',
            },
          });
        }
      }

      // Generate Activity Event
      await prisma.activityEvent.create({
        data: {
          employeeId: emp.id,
          deviceId: device.id,
          sessionId: workSession.id,
          eventType: 'app_change',
          appName: taskData.app,
          domainContext: 'workhub.hrc.internal',
          occurredAt: new Date(Date.now() - (tIdx * 3600 * 1000)),
        },
      });
    }

    // Generate 3 sample Screenshots per employee
    for (let sIdx = 1; sIdx <= 3; sIdx++) {
      const captureTime = new Date(sessionStart.getTime() + sIdx * 2 * 3600 * 1000);
      const color = colors[idx % colors.length];
      const svgPlaceholder = `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="600" height="360" viewBox="0 0 600 360"><rect width="100%" height="100%" fill="%231e293b"/><rect x="20" y="20" width="560" height="40" rx="8" fill="%23263245"/><text x="40" y="45" fill="%23${color.replace('#','')}" font-family="sans-serif" font-size="16" font-weight="bold">${data.name}: Work Session (${data.tasks[0].app})</text><rect x="20" y="80" width="360" height="240" rx="8" fill="%230f172a"/><text x="40" y="120" fill="%2394a3b8" font-family="monospace" font-size="12">Captured: ${captureTime.toLocaleTimeString()}</text><text x="40" y="140" fill="%23f1f5f9" font-family="sans-serif" font-size="14">Location: ${data.location}</text><text x="40" y="170" fill="%2310b981" font-family="sans-serif" font-size="14">Active App: ${data.tasks[sIdx % data.tasks.length].app}</text></svg>`;

      const retainUntil = new Date();
      retainUntil.setDate(retainUntil.getDate() + 30);

      await prisma.screenshot.create({
        data: {
          employeeId: emp.id,
          deviceId: device.id,
          sessionId: workSession.id,
          capturedAt: captureTime,
          fileUrl: svgPlaceholder,
          isIdle: false,
          type: 'auto',
          retainUntil,
        },
      });
    }

    // Calculate Performance Score (PRD §22)
    const outputScore = Math.min(100, (data.tasks.reduce((sum, t) => sum + t.acceptedCount, 0) / data.tasks.reduce((sum, t) => sum + t.targetCount, 0)) * 100);
    const qualityScore = Math.min(100, (data.tasks.reduce((sum, t) => sum + t.acceptedCount, 0) / (data.tasks.reduce((sum, t) => sum + t.completedCount, 0) || 1)) * 100);
    const onTimeScore = 100;
    const attendanceScore = 100;
    const managerRating = data.managerRating;

    const overallScore = Math.round(
      outputScore * 0.35 +
      qualityScore * 0.25 +
      onTimeScore * 0.15 +
      attendanceScore * 0.10 +
      managerRating * 0.15
    );

    const tier = overallScore >= 90 ? 'excellent' : overallScore >= 80 ? 'good' : overallScore >= 70 ? 'average' : 'needs_improvement';

    await prisma.performanceScore.upsert({
      where: { employeeId_periodType_periodDate: { employeeId: emp.id, periodType: 'daily', periodDate: today } },
      update: { outputScore, qualityScore, onTimeScore, attendanceScore, managerRating, overallScore, tier },
      create: { employeeId: emp.id, periodType: 'daily', periodDate: today, outputScore, qualityScore, onTimeScore, attendanceScore, managerRating, overallScore, tier },
    });

    console.log(`Demo progress generated for: ${data.name} (${data.code}): Score: ${overallScore}% (${tier})`);
  }

  console.log('\n Demo Data Seeded Successfully!');
  console.log('5 Employees Available:');
  demoEmployeesData.forEach(d => console.log(` - ${d.name} (${d.location}) | Code: ${d.code} | PIN: ${d.pin}`));
}

main()
  .catch(e => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
