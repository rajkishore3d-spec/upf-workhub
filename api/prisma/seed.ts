import { prisma } from '../src/lib/prisma';
import bcrypt from 'bcrypt';

async function main() {
  console.log('Seeding HRC WorkHub database...');

  // ─── Roles ────────────────────────────────────────────────────────────────
  const ownerRole = await prisma.role.upsert({
    where: { name: 'owner' },
    update: {},
    create: { name: 'owner' },
  });
  const employeeRole = await prisma.role.upsert({
    where: { name: 'employee' },
    update: {},
    create: { name: 'employee' },
  });
  console.log('Roles seeded');

  // ─── Owner / Admin user ───────────────────────────────────────────────────
  // Default admin PIN: 1234 - CHANGE THIS IN PRODUCTION
  const adminPin = process.env.SEED_ADMIN_PIN || '1234';
  const adminPinHash = await bcrypt.hash(adminPin, 12);
  await prisma.user.upsert({
    where: { id: 'owner-seed-id' },
    update: {},
    create: {
      id: 'owner-seed-id',
      name: 'Owner / Admin',
      pinHash: adminPinHash,
      roleId: ownerRole.id,
    },
  });
  console.log(`Owner seeded (PIN: ${adminPin}): change this PIN in production`);

  // ─── Default task categories (PRD §11) ────────────────────────────────────
  const categories = [
    'Amazon Operations',
    'Social Media Operations',
    'YouTube Operations',
    'Grocery / Delivery Operations',
    'General',
  ];
  for (const name of categories) {
    await prisma.taskCategory.upsert({
      where: { name },
      update: {},
      create: { name },
    });
  }
  console.log('Task categories seeded');

  // ─── Default settings (PRD §8, §15, §17, §22, §23) ───────────────────────
  const defaults: Record<string, string> = {
    // Locations
    locations_list: 'Bengaluru,Hyderabad,Delhi,Mumbai',
    // Tracking
    idle_threshold_minutes: '5',
    screenshot_interval_minutes: '30',
    screenshot_enabled: 'true',
    screenshot_retention_days: '30',
    working_hours_start: '09:00',
    working_hours_end: '18:00',
    // Performance weights (PRD §22)
    performance_weight_output: '0.35',
    performance_weight_quality: '0.25',
    performance_weight_ontime: '0.15',
    performance_weight_attendance: '0.10',
    performance_weight_manager: '0.15',
    // Performance tiers (PRD §23)
    performance_tier_excellent: '90',
    performance_tier_good: '80',
    performance_tier_average: '70',
    performance_tier_needs_improvement: '60',
  };
  for (const [key, value] of Object.entries(defaults)) {
    await prisma.setting.upsert({
      where: { key },
      update: {},
      create: { key, value },
    });
  }
  console.log('Default settings seeded');

  console.log('\n Seed complete.');
  console.log(`  Log in with Owner PIN: ${adminPin}`);
}

main()
  .catch(e => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
