import { BotEvent, BotEventType } from '@discord-bot-manager/shared';
import { prisma } from '../prisma';

/**
 * Create a new bot event
 */
export async function createBotEvent(event: Omit<BotEvent, 'id' | 'timestamp'>): Promise<void> {
  await prisma.botEvent.create({
    data: {
      type: event.type,
      guildId: event.guildId,
      data: JSON.stringify(event.data),
      processed: false,
    },
  });
}

/**
 * Get unprocessed events since a given ID
 */
export async function getUnprocessedEvents(sinceId: number = 0): Promise<BotEvent[]> {
  const events = await prisma.botEvent.findMany({
    where: {
      id: { gt: sinceId },
      processed: false,
    },
    orderBy: { id: 'asc' },
    take: 100, // Limit to 100 events per poll
  });

  return events.map((e) => ({
    id: e.id,
    type: e.type as BotEventType,
    guildId: e.guildId || undefined,
    timestamp: e.createdAt.getTime(),
    data: JSON.parse(e.data),
  }));
}

/**
 * Mark events as processed
 */
export async function markEventsProcessed(eventIds: number[]): Promise<void> {
  await prisma.botEvent.updateMany({
    where: {
      id: { in: eventIds },
    },
    data: {
      processed: true,
    },
  });
}

/**
 * Clean up old processed events (older than 7 days)
 */
export async function cleanupOldEvents(): Promise<void> {
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  await prisma.botEvent.deleteMany({
    where: {
      processed: true,
      createdAt: { lt: sevenDaysAgo },
    },
  });
}
