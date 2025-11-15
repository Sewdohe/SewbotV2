import { z } from 'zod';
import type { CommandInteraction, ClientEvents, Client } from 'discord.js';

/**
 * Custom web component that can be rendered in the web panel
 */
export interface PluginWebComponent {
  /** Unique identifier for this component */
  id: string;

  /** Human-readable name */
  name: string;

  /** React component code as string */
  componentCode: string;

  /** Component props TypeScript interface as string (optional) */
  propsInterface?: string;

  /** Route path (e.g., 'leaderboard', 'shop') - creates /dashboard/[guildId]/plugins/[pluginId]/[componentId] */
  route?: string;

  /** Whether this is a custom config field */
  isConfigField?: boolean;

  /** Config field type name (if isConfigField) - matches configSchema field's uiType */
  fieldType?: string;
}

/**
 * Plugin metadata describing the plugin's identity and configuration
 */
export interface PluginMetadata {
  id: string;
  name: string;
  version: string;
  author: string;
  description: string;
  configSchema?: z.ZodObject<any>;
  /**
   * Plugin dependencies - other plugins that must be enabled
   */
  dependencies?: {
    /** Required plugins that must be enabled before this plugin can be enabled */
    required?: string[];
    /** Optional plugins that enhance this plugin's functionality if available */
    optional?: string[];
  };
  /**
   * Custom web components for this plugin
   * Can be full page routes or custom config field types
   */
  webComponents?: PluginWebComponent[];
}

/**
 * Plugin storage field types
 */
export type StorageFieldType = 'string' | 'number' | 'boolean' | 'date' | 'json';

/**
 * Plugin storage schema definition
 */
export interface PluginStorageSchema {
  [collectionName: string]: {
    key: string[]; // Composite key fields
    fields: Record<string, StorageFieldType>;
    indexes?: string[]; // Additional indexed fields
  };
}

/**
 * Plugin storage API provided to plugins
 */
export type PluginStorage<T extends PluginStorageSchema = any> = {
  [K in keyof T]: {
    get: (key: Partial<Record<T[K]['key'][number], any>>) => Promise<Record<string, any> | null>;
    set: (key: Partial<Record<T[K]['key'][number], any>>, data: Partial<Record<string, any>>) => Promise<void>;
    delete: (key: Partial<Record<T[K]['key'][number], any>>) => Promise<void>;
    findMany: (options?: {
      where?: Partial<Record<string, any>>;
      orderBy?: Record<string, 'asc' | 'desc'>;
      limit?: number;
      offset?: number;
    }) => Promise<Array<Record<string, any>>>;
    count: (where?: Partial<Record<string, any>>) => Promise<number>;
  };
};

/**
 * Plugin registry API for inter-plugin communication
 */
export interface PluginRegistry {
  /**
   * Check if a plugin is enabled for the current guild
   */
  isEnabled(pluginId: string): boolean;

  /**
   * Get a plugin's public API (returns null if not enabled or no API exported)
   */
  getAPI<T = any>(pluginId: string): T | null;

  /**
   * Get a plugin's public API (throws if not available)
   */
  requireAPI<T = any>(pluginId: string): T;
}

/**
 * Plugin context provided to plugin lifecycle hooks and event handlers
 * Contains config, storage, and access to other plugins
 */
export interface PluginContext {
  /** Current guild ID */
  guildId: string;

  /** This plugin's configuration for the guild */
  config: any;

  /** This plugin's storage API */
  storage: PluginStorage;

  /** Plugin registry for inter-plugin communication */
  plugins: PluginRegistry;

  /** Discord client instance for sending messages and accessing guilds */
  client: Client;
}

/**
 * Permission levels for command access control
 */
export enum PermissionLevel {
  USER = 0,
  MODERATOR = 1,
  ADMIN = 2,
  OWNER = 3,
}

/**
 * A command that can be registered by a plugin
 */
export interface PluginCommand {
  name: string;
  description: string;
  options?: CommandOption[];
  /** Optional permission level required to use this command */
  permissions?: {
    level: PermissionLevel;
  };
  execute: (interaction: CommandInteraction, context: PluginContext) => Promise<void>;
}

/**
 * Discord slash command option
 */
export interface CommandOption {
  name: string;
  description: string;
  type: number; // Discord.js ApplicationCommandOptionType
  required?: boolean;
  choices?: Array<{ name: string; value: string | number }>;
}

/**
 * An event handler that can be registered by a plugin.
 *
 * This is a "distributive mapped type". It iterates over every key
 * in `ClientEvents` (like 'guildMemberAdd', 'messageCreate', etc.)
 * and creates a specific object type for it.
 *
 * The result is a union of all possible event handlers, like:
 * { event: 'guildMemberAdd', execute: (context, member) => ... } |
 * { event: 'messageCreate', execute: (context, message) => ... } |
 * ...
 *
 * This ensures "type safety" between the 'event' string and
 * the 'execute' function's arguments.
 */
export type PluginEvent = {
  [K in keyof ClientEvents]: {
    event: K;
    once?: boolean;
    execute: (context: PluginContext, ...args: ClientEvents[K]) => Promise<void>;
  };
}[keyof ClientEvents];

/**
 * Main plugin interface that all plugins must implement
 */
export interface Plugin {
  metadata: PluginMetadata;
  storage?: PluginStorageSchema;
  commands?: PluginCommand[];
  events?: PluginEvent[];

  /**
   * Public API that other plugins can call
   * Access via context.plugins.getAPI('plugin-id')
   */
  api?: Record<string, (...args: any[]) => any>;

  /** Called when plugin is loaded/enabled for a guild */
  onLoad?: (context: PluginContext) => Promise<void>;

  /** Called when plugin is unloaded/disabled for a guild */
  onUnload?: (context: PluginContext) => Promise<void>;

  /** Called when plugin configuration is updated */
  onConfigUpdate?: (context: PluginContext) => Promise<void>;
}
