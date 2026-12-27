import { prisma } from '../src/lib/prisma';
import bcrypt from 'bcrypt';

async function main() {
  console.log('Generating comprehensive demo progress data for 10 employees...');

  const employeeRole = await prisma.role.findUnique({ where: { name: 'owner' } }) ? 
    await prisma.role.findUnique({ where: { name: 'employee' } }) : null;

  if (!employeeRole) throw new Error('Employee role not found. Run seed first.');

  const categories = await prisma.taskCategory.findMany();
  const getCatId = (keyword: string) => categories.find(c => c.name.toLowerCase().includes(keyword.toLowerCase()))?.id || categories[0]?.id;

  const amazonCat = getCatId('Amazon');
  const socialCat = getCatId('Social');
  const youtubeCat = getCatId('YouTube');
  const groceryCat = getCatId('Grocery');
  const generalCat = getCatId('General');

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const demoEmployeesData = [
    {
      name: 'Rahul Sharma',
      pin: '1111',
      code: 'UPF_BLR_Rahul_01',
      location: 'Bengaluru, Karnataka',
      loginTime: '09:00',
      logoutTime: null,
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
      loginTime: '09:15',
      logoutTime: null,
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
      loginTime: '09:30',
      logoutTime: null,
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
      loginTime: '08:45',
      logoutTime: '17:15',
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
      loginTime: '10:00',
      logoutTime: null,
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
    {
      name: 'Ananya Gupta',
      pin: '6666',
      code: 'UPF_NOD_Ananya_01',
      location: 'Noida, Uttar Pradesh',
      loginTime: '09:05',
      logoutTime: null,
      activeSec: 24480, // 6.8 hrs
      idleSec: 1800,    // 0.5 hrs
      managerRating: 91,
      tasks: [
        {
          title: 'Content Translation & Regional Localization',
          cat: generalCat,
          priority: 'high',
          targetCount: 40,
          targetUnit: 'pages',
          completedCount: 40,
          acceptedCount: 40,
          rejectedCount: 0,
          status: 'submitted',
          notes: 'Translated 40 product manual pages to Hindi & Tamil.',
          app: 'SDL Trados / Google Docs',
        },
        {
          title: 'Blog SEO Keyword & Meta Description Optimization',
          cat: socialCat,
          priority: 'normal',
          targetCount: 10,
          targetUnit: 'posts',
          completedCount: 0,
          acceptedCount: 0,
          rejectedCount: 0,
          status: 'pending',
          notes: 'Scheduled for afternoon queue.',
          app: 'SEMrush / WordPress',
        },
      ],
    },
    {
      name: 'Karan Malhotra',
      pin: '7777',
      code: 'UPF_GGN_Karan_01',
      location: 'Gurugram, Haryana',
      loginTime: '09:20',
      logoutTime: null,
      activeSec: 20880, // 5.8 hrs
      idleSec: 2880,    // 0.8 hrs
      managerRating: 85,
      tasks: [
        {
          title: 'B2B Client Lead Pipeline Data Cleaning',
          cat: generalCat,
          priority: 'high',
          targetCount: 300,
          targetUnit: 'records',
          completedCount: 300,
          acceptedCount: 300,
          rejectedCount: 0,
          status: 'submitted',
          notes: 'Deduplicated 300 enterprise lead contacts.',
          app: 'Salesforce CRM',
        },
        {
          title: 'Cold Outreach Email Personalization',
          cat: socialCat,
          priority: 'normal',
          targetCount: 100,
          targetUnit: 'emails',
          completedCount: 45,
          acceptedCount: 45,
          rejectedCount: 0,
          status: 'in_progress',
          notes: 'Drafted 45 personalized email sequences.',
          app: 'Outreach.io / Gmail',
        },
      ],
    },
    {
      name: 'Riya Sen',
      pin: '8888',
      code: 'UPF_CCU_Riya_01',
      location: 'Kolkata, West Bengal',
      loginTime: '08:30',
      logoutTime: '16:45',
      activeSec: 27000, // 7.5 hrs
      idleSec: 1080,    // 0.3 hrs
      managerRating: 96,
      tasks: [
        {
          title: 'E-commerce Product Description Copywriting',
          cat: amazonCat,
          priority: 'high',
          targetCount: 60,
          targetUnit: 'items',
          completedCount: 60,
          acceptedCount: 60,
          rejectedCount: 0,
          status: 'approved',
          notes: '60 persuasive product summaries submitted and approved.',
          app: 'Shopify Admin',
        },
        {
          title: 'Competitor Pricing Benchmark Analysis',
          cat: generalCat,
          priority: 'normal',
          targetCount: 25,
          targetUnit: 'reports',
          completedCount: 25,
          acceptedCount: 25,
          rejectedCount: 0,
          status: 'approved',
          notes: 'Comparative price matrix spreadsheet compiled.',
          app: 'Microsoft Excel',
        },
      ],
    },
    {
      name: 'Aditya Nair',
      pin: '9999',
      code: 'UPF_COK_Aditya_01',
      location: 'Kochi, Kerala',
      loginTime: '09:45',
      logoutTime: null,
      activeSec: 16200, // 4.5 hrs
      idleSec: 2160,    // 0.6 hrs
      managerRating: 82,
      tasks: [
        {
          title: 'Mobile App Release QA Bug Logging',
          cat: generalCat,
          priority: 'high',
          targetCount: 30,
          targetUnit: 'bugs',
          completedCount: 18,
          acceptedCount: 18,
          rejectedCount: 0,
          status: 'in_progress',
          notes: '18 regression bugs cataloged with reproduction steps.',
          app: 'Jira Software',
        },
        {
          title: 'User Feedback Survey Sentiment Tagging',
          cat: generalCat,
          priority: 'normal',
          targetCount: 100,
          targetUnit: 'responses',
          completedCount: 0,
          acceptedCount: 0,
          rejectedCount: 0,
          status: 'pending',
          notes: 'Awaiting survey export dump.',
          app: 'Typeform / Excel',
        },
      ],
    },
    {
      name: 'Meera Joshi',
      pin: '1010',
      code: 'UPF_AMD_Meera_01',
      location: 'Ahmedabad, Gujarat',
      loginTime: '09:10',
      logoutTime: null,
      activeSec: 22320, // 6.2 hrs
      idleSec: 2520,    // 0.7 hrs
      managerRating: 89,
      tasks: [
        {
          title: 'GST Tax Invoice Compliance Audit',
          cat: generalCat,
          priority: 'high',
          targetCount: 100,
          targetUnit: 'invoices',
          completedCount: 100,
          acceptedCount: 80,
          rejectedCount: 20,
          status: 'revision_required',
          notes: '80 compliant, 20 invoices missing GSTIN numbers.',
          app: 'Tally Prime / GST Portal',
        },
        {
          title: 'Monthly Staff Payroll Sheet Verification',
          cat: generalCat,
          priority: 'normal',
          targetCount: 50,
          targetUnit: 'employees',
          completedCount: 50,
          acceptedCount: 50,
          rejectedCount: 0,
          status: 'submitted',
          notes: 'Payroll calculations verified for August cycle.',
          app: 'Keka Payroll',
        },
      ],
    },
  ];

  const colors = ['#6366f1', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#3b82f6', '#14b8a6', '#f97316', '#a855f7', '#06b6d4'];

  for (let idx = 0; idx < demoEmployeesData.length; idx++) {
    const data = demoEmployeesData[idx];
    const pinHash = await bcrypt.hash(data.pin, 12);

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

    // Login and Logout timestamps
    const [loginH, loginM] = data.loginTime.split(':').map(Number);
    const loginAt = new Date(today);
    loginAt.setHours(loginH, loginM, 0, 0);

    let workdayEnd: Date | null = null;
    if (data.logoutTime) {
      const [logoutH, logoutM] = data.logoutTime.split(':').map(Number);
      workdayEnd = new Date(today);
      workdayEnd.setHours(logoutH, logoutM, 0, 0);
    }

    const workSession = await prisma.workSession.upsert({
      where: { id: `demo-session-${idx + 1}` },
      update: {
        loginAt,
        workdayStart: loginAt,
        activeSeconds: data.activeSec,
        idleSeconds: data.idleSec,
        status: data.logoutTime ? 'ended' : 'in_progress',
        workdayEnd,
      },
      create: {
        id: `demo-session-${idx + 1}`,
        employeeId: emp.id,
        deviceId: device.id,
        date: today,
        loginAt,
        workdayStart: loginAt,
        workdayEnd,
        activeSeconds: data.activeSec,
        idleSeconds: data.idleSec,
        status: data.logoutTime ? 'ended' : 'in_progress',
      },
    });

    // Attendance record linked to session
    await prisma.attendance.upsert({
      where: { employeeId_date: { employeeId: emp.id, date: today } },
      update: { status: 'present', source: 'agent', sessionId: workSession.id },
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

      // Submissions & Reviews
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
              notes: taskData.status === 'approved' ? 'Approved with high accuracy rating!' : 'Tax calculation discrepancy requires revision.',
            },
          });
        }
      }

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

    // 3 Screenshots per employee
    for (let sIdx = 1; sIdx <= 3; sIdx++) {
      const captureTime = new Date(loginAt.getTime() + sIdx * 2 * 3600 * 1000);
      const color = colors[idx % colors.length];
      const svgPlaceholder = `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="800" height="480" viewBox="0 0 800 480"><rect width="100%" height="100%" fill="%231e293b"/><rect x="20" y="20" width="760" height="50" rx="8" fill="%23263245"/><text x="40" y="52" fill="%23${color.replace('#','')}" font-family="sans-serif" font-size="18" font-weight="bold">${data.name}: Work Session (${data.code})</text><rect x="20" y="90" width="760" height="360" rx="8" fill="%230f172a"/><text x="40" y="140" fill="%2394a3b8" font-family="monospace" font-size="14">Location: ${data.location}</text><text x="40" y="170" fill="%23818cf8" font-family="monospace" font-size="14">Login Time: ${data.loginTime} AM | Logout: ${data.logoutTime || 'Logged In'}</text><text x="40" y="200" fill="%2310b981" font-family="sans-serif" font-size="16" font-weight="bold">Active Application: ${data.tasks[sIdx % data.tasks.length].app}</text><text x="40" y="240" fill="%23f1f5f9" font-family="sans-serif" font-size="14">Task: ${data.tasks[sIdx % data.tasks.length].title}</text><text x="40" y="270" fill="%23f59e0b" font-family="sans-serif" font-size="14">Status: ${data.tasks[sIdx % data.tasks.length].status.toUpperCase()}</text></svg>`;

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

    // Performance Score
    const totalTarget = data.tasks.reduce((sum, t) => sum + t.targetCount, 0) || 1;
    const totalAccepted = data.tasks.reduce((sum, t) => sum + t.acceptedCount, 0);
    const totalSubmitted = data.tasks.reduce((sum, t) => sum + t.completedCount, 0) || 1;

    const outputScore = Math.min(100, (totalAccepted / totalTarget) * 100);
    const qualityScore = Math.min(100, (totalAccepted / totalSubmitted) * 100);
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

    console.log(`[${idx + 1}/10] ${data.name} (${data.code}) | Login: ${data.loginTime} | Score: ${overallScore}% (${tier})`);
  }

  console.log('\n All 10 Employee Profiles & Task Progress Seeded Successfully!');
}

main()
  .catch(e => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
