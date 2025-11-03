import { Client, ClientEvents, Collection } from 'discord.js';
import { Plugin, PluginMetadata, parsePluginForRegistration, PluginStorage } from '@discord-bot-manager/shared';
import { ApiClient } from '../api/ApiClient';
import { createPluginStorage } from './PluginStorage';
import path from 'path';
import fs from 'fs';
import axios from 'axios';

/**
 * Manages plugin loading, configuration, and lifecycle
 */
export class PluginManager {
  private plugins = new Map<string, Plugin>();
  private pluginStorages = new Map<string, PluginStorage>(); // pluginId -> storage API
  private guildConfigs = new Map<string, Map<string, any>>(); // guildId -> pluginId -> config
  private guildEnabledPlugins = new Map<string, Set<string>>(); // guildId -> Set<pluginId>

  constructor(
    private client: Client,
    private apiClient: ApiClient
  ) {
    this.setupApiListeners();
  }

  /**
   * Load all plugins from the plugins directory
   */
  async loadAllPlugins(): Promise<void> {
    // Use process.cwd() instead of __dirname because Bun bundles hardcode __dirname
    // process.cwd() when running from packages/bot
    const potentialPaths = [
      path.join(process.cwd(), 'src/plugins'), // Running from packages/bot
      path.join(__dirname, '../plugins'), // Dev mode fallback
    ];

    console.log('🔍 Searching for plugins directory...');
    console.log('   process.cwd():', process.cwd());
    potentialPaths.forEach(p => {
      console.log(`   Checking: ${p} - ${fs.existsSync(p) ? '✅ EXISTS' : '❌ NOT FOUND'}`);
    });

    const pluginsDir = potentialPaths.find(p => fs.existsSync(p));

    if (!pluginsDir) {
      console.warn('❌ Plugins directory not found');
      console.warn('   Tried paths:', potentialPaths);
      return;
    }

    console.log('✅ Found plugins directory:', pluginsDir);

    const pluginDirs = fs.readdirSync(pluginsDir).filter((file) => {
      const stat = fs.statSync(path.join(pluginsDir, file));
      return stat.isDirectory();
    });

    console.log(`📦 Loading ${pluginDirs.length} plugins...`);

    for (const pluginDir of pluginDirs) {
      try {
        await this.loadPlugin(path.join(pluginsDir, pluginDir));
      } catch (error: any) {
        console.error(`Failed to load plugin ${pluginDir}:`, error.message);
      }
    }

    console.log(`✅ Loaded ${this.plugins.size} plugins successfully`);
  }

  /**
   * Load a specific plugin from a directory
   */
  async loadPlugin(pluginPath: string): Promise<void> {
    // Dynamic import
    const pluginModule = await import(pluginPath);
    const plugin: Plugin = pluginModule.default;

    // Validate plugin structure
    this.validatePlugin(plugin);

    // Store plugin
    this.plugins.set(plugin.metadata.id, plugin);

    // Create storage API if plugin defines storage schema
    if (plugin.storage) {
      const storage = createPluginStorage(plugin.metadata.id, plugin.storage);
      this.pluginStorages.set(plugin.metadata.id, storage);
    }

    console.log(`  ✓ Loaded plugin: ${plugin.metadata.name} v${plugin.metadata.version}`);
  }

  /**
   * Enable a plugin for a specific guild
   */
  async enablePluginForGuild(guildId: string, pluginId: string, config: any): Promise<void> {
    const plugin = this.plugins.get(pluginId);
    if (!plugin) {
      throw new Error(`Plugin ${pluginId} not found`);
    }

    // Store config
    if (!this.guildConfigs.has(guildId)) {
      this.guildConfigs.set(guildId, new Map());
    }
    this.guildConfigs.get(guildId)!.set(pluginId, config);

    // Mark as enabled
    if (!this.guildEnabledPlugins.has(guildId)) {
      this.guildEnabledPlugins.set(guildId, new Set());
    }
    this.guildEnabledPlugins.get(guildId)!.add(pluginId);

    // Call onLoad hook with storage
    if (plugin.onLoad) {
      const storage = this.pluginStorages.get(pluginId) || ({} as PluginStorage);
      await plugin.onLoad(config, storage);
    }

    console.log(`✅ Enabled plugin ${pluginId} for guild ${guildId}`);
  }

