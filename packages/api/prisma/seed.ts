import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');

  // NOTE: Plugins are now automatically registered on bot startup!
  // No need to manually add plugin entries here.
  // The bot reads plugin files and syncs them to the database via the API.

  // You can add other seed data here if needed (e.g., default guilds, users, etc.)

  console.log('Database seeded successfully!');
  console.log('ℹ️  Plugins will be auto-registered when the bot starts');
}

main()
  .catch((e) => {
    console.error('Error seeding database:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
