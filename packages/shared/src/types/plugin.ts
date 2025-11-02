import { z } from 'zod';
import type { CommandInteraction, ClientEvents } from 'discord.js';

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
 * A command that can be registered by a plugin
 */
export interface PluginCommand {
  name: string;
  description: string;
  options?: CommandOption[];
  execute: (interaction: CommandInteraction, config: any, storage: PluginStorage) => Promise<void>;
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
 * { event: 'guildMemberAdd', execute: (config, member) => ... } |
 * { event: 'messageCreate', execute: (config, message) => ... } |
 * ...
 *
 * This ensures "type safety" between the 'event' string and
 * the 'execute' function's arguments.
 */
export type PluginEvent = {
  [K in keyof ClientEvents]: {
    event: K;
    once?: boolean;
    execute: (config: any, storage: PluginStorage, ...args: ClientEvents[K]) => Promise<void>;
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
  onLoad?: (config: any, storage: PluginStorage) => Promise<void>;
  onUnload?: (storage: PluginStorage) => Promise<void>;
  onConfigUpdate?: (newConfig: any, storage: PluginStorage) => Promise<void>;
}
