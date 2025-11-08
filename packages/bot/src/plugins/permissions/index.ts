import { Plugin, z, PluginContext, PluginStorageSchema } from '@discord-bot-manager/shared';
import { GuildMember } from 'discord.js';

/**
 * Configuration schema for the permissions plugin
 */
const permissionsConfigSchema = z.object({
  adminRoles: z
    .array(z.string())
    .default([])
    .describe('Role IDs that have admin permissions')
    .meta({
      uiType: 'text',
      label: 'Admin Role IDs (comma-separated)',
      helpText: 'Enter role IDs separated by commas. Members with these roles will have admin permissions.',
    }),

  moderatorRoles: z
    .array(z.string())
    .default([])
    .describe('Role IDs that have moderator permissions')
    .meta({
      uiType: 'text',
      label: 'Moderator Role IDs (comma-separated)',
      helpText: 'Enter role IDs separated by commas. Members with these roles will have moderator permissions.',
    }),
});

type PermissionsConfig = z.infer<typeof permissionsConfigSchema>;

/**
 * Permission levels
 */
export enum PermissionLevel {
  USER = 0,
  MODERATOR = 1,
  ADMIN = 2,
  OWNER = 3,
}

/**
 * Check if a member has a specific permission level
 */
function hasPermission(
  member: GuildMember,
  requiredLevel: PermissionLevel,
  config: PermissionsConfig
): boolean {
  // Server owner always has all permissions
  if (member.guild.ownerId === member.id) {
    return true;
  }

  // Check admin roles
  if (requiredLevel <= PermissionLevel.ADMIN) {
    const hasAdminRole = member.roles.cache.some((role) => config.adminRoles.includes(role.id));
    if (hasAdminRole) return true;
  }

  // Check moderator roles
  if (requiredLevel <= PermissionLevel.MODERATOR) {
    const hasModRole = member.roles.cache.some((role) => config.moderatorRoles.includes(role.id));
    if (hasModRole) return true;
  }

  return false;
}

/**
 * Get a member's permission level
 */
function getPermissionLevel(member: GuildMember, config: PermissionsConfig): PermissionLevel {
  if (member.guild.ownerId === member.id) {
    return PermissionLevel.OWNER;
  }

  const hasAdminRole = member.roles.cache.some((role) => config.adminRoles.includes(role.id));
  if (hasAdminRole) {
    return PermissionLevel.ADMIN;
  }

  const hasModRole = member.roles.cache.some((role) => config.moderatorRoles.includes(role.id));
  if (hasModRole) {
    return PermissionLevel.MODERATOR;
  }

  return PermissionLevel.USER;
}

/**
 * Permissions Plugin
 * Provides role-based permission checking for other plugins
 */
const permissionsPlugin: Plugin = {
  metadata: {
    id: 'permissions',
    name: 'Permissions',
    version: '1.0.0',
    author: 'Sewdohe',
    description: 'Role-based permission system for other plugins. Allows you to define admin and moderator roles.',
    configSchema: permissionsConfigSchema,
  },

  /**
   * Public API for other plugins to check permissions
   */
  api: {
    /**
     * Check if a member has a specific permission level
     */
    hasPermission: (member: GuildMember, requiredLevel: PermissionLevel, context: PluginContext): boolean => {
      const config = context.config as PermissionsConfig;
      return hasPermission(member, requiredLevel, config);
    },

    /**
     * Get a member's current permission level
     */
    getPermissionLevel: (member: GuildMember, context: PluginContext): PermissionLevel => {
      const config = context.config as PermissionsConfig;
      return getPermissionLevel(member, config);
    },

    /**
     * Export permission levels for other plugins to use
     */
    PermissionLevel,
  },

  onLoad: async (context: PluginContext) => {
    console.log('✅ Permissions plugin loaded');
  },

  onUnload: async (context: PluginContext) => {
    console.log('❌ Permissions plugin unloaded');
  },
};

export default permissionsPlugin;
