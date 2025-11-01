import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { prisma } from '../prisma';
import { getDiscordGuilds, getGuildChannels, getGuildRoles } from '../services/discord';

const router = Router();

// All routes require authentication
router.use(requireAuth);

/**
 * GET /guilds
 * Get all guilds the user can manage (where bot is present)
 */
router.get('/', async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
    });

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Get user's Discord guilds
    const discordGuilds = await getDiscordGuilds(user.accessToken);

    // Filter guilds where user has MANAGE_GUILD permission (or is owner)
    const manageableGuilds = discordGuilds.filter(
      (guild) => guild.owner || (BigInt(guild.permissions) & BigInt(0x20)) !== BigInt(0)
    );

    // Get guilds where bot is present
    const botGuilds = await prisma.guild.findMany({
      where: {
        id: {
          in: manageableGuilds.map((g) => g.id),
        },
      },
    });

    const botGuildIds = new Set(botGuilds.map((g) => g.id));

    // Return guilds with bot presence info
    const guildsWithBotInfo = manageableGuilds.map((guild) => ({
      ...guild,
      botPresent: botGuildIds.has(guild.id),
    }));

    res.json(guildsWithBotInfo);
  } catch (error: any) {
    console.error('Get guilds error:', error);

    // Handle rate limit errors specifically
    if (error.message && error.message.includes('rate limit')) {
      return res.status(429).json({
        error: 'Rate limited by Discord',
        message: error.message,
        retryAfter: 5,
      });
    }

    res.status(500).json({ error: 'Failed to fetch guilds' });
  }
});

/**
 * GET /guilds/:guildId
 * Get specific guild info
 */
router.get('/:guildId', async (req, res) => {
  const { guildId } = req.params;

  try {
    const guild = await prisma.guild.findUnique({
      where: { id: guildId },
    });

    if (!guild) {
      return res.status(404).json({ error: 'Guild not found' });
    }

    res.json(guild);
  } catch (error) {
    console.error('Get guild error:', error);
    res.status(500).json({ error: 'Failed to fetch guild' });
  }
});

/**
 * GET /guilds/:guildId/channels
 * Get guild channels
 */
router.get('/:guildId/channels', async (req, res) => {
  const { guildId } = req.params;

  try {
    const channels = await getGuildChannels(guildId);

    // Filter to text channels only
    const textChannels = channels.filter((c) => c.type === 0 || c.type === 5);

    res.json(textChannels);
  } catch (error) {
    console.error('Get channels error:', error);
    res.status(500).json({ error: 'Failed to fetch channels' });
  }
});

/**
 * GET /guilds/:guildId/roles
 * Get guild roles
 */
router.get('/:guildId/roles', async (req, res) => {
  const { guildId } = req.params;

  try {
    const roles = await getGuildRoles(guildId);
    res.json(roles);
  } catch (error) {
    console.error('Get roles error:', error);
    res.status(500).json({ error: 'Failed to fetch roles' });
  }
});

export default router;
