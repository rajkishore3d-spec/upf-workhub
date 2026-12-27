import { prisma } from '../src/lib/prisma';

async function runDemoSeed() {
  console.log('Starting Live Screenshot & IST Timestamp Demo Seed...');

  const employees = await prisma.employee.findMany({
    include: { user: true }
  });

  console.log(`Found ${employees.length} registered employees in database.`);

  const sampleApps = [
    { appName: 'Chrome: Amazon ASIN Product Listing Audit', fileUrl: '/uploads/screenshots/demo_amazon_audit.jpg' },
    { appName: 'Microsoft Excel: Vendor_Invoices_Q3.xlsx', fileUrl: '/uploads/screenshots/demo_excel_invoices.jpg' },
    { appName: 'YouTube Studio Dashboard: Video SEO Analytics', fileUrl: '/uploads/screenshots/demo_youtube_studio.jpg' },
    { appName: 'Zendesk Support: Customer Ticket Escalation', fileUrl: '/uploads/screenshots/demo_zendesk_support.jpg' },
    { appName: 'Salesforce CRM: Quarterly Pipeline Review', fileUrl: '/uploads/screenshots/demo_salesforce_crm.jpg' },
  ];

  const now = new Date();

  for (let i = 0; i < employees.length; i++) {
    const emp = employees[i];
    
    // Find or create device for employee
    let dev = await prisma.device.findFirst({ where: { userId: emp.userId } });
    if (!dev) {
      dev = await prisma.device.create({
        data: {
          userId: emp.userId,
          deviceName: `Workstation-${emp.location || 'BLR'}`,
        }
      });
    }

    // Generate 2 open window screenshots per employee with IST timestamps
    for (let j = 0; j < 2; j++) {
      const app = sampleApps[(i * 2 + j) % sampleApps.length];
      const captureTime = new Date(now.getTime() - (i * 15 + j * 5) * 60 * 1000); // Minutes ago

      const retainUntil = new Date();
      retainUntil.setDate(retainUntil.getDate() + 30);

      await prisma.screenshot.create({
        data: {
          employeeId: emp.id,
          deviceId: dev.id,
          capturedAt: captureTime,
          fileUrl: app.fileUrl,
          fileSize: 198000 + Math.floor(Math.random() * 50000),
          appName: app.appName,
          isIdle: j === 1 && i % 3 === 0, // Mock 1 idle window
          type: 'auto',
          retainUntil,
        }
      });
    }

    console.log(`Populated 2 live IST window snapshots for: ${emp.user.name} (${emp.employeeCode})`);
  }

  console.log('DEMO SEED COMPLETE! Screenshots successfully populated with IST timestamps.');
}

runDemoSeed()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
