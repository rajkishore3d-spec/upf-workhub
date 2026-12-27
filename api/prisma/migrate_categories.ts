import { prisma } from '../src/lib/prisma';

async function main() {
  const allowedCategories = [
    { name: 'Social Media' },
    { name: 'Ecommerce' },
    { name: 'Documents' },
    { name: 'ID Creation' },
  ];

  console.log('Ensuring clean target categories exist...');
  const catMap: Record<string, string> = {};
  for (const item of allowedCategories) {
    const c = await prisma.taskCategory.upsert({
      where: { name: item.name },
      update: {},
      create: { name: item.name },
    });
    catMap[item.name] = c.id;
    console.log(`- ${c.name} (${c.id})`);
  }

  const allCats = await prisma.taskCategory.findMany();
  for (const c of allCats) {
    if (Object.keys(catMap).includes(c.name)) continue;

    let targetId = catMap['Documents'];
    const lower = c.name.toLowerCase();
    if (lower.includes('social') || lower.includes('youtube') || lower.includes('instagram') || lower.includes('facebook') || lower.includes('media')) {
      targetId = catMap['Social Media'];
    } else if (lower.includes('amazon') || lower.includes('flipkart') || lower.includes('grocery') || lower.includes('ecom') || lower.includes('delivery') || lower.includes('zepto') || lower.includes('blinkit')) {
      targetId = catMap['Ecommerce'];
    } else if (lower.includes('id') || lower.includes('creation') || lower.includes('account')) {
      targetId = catMap['ID Creation'];
    }

    const res = await prisma.task.updateMany({
      where: { categoryId: c.id },
      data: { categoryId: targetId },
    });
    console.log(`Re-linked ${res.count} tasks from "${c.name}" -> ${targetId}`);

    await prisma.taskCategory.delete({
      where: { id: c.id },
    });
    console.log(`Deleted old category "${c.name}"`);
  }

  await prisma.task.updateMany({
    where: { categoryId: null },
    data: { categoryId: catMap['Ecommerce'] },
  });

  const finalCats = await prisma.taskCategory.findMany({
    include: { _count: { select: { tasks: true } } },
    orderBy: { name: 'asc' },
  });
  console.log('\nFinal DB Categories:');
  for (const c of finalCats) {
    console.log(`${c.name} -> ${c._count.tasks} tasks`);
  }
}

main()
  .then(() => process.exit(0))
  .catch(err => {
    console.error(err);
    process.exit(1);
  });
