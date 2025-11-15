import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { prisma } from '../prisma';
import { parseZodSchema } from '@discord-bot-manager/shared';
import { z } from 'zod';
import { createBotEvent } from '../services/events';
import { BotEventType } from '@discord-bot-manager/shared';

const router = Router();

// All routes require authentication
router.use(requireAuth);

/**
 * GET /plugins
 * Get all available plugins
 */
router.get('/', async (req, res) => {
  try {
    const plugins = await prisma.plugin.findMany({
      select: {
        id: true,
        name: true,
        description: true,
        version: true,
        author: true,
      },
    });

    res.json(plugins);
  } catch (error) {
    console.error('Get plugins error:', error);
    res.status(500).json({ error: 'Failed to fetch plugins' });
  }
});

/**
 * GET /plugins/:guildId
 * Get all plugins for a guild with their configs
 */
router.get('/:guildId', async (req, res) => {
  const { guildId } = req.params;

  try {
    // Get all plugins
    const plugins = await prisma.plugin.findMany();

    // Get guild plugin configs
    const guildConfigs = await prisma.guildPluginConfig.findMany({
      where: { guildId },
    });

    const configMap = new Map(guildConfigs.map((c) => [c.pluginId, c]));

    // Merge plugin info with guild config
    const pluginsWithConfig = plugins.map((plugin) => {
      const guildConfig = configMap.get(plugin.id);
      const dependencies = JSON.parse(plugin.dependencies || '{}');
      const webComponents = JSON.parse(plugin.webComponents || '[]');

      return {
        id: plugin.id,
        name: plugin.name,
        description: plugin.description,
        version: plugin.version,
        author: plugin.author,
        enabled: guildConfig?.enabled || false,
        config: guildConfig ? JSON.parse(guildConfig.config) : {},
        dependencies,
        webComponents,
      };
    });

    res.json(pluginsWithConfig);
  } catch (error) {
    console.error('Get guild plugins error:', error);
    res.status(500).json({ error: 'Failed to fetch guild plugins' });
  }
});

/**
 * GET /plugins/:guildId/:pluginId
 * Get specific plugin with parsed schema
 */
router.get('/:guildId/:pluginId', async (req, res) => {
  const { guildId, pluginId } = req.params;

  try {
    const plugin = await prisma.plugin.findUnique({
      where: { id: pluginId },
    });

    if (!plugin) {
      return res.status(404).json({ error: 'Plugin not found' });
    }

    // Get guild config
    const guildConfig = await prisma.guildPluginConfig.findUnique({
      where: {
        guildId_pluginId: { guildId, pluginId },
      },
    });

    // Parse the stored schema (it's already in the format the UI expects)
    const schema = JSON.parse(plugin.configSchema);
    const webComponents = JSON.parse(plugin.webComponents || '[]');

    res.json({
      plugin: {
        id: plugin.id,
        name: plugin.name,
        description: plugin.description,
        version: plugin.version,
        author: plugin.author,
        webComponents,
      },
      schema,
      enabled: guildConfig?.enabled || false,
      currentConfig: guildConfig ? JSON.parse(guildConfig.config) : {},
    });
  } catch (error) {
    console.error('Get plugin error:', error);
    res.status(500).json({ error: 'Failed to fetch plugin' });
  }
});

/**
 * PATCH /plugins/:guildId/:pluginId/config
 * Update plugin configuration for a guild
 */
router.patch('/:guildId/:pluginId/config', async (req, res) => {
  const { guildId, pluginId } = req.params;
  const newConfig = req.body;

  try {
    const plugin = await prisma.plugin.findUnique({
      where: { id: pluginId },
    });

    if (!plugin) {
      return res.status(404).json({ error: 'Plugin not found' });
    }

    // Update or create guild plugin config
    const guildConfig = await prisma.guildPluginConfig.upsert({
      where: {
        guildId_pluginId: { guildId, pluginId },
      },
      update: {
        config: JSON.stringify(newConfig),
      },
      create: {
        guildId,
        pluginId,
        enabled: false,
        config: JSON.stringify(newConfig),
      },
    });

    // Create bot event to notify bot of config change
    if (guildConfig.enabled) {
      await createBotEvent({
        type: BotEventType.CONFIG_UPDATE,
        guildId,
        data: {
          pluginId,
          config: newConfig,
        },
      });
    }

    res.json({
      success: true,
      config: JSON.parse(guildConfig.config),
    });
  } catch (error) {
    console.error('Update config error:', error);
    res.status(500).json({ error: 'Failed to update config' });
  }
});

