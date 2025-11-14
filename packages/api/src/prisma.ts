import { PrismaClient } from '@prisma/client';

export const prisma = new PrismaClient({
  log: ['error'], // Only log errors, not queries
});

// Handle cleanup
process.on('beforeExit', async () => {
  await prisma.$disconnect();
});
