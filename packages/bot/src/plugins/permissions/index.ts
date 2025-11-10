import { Plugin, z, PluginContext, PluginStorageSchema, PermissionLevel } from '@discord-bot-manager/shared';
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
      uiType: 'role-multi-select',
      label: 'Admin Roles',
      helpText: 'Select roles that should have admin permissions. Members with these roles can use admin commands.',
    }),

  moderatorRoles: z
    .array(z.string())
    .default([])
    .describe('Role IDs that have moderator permissions')
    .meta({
      uiType: 'role-multi-select',
      label: 'Moderator Roles',
      helpText: 'Select roles that should have moderator permissions. Members with these roles can use moderation commands.',
    }),
});

type PermissionsConfig = z.infer<typeof permissionsConfigSchema>;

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
