import { Router } from 'express';
import { requireApiKey } from '../middleware/auth';
import { getUnprocessedEvents, markEventsProcessed, createBotEvent } from '../services/events';
import { BotEventType, type PluginRegistrationData } from '@discord-bot-manager/shared';
import { mergeConfigWithNewSchema } from '../services/configMigration';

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

/**
 * GET /bot/guilds/:guildId/plugins
 * Get all plugin configurations for a guild
 * Used by bot on startup to restore plugin states
 */
router.get('/guilds/:guildId/plugins', async (req, res) => {
  const { guildId } = req.params;

  try {
    const { prisma } = await import('../prisma');

    const configs = await prisma.guildPluginConfig.findMany({
      where: { guildId },
    });

    res.json(configs);
  } catch (error: any) {
    console.error('Get guild plugins error:', error);
    res.status(500).json({ error: 'Failed to fetch guild plugins' });
  }
});

/**
 * POST /bot/plugins/register
 * Register or update plugins from the bot
 * Called automatically on bot startup
 */
router.post('/plugins/register', async (req, res) => {
  try {
    const plugins: PluginRegistrationData[] = req.body.plugins;

    if (!Array.isArray(plugins)) {
      return res.status(400).json({ error: 'Expected plugins array' });
    }

    const { prisma } = await import('../prisma');

    const results = {
      created: [] as string[],
      updated: [] as string[],
      errors: [] as { pluginId: string; error: string }[],
    };

    for (const pluginData of plugins) {
      try {
        // Check if plugin already exists
        const existing = await prisma.plugin.findUnique({
          where: { id: pluginData.id },
        });

        if (existing) {
          // Plugin exists - update it
          await prisma.plugin.update({
            where: { id: pluginData.id },
            data: {
              name: pluginData.name,
              description: pluginData.description,
              version: pluginData.version,
              author: pluginData.author,
              configSchema: pluginData.configSchema,
              dependencies: pluginData.dependencies,
            },
          });

          results.updated.push(pluginData.id);

          // Migrate existing guild configs to new schema
          await migrateGuildConfigs(pluginData.id, pluginData.configSchema);
        } else {
          // Plugin doesn't exist - create it
          await prisma.plugin.create({
            data: {
              id: pluginData.id,
              name: pluginData.name,
              description: pluginData.description,
              version: pluginData.version,
              author: pluginData.author,
              configSchema: pluginData.configSchema,
              dependencies: pluginData.dependencies,
            },
          });

          results.created.push(pluginData.id);
        }
      } catch (error: any) {
        console.error(`Failed to register plugin ${pluginData.id}:`, error.message);
        results.errors.push({
          pluginId: pluginData.id,
          error: error.message,
        });
      }
    }

    console.log(`📝 Plugin registration complete:`, {
      created: results.created.length,
      updated: results.updated.length,
      errors: results.errors.length,
    });

    if (results.created.length > 0) {
      console.log(`   ✅ Created: ${results.created.join(', ')}`);
    }
    if (results.updated.length > 0) {
      console.log(`   🔄 Updated: ${results.updated.join(', ')}`);
    }
    if (results.errors.length > 0) {
      console.log(`   ❌ Errors:`, results.errors);
    }

    res.json(results);
  } catch (error: any) {
    console.error('Plugin registration error:', error);
    res.status(500).json({ error: 'Failed to register plugins' });
  }
});

/**
 * GET /bot/storage/:pluginId/:collection
 * Get a single record from plugin storage
 */
router.get('/storage/:pluginId/:collection', async (req, res) => {
  const { pluginId, collection } = req.params;
  const keyValues = req.query;

  try {
    const { prisma } = await import('../prisma');

    const key = JSON.stringify(keyValues);
    const record = await prisma.pluginData.findUnique({
      where: {
        pluginId_collection_key: {
          pluginId,
          collection,
          key,
        },
      },
    });

    if (!record) {
      return res.status(404).json({ error: 'Record not found' });
    }

    const data = JSON.parse(record.data);
    res.json(data);
  } catch (error: any) {
    console.error('Get plugin storage error:', error);
    res.status(500).json({ error: 'Failed to get record' });
  }
});

/**
 * POST /bot/storage/:pluginId/:collection
 * Set/update a record in plugin storage
 */
router.post('/storage/:pluginId/:collection', async (req, res) => {
  const { pluginId, collection } = req.params;
  const { key: keyValues, data } = req.body;

  try {
    const { prisma } = await import('../prisma');

    const key = JSON.stringify(keyValues);
    const dataJson = JSON.stringify(data);

    await prisma.pluginData.upsert({
      where: {
        pluginId_collection_key: {
          pluginId,
          collection,
          key,
        },
      },
      update: {
        data: dataJson,
      },
      create: {
        pluginId,
        collection,
        key,
        data: dataJson,
      },
    });

    res.json({ success: true });
  } catch (error: any) {
    console.error('Set plugin storage error:', error);
    res.status(500).json({ error: 'Failed to set record' });
  }
});