/**
 * POST /plugins/:guildId/:pluginId/enable
 * Enable a plugin for a guild
 */
router.post('/:guildId/:pluginId/enable', async (req, res) => {
  // console.log(`[API] HIT: POST /plugins/${req.params.guildId}/${req.params.pluginId}/enable`);
  const { guildId, pluginId } = req.params;

  try {
    // Get plugin schema to extract default values
    const plugin = await prisma.plugin.findUnique({
      where: { id: pluginId },
    });

    if (!plugin) {
      return res.status(404).json({ error: 'Plugin not found' });
    }

    // Check dependencies
    const dependencies = JSON.parse(plugin.dependencies || '{}');
    const requiredDeps = dependencies.required || [];

    if (requiredDeps.length > 0) {
      // Get all enabled plugins for this guild
      const enabledConfigs = await prisma.guildPluginConfig.findMany({
        where: {
          guildId,
          enabled: true,
        },
      });

      const enabledPluginIds = new Set(enabledConfigs.map((c) => c.pluginId));

      // Check if all required dependencies are enabled
      const missingDeps = requiredDeps.filter((depId: string) => !enabledPluginIds.has(depId));

      if (missingDeps.length > 0) {
        // Fetch plugin names for better error message
        const missingPlugins = await prisma.plugin.findMany({
          where: {
            id: { in: missingDeps },
          },
          select: {
            id: true,
            name: true,
          },
        });

        const pluginNames = missingPlugins.map((p) => p.name).join(', ');

        return res.status(400).json({
          error: `Cannot enable ${plugin.name}: missing required plugins: ${pluginNames}`,
          missingDependencies: missingDeps,
        });
      }
    }

    // Parse schema and extract default values
    const schema = JSON.parse(plugin.configSchema);
    const defaultConfig: Record<string, any> = {};

    if (schema.fields) {
      for (const field of schema.fields) {
        if (field.defaultValue !== undefined && field.defaultValue !== '') {
          defaultConfig[field.key] = field.defaultValue;
        }
      }
    }

    const guildConfig = await prisma.guildPluginConfig.upsert({
      where: {
        guildId_pluginId: { guildId, pluginId },
      },
      update: {
        enabled: true,
      },
      create: {
        guildId,
        pluginId,
        enabled: true,
        config: JSON.stringify(defaultConfig),
      },
    });

    // Notify bot
    await createBotEvent({
      type: BotEventType.PLUGIN_ENABLE,
      guildId,
      data: {
        pluginId,
        config: JSON.parse(guildConfig.config),
      },
    });

    res.json({ success: true, enabled: true });
  } catch (error) {
    console.error('Enable plugin error:', error);
    res.status(500).json({ error: 'Failed to enable plugin' });
  }
});

/**
 * POST /plugins/:guildId/:pluginId/disable
 * Disable a plugin for a guild
 */
router.post('/:guildId/:pluginId/disable', async (req, res) => {
  const { guildId, pluginId } = req.params;

  try {
    const plugin = await prisma.plugin.findUnique({
      where: { id: pluginId },
    });

    if (!plugin) {
      return res.status(404).json({ error: 'Plugin not found' });
    }

    // Check if any enabled plugins depend on this one
    const enabledConfigs = await prisma.guildPluginConfig.findMany({
      where: {
        guildId,
        enabled: true,
      },
      include: {
        plugin: true,
      },
    });

    const dependents: string[] = [];

    for (const config of enabledConfigs) {
      const deps = JSON.parse(config.plugin.dependencies || '{}');
      const requiredDeps = deps.required || [];

      if (requiredDeps.includes(pluginId)) {
        dependents.push(config.plugin.name);
      }
    }

    if (dependents.length > 0) {
      const dependentNames = dependents.join(', ');
      return res.status(400).json({
        error: `Cannot disable ${plugin.name}: required by ${dependentNames}`,
        dependents,
      });
    }

    await prisma.guildPluginConfig.update({
      where: {
        guildId_pluginId: { guildId, pluginId },
      },
      data: {
        enabled: false,
      },
    });

    // Notify bot
    await createBotEvent({
      type: BotEventType.PLUGIN_DISABLE,
      guildId,
      data: { pluginId },
    });

    res.json({ success: true, enabled: false });
  } catch (error) {
    console.error('Disable plugin error:', error);
    res.status(500).json({ error: 'Failed to disable plugin' });
  }
});

export default router;