  /**
   * Disable a plugin for a specific guild
   */
  async disablePluginForGuild(guildId: string, pluginId: string): Promise<void> {
    const plugin = this.plugins.get(pluginId);
    if (!plugin) {
      throw new Error(`Plugin ${pluginId} not found`);
    }

    // Remove from enabled set
    this.guildEnabledPlugins.get(guildId)?.delete(pluginId);

    // Call onUnload hook with storage
    if (plugin.onUnload) {
      const storage = this.pluginStorages.get(pluginId) || ({} as PluginStorage);
      await plugin.onUnload(storage);
    }

    console.log(`❌ Disabled plugin ${pluginId} for guild ${guildId}`);
  }

  /**
   * Update plugin configuration for a guild
   */
  async updatePluginConfig(guildId: string, pluginId: string, newConfig: any): Promise<void> {
    const plugin = this.plugins.get(pluginId);
    if (!plugin) {
      throw new Error(`Plugin ${pluginId} not found`);
    }

    // Update config
    if (!this.guildConfigs.has(guildId)) {
      this.guildConfigs.set(guildId, new Map());
    }
    this.guildConfigs.get(guildId)!.set(pluginId, newConfig);

    // Call onConfigUpdate hook if enabled, with storage
    if (this.isPluginEnabled(guildId, pluginId) && plugin.onConfigUpdate) {
      const storage = this.pluginStorages.get(pluginId) || ({} as PluginStorage);
      await plugin.onConfigUpdate(newConfig, storage);
    }

    console.log(`🔄 Updated config for plugin ${pluginId} in guild ${guildId}`);
  }

  /**
   * Execute plugin events for a guild
   */
async executePluginEvents<K extends keyof ClientEvents>(
    guildId: string,
    eventName: K,
    ...args: ClientEvents[K]
  ): Promise<void> {
    const enabledPlugins = this.guildEnabledPlugins.get(guildId);
    if (!enabledPlugins) return;

    for (const pluginId of enabledPlugins) {
      const plugin = this.plugins.get(pluginId);
      if (!plugin || !plugin.events) continue;

      const config = this.getPluginConfig(guildId, pluginId);
      const storage = this.pluginStorages.get(pluginId) || ({} as PluginStorage);

      for (const event of plugin.events) {
        if (event.event === eventName) {
          try {
            // 3. USE A TYPE ASSERTION AS AN "ESCAPE HATCH"
            // We know this is type-safe because event.event === eventName,
            // so we tell TypeScript to skip the "too complex" check.
            const unsafeEvent = event as any;
            await unsafeEvent.execute(config, storage, ...args);

          } catch (error: any) {
            console.error(`Error executing ${eventName} for plugin ${pluginId}:`, error.message);
          }
        }
      }
    }
  }

  /**
   * Get plugin configuration for a guild
   */
  getPluginConfig(guildId: string, pluginId: string): any {
    return this.guildConfigs.get(guildId)?.get(pluginId) || {};
  }

  /**
   * Check if a plugin is enabled for a guild
   */
  isPluginEnabled(guildId: string, pluginId: string): boolean {
    return this.guildEnabledPlugins.get(guildId)?.has(pluginId) || false;
  }

  /**
   * Get all loaded plugins
   */
  getPlugins(): PluginMetadata[] {
    return Array.from(this.plugins.values()).map((p) => p.metadata);
  }

