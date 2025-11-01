import { Client, ClientEvents, Collection } from 'discord.js';
import { Plugin, PluginMetadata } from '@discord-bot-manager/shared';
import { ApiClient } from '../api/ApiClient';
import path from 'path';
import fs from 'fs';

/**
 * Manages plugin loading, configuration, and lifecycle
 */
export class PluginManager {
  private plugins = new Map<string, Plugin>();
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
    const pluginsDir = path.join(__dirname, '../plugins');

    if (!fs.existsSync(pluginsDir)) {
      console.warn('Plugins directory not found');
      return;
    }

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

    // Call onLoad hook
    if (plugin.onLoad) {
      await plugin.onLoad(config);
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

    // Call onUnload hook
    if (plugin.onUnload) {
      await plugin.onUnload();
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

    // Call onConfigUpdate hook if enabled
    if (this.isPluginEnabled(guildId, pluginId) && plugin.onConfigUpdate) {
      await plugin.onConfigUpdate(newConfig);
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

      for (const event of plugin.events) {
        if (event.event === eventName) {
          try {
            // 3. USE A TYPE ASSERTION AS AN "ESCAPE HATCH"
            // We know this is type-safe because event.event === eventName,
            // so we tell TypeScript to skip the "too complex" check.
            const unsafeEvent = event as any;
            await unsafeEvent.execute(config, ...args);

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
