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
 * A command that can be registered by a plugin
 */
export interface PluginCommand {
  name: string;
  description: string;
  options?: CommandOption[];
  execute: (interaction: CommandInteraction, config: any) => Promise<void>;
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
 * An event handler that can be registered by a plugin
 */
// export interface PluginEvent<K extends keyof ClientEvents = keyof ClientEvents> {
//   event: K;
//   once?: boolean;
//   execute: (config: any, ...args: ClientEvents[K]) => Promise<void>;
// }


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
    execute: (config: any, ...args: ClientEvents[K]) => Promise<void>;
  };
}[keyof ClientEvents];

/**
 * Main plugin interface that all plugins must implement
 */
export interface Plugin {
  metadata: PluginMetadata;
  commands?: PluginCommand[];
  events?: PluginEvent[];
  onLoad?: (config: any) => Promise<void>;
  onUnload?: () => Promise<void>;
  onConfigUpdate?: (newConfig: any) => Promise<void>;
}
