/**
 * Types of events that can be sent between bot and API
 */
export enum BotEventType {
  CONFIG_UPDATE = 'CONFIG_UPDATE',
  PLUGIN_RELOAD = 'PLUGIN_RELOAD',
  PLUGIN_INSTALL = 'PLUGIN_INSTALL',
  PLUGIN_UNINSTALL = 'PLUGIN_UNINSTALL',
  PLUGIN_ENABLE = 'PLUGIN_ENABLE',
  PLUGIN_DISABLE = 'PLUGIN_DISABLE',
  COMMAND_EXECUTE = 'COMMAND_EXECUTE',
  BOT_STATUS = 'BOT_STATUS',
  HEARTBEAT = 'HEARTBEAT',
}

/**
 * Base event structure
 */
export interface BotEvent<T = any> {
  id?: number;
  type: BotEventType;
  timestamp: number;
  guildId?: string;
  data: T;
}

/**
 * Event when a plugin's configuration is updated
 */
export interface ConfigUpdateEvent {
  pluginId: string;
  config: Record<string, any>;
}

/**
 * Event to reload a specific plugin
 */
export interface PluginReloadEvent {
  pluginId: string;
}

/**
 * Event to enable a plugin for a guild
 */
export interface PluginEnableEvent {
  pluginId: string;
}

/**
 * Event to disable a plugin for a guild
 */
export interface PluginDisableEvent {
  pluginId: string;
}

/**
 * Bot status update event
 */
export interface BotStatusEvent {
  status: 'online' | 'offline' | 'error';
  guilds: number;
  uptime: number;
  memoryUsage: number;
}