/**
 * DELETE /bot/storage/:pluginId/:collection
 * Delete a record from plugin storage
 */
router.delete('/storage/:pluginId/:collection', async (req, res) => {
  const { pluginId, collection } = req.params;
  const keyValues = req.query;

  try {
    const { prisma } = await import('../prisma');

    const key = JSON.stringify(keyValues);
    await prisma.pluginData.delete({
      where: {
        pluginId_collection_key: {
          pluginId,
          collection,
          key,
        },
      },
    });

    res.json({ success: true });
  } catch (error: any) {
    console.error('Delete plugin storage error:', error);
    res.status(500).json({ error: 'Failed to delete record' });
  }
});

/**
 * POST /bot/storage/:pluginId/:collection/query
 * Query multiple records from plugin storage
 */
router.post('/storage/:pluginId/:collection/query', async (req, res) => {
  const { pluginId, collection } = req.params;
  const { where, orderBy, limit, offset } = req.body;

  try {
    const { prisma } = await import('../prisma');

    // Get all records for this plugin/collection
    const records = await prisma.pluginData.findMany({
      where: {
        pluginId,
        collection,
      },
    });

    // Parse and filter in-memory (simple filtering for now)
    let results = records.map((r) => ({
      ...JSON.parse(r.key),
      ...JSON.parse(r.data),
    }));

    // Apply where filter
    if (where) {
      results = results.filter((item) => {
        for (const [key, value] of Object.entries(where)) {
          if (item[key] !== value) return false;
        }
        return true;
      });
    }

    // Apply orderBy
    if (orderBy) {
      const [[field, direction]] = Object.entries(orderBy);
      results.sort((a, b) => {
        const aVal = a[field];
        const bVal = b[field];
        if (aVal < bVal) return direction === 'asc' ? -1 : 1;
        if (aVal > bVal) return direction === 'asc' ? 1 : -1;
        return 0;
      });
    }

    // Apply pagination
    if (offset) results = results.slice(offset);
    if (limit) results = results.slice(0, limit);

    res.json(results);
  } catch (error: any) {
    console.error('Query plugin storage error:', error);
    res.status(500).json({ error: 'Failed to query records' });
  }
});

/**
 * POST /bot/storage/:pluginId/:collection/count
 * Count records in plugin storage
 */
router.post('/storage/:pluginId/:collection/count', async (req, res) => {
  const { pluginId, collection } = req.params;
  const { where } = req.body;

  try {
    const { prisma } = await import('../prisma');

    const records = await prisma.pluginData.findMany({
      where: {
        pluginId,
        collection,
      },
    });

    // Parse and filter in-memory
    let results = records.map((r) => ({
      ...JSON.parse(r.key),
      ...JSON.parse(r.data),
    }));

    if (where) {
      results = results.filter((item) => {
        for (const [key, value] of Object.entries(where)) {
          if (item[key] !== value) return false;
        }
        return true;
      });
    }

    res.json({ count: results.length });
  } catch (error: any) {
    console.error('Count plugin storage error:', error);
    res.status(500).json({ error: 'Failed to count records' });
  }
});

/**
 * Migrate all guild configs for a plugin to a new schema
 */
async function migrateGuildConfigs(pluginId: string, newSchemaJson: string) {
  try {
    const newSchema = JSON.parse(newSchemaJson);
    const { prisma } = await import('../prisma');

    // Get all guild configs for this plugin
    const guildConfigs = await prisma.guildPluginConfig.findMany({
      where: { pluginId },
    });

    if (guildConfigs.length === 0) return;

    console.log(`   🔄 Migrating ${guildConfigs.length} guild configs for ${pluginId}...`);

    for (const guildConfig of guildConfigs) {
      const existingConfig = JSON.parse(guildConfig.config);

      // Merge with new schema
      const { mergedConfig, changes } = mergeConfigWithNewSchema(existingConfig, newSchema);

      // Update if there were changes
      if (changes.added.length > 0 || changes.removed.length > 0) {
        await prisma.guildPluginConfig.update({
          where: { id: guildConfig.id },
          data: {
            config: JSON.stringify(mergedConfig),
          },
        });

        console.log(`      Guild ${guildConfig.guildId}:`, {
          added: changes.added,
          removed: changes.removed,
          kept: changes.kept.length,
        });
      }
    }
  } catch (error: any) {
    console.error(`Failed to migrate configs for ${pluginId}:`, error.message);
  }
}

export default router;