  /**
   * Fetch and enable all plugins that are enabled for guilds
   * Called during bot startup to restore plugin states
   */
  async syncPluginStatesFromApi(): Promise<void> {
    try {
      console.log('📥 Syncing plugin states from API...');

      for (const [guildId] of this.client.guilds.cache) {
        const response = await axios.get(
          `${process.env.API_URL}/bot/guilds/${guildId}/plugins`,
          {
            headers: {
              Authorization: `Bearer ${process.env.API_KEY}`,
            },
          }
        );

        const configs = response.data;

        for (const config of configs) {
          if (config.enabled) {
            try {
              const parsedConfig = JSON.parse(config.config);
              await this.enablePluginForGuild(guildId, config.pluginId, parsedConfig);
            } catch (error: any) {
              console.error(`Failed to enable ${config.pluginId} for guild ${guildId}:`, error.message);
            }
          }
        }
      }

      console.log('✅ Plugin states synced');
    } catch (error: any) {
      console.error('Failed to sync plugin states:', error.message);
    }
  }

  /**
   * Register all loaded plugins with the API
   * Called during bot startup to auto-sync plugins to database
   */
  async registerPluginsWithApi(): Promise<void> {
    if (this.plugins.size === 0) {
      console.warn('No plugins loaded to register');
      return;
    }

    try {
      console.log(`📝 Registering ${this.plugins.size} plugins with API...`);

      // Convert all loaded plugins to registration format
      const pluginData = Array.from(this.plugins.values()).map((plugin) =>
        parsePluginForRegistration(plugin)
      );

      // Call API registration endpoint
      const response = await axios.post(
        `${process.env.API_URL}/bot/plugins/register`,
        { plugins: pluginData },
        {
          headers: {
            Authorization: `Bearer ${process.env.API_KEY}`,
            'Content-Type': 'application/json',
          },
        }
      );

      const results = response.data;

      if (results.created.length > 0) {
        console.log(`   ✅ Registered ${results.created.length} new plugins`);
      }
      if (results.updated.length > 0) {
        console.log(`   🔄 Updated ${results.updated.length} existing plugins`);
      }
      if (results.errors.length > 0) {
        console.error(`   ❌ Failed to register ${results.errors.length} plugins:`, results.errors);
      }
    } catch (error: any) {
      console.error('Failed to register plugins with API:', error.message);
      console.warn('⚠️  Plugins may not appear in web dashboard until next restart');
    }
  }

  /**
   * Validate plugin structure
   */
  private validatePlugin(plugin: Plugin): void {
    if (!plugin.metadata) {
      throw new Error('Plugin missing metadata');
    }

    const required = ['id', 'name', 'version', 'author', 'description'];
    for (const field of required) {
      if (!(field in plugin.metadata)) {
        throw new Error(`Plugin metadata missing field: ${field}`);
      }
    }
  }

  /**
   * Set up API event listeners
   */
  private setupApiListeners(): void {
    // ⬇️ ADD THIS LINE ⬇️
    this.apiClient.on('configUpdate', async (data: any, guildId?: string) => {
      console.log(`[DEBUG] Received 'configUpdate' event:`, { data, guildId });

      if (!guildId) return;
      try {
        await this.updatePluginConfig(guildId, data.pluginId, data.config);
      } catch (error: any) {
        console.error('Failed to update config:', error.message);
      }
    });

    this.apiClient.on('pluginEnable', async (data: any, guildId?: string) => {
      // ⬇️ ADD THIS LINE ⬇️
      console.log(`[DEBUG] Received 'pluginEnable' event:`, { data, guildId });
      if (!guildId) return;
      try {
        await this.enablePluginForGuild(guildId, data.pluginId, data.config);
      } catch (error: any) {
        console.error('Failed to enable plugin:', error.message);
      }
    });

    this.apiClient.on('pluginDisable', async (data: any, guildId?: string) => {
      // ⬇️ ADD THIS LINE ⬇️
      console.log(`[DEBUG] Received 'pluginDisable' event:`, { data, guildId });
      if (!guildId) return;
      try {
        await this.disablePluginForGuild(guildId, data.pluginId);
      } catch (error: any) {
        console.error('Failed to disable plugin:', error.message);
      }
    });
  }
}
