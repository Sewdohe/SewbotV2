import { Router } from 'express';
import { requireApiKey } from '../middleware/auth';
import { getUnprocessedEvents, markEventsProcessed, createBotEvent } from '../services/events';
import { BotEventType } from '@discord-bot-manager/shared';

const router = Router();

// All bot routes require API key
router.use(requireApiKey);

/**
 * GET /bot/events
 * Get events since a specific ID (for polling)
 */
router.get('/events', async (req, res) => {
  const since = parseInt(req.query.since as string) || 0;

  try {
    const events = await getUnprocessedEvents(since);
    res.json({ events });
  } catch (error) {
    console.error('Get events error:', error);
    res.status(500).json({ error: 'Failed to fetch events' });
  }
});

/**
 * POST /bot/events/ack
 * Acknowledge that events have been processed
 */
router.post('/events/ack', async (req, res) => {
  const { eventIds } = req.body;

  if (!Array.isArray(eventIds)) {
    return res.status(400).json({ error: 'eventIds must be an array' });
  }

  try {
    await markEventsProcessed(eventIds);
    res.json({ success: true });
  } catch (error) {
    console.error('Ack events error:', error);
    res.status(500).json({ error: 'Failed to acknowledge events' });
  }
});

/**
 * POST /bot/status
 * Receive bot status updates
 */
router.post('/status', async (req, res) => {
  const { status, guilds, uptime, memoryUsage } = req.body;

  try {
    await createBotEvent({
      type: BotEventType.BOT_STATUS,
      data: { status, guilds, uptime, memoryUsage },
    });

    res.json({ success: true });
  } catch (error) {
    console.error('Bot status error:', error);
    res.status(500).json({ error: 'Failed to record status' });
  }
});

/**
 * POST /bot/guilds/:guildId/join
 * Notify API that bot joined a guild
 */
router.post('/guilds/:guildId/join', async (req, res) => {
  const { guildId } = req.params;
  const { name, icon, ownerId } = req.body;

  try {
    const { prisma } = await import('../prisma');

    await prisma.guild.upsert({
      where: { id: guildId },
      update: { name, icon, ownerId },
      create: {
        id: guildId,
        name,
        icon,
        ownerId,
      },
    });

    res.json({ success: true });
  } catch (error) {
    console.error('Guild join error:', error);
    res.status(500).json({ error: 'Failed to record guild join' });
  }
});

/**
 * DELETE /bot/guilds/:guildId/leave
 * Notify API that bot left a guild
 */
router.delete('/guilds/:guildId/leave', async (req, res) => {
  const { guildId } = req.params;

  try {
    const { prisma } = await import('../prisma');

    await prisma.guild.delete({
      where: { id: guildId },
    });

    res.json({ success: true });
  } catch (error) {
    console.error('Guild leave error:', error);
    res.status(500).json({ error: 'Failed to record guild leave' });
  }
});

export default router;
