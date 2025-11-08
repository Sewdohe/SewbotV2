import { Plugin, z, PluginContext, PluginStorageSchema } from '@discord-bot-manager/shared';
import { Message, EmbedBuilder, GuildMember, TextChannel } from 'discord.js';

/**
 * Configuration schema for the moderation plugin
 */
const moderationConfigSchema = z.object({
  logChannelId: z
    .string()
    .optional()
    .describe('Channel ID for moderation logs')
    .meta({
      uiType: 'channel-select',
      label: 'Moderation Log Channel',
      helpText: 'Select a channel where moderation actions will be logged',
      nullable: true,
    }),

  warnThreshold: z
    .number()
    .min(1)
    .max(10)
    .default(3)
    .describe('Number of warnings before auto-action')
    .meta({
      uiType: 'number',
      label: 'Warning Threshold',
      helpText: 'Number of warnings a user can receive before automatic action is taken',
      min: 1,
      max: 10,
    }),

  autoActionType: z
    .enum(['kick', 'ban', 'none'])
    .default('kick')
    .describe('Automatic action to take when threshold is reached')
    .meta({
      uiType: 'select',
      label: 'Auto Action',
      helpText: 'What action to take when a user reaches the warning threshold',
    }),
});

type ModerationConfig = z.infer<typeof moderationConfigSchema>;

/**
 * Storage schema for moderation plugin
 */
const moderationStorageSchema: PluginStorageSchema = {
  warnings: {
    key: ['guildId', 'userId', 'warnId'],
    fields: {
      reason: 'string',
      moderatorId: 'string',
      timestamp: 'number',
    },
  },
  actions: {
    key: ['guildId', 'actionId'],
    fields: {
      userId: 'string',
      moderatorId: 'string',
      actionType: 'string', // 'warn', 'kick', 'ban'
      reason: 'string',
      timestamp: 'number',
    },
  },
};

/**
 * Log a moderation action to the configured channel
 */
async function logAction(
  message: Message,
  config: ModerationConfig,
  action: string,
  target: GuildMember,
  reason: string
): Promise<void> {
  if (!config.logChannelId) return;

  const channel = message.guild?.channels.cache.get(config.logChannelId);
  if (!channel || !channel.isTextBased()) return;

  const embed = new EmbedBuilder()
    .setColor(action === 'warn' ? 0xffa500 : action === 'kick' ? 0xff0000 : 0x000000)
    .setTitle(`Moderation Action: ${action.toUpperCase()}`)
    .addFields(
      { name: 'User', value: `${target.user.tag} (${target.id})`, inline: true },
      { name: 'Moderator', value: message.author.tag, inline: true },
      { name: 'Reason', value: reason || 'No reason provided' }
    )
    .setTimestamp();

  await channel.send({ embeds: [embed] });
}

/**
 * Generate a unique ID
 */
function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substring(7)}`;
}

/**
 * Moderation Plugin
 * Provides moderation commands (warn, kick, ban) with permission checks
 */
const moderationPlugin: Plugin = {
  metadata: {
    id: 'moderation',
    name: 'Moderation',
    version: '1.0.0',
    author: 'Sewdohe',
    description: 'Moderation tools including warnings, kicks, and bans. Requires Permissions plugin.',
    configSchema: moderationConfigSchema,
    dependencies: {
      required: ['permissions'],
    },
  },

  storage: moderationStorageSchema,

  events: [
    {
      event: 'messageCreate',
      execute: async (context: PluginContext, message: Message) => {
        if (message.author.bot || !message.guild || !message.content.startsWith('!')) return;

        const config = context.config as ModerationConfig;
        const storage = context.storage;

        const args = message.content.slice(1).trim().split(/\s+/);
        const command = args.shift()?.toLowerCase();

        // Get permissions API
        const permissionsAPI = context.plugins.requireAPI<any>('permissions');
        const PermissionLevel = permissionsAPI.PermissionLevel;

        // Get command executor as GuildMember
        const executor = message.member;
        if (!executor) return;

        try {
          switch (command) {
            case 'warn':
              await handleWarn(context, permissionsAPI, message, executor, config, storage, args, PermissionLevel);
              break;

            case 'warnings':
              await handleWarnings(context, permissionsAPI, message, executor, storage, args, PermissionLevel);
              break;

            case 'kick':
              await handleKick(context, permissionsAPI, message, executor, config, args, PermissionLevel);
              break;

            case 'ban':
              await handleBan(context, permissionsAPI, message, executor, config, args, PermissionLevel);
              break;
          }
        } catch (error: any) {
          console.error(`Moderation command error (${command}):`, error.message);
          await message.reply(`❌ An error occurred: ${error.message}`);
        }
      },
    },
  ],

  onLoad: async (context: PluginContext) => {
    console.log('✅ Moderation plugin loaded');
  },

  onUnload: async (context: PluginContext) => {
    console.log('❌ Moderation plugin unloaded');
  },
};

/**
 * Command: !warn @user [reason]
 */
async function handleWarn(
  context: PluginContext,
  permissionsAPI: any,
  message: Message,
  executor: GuildMember,
  config: ModerationConfig,
  storage: any,
  args: string[],
  PermissionLevel: any
): Promise<void> {
  // Check permissions
  if (!permissionsAPI.hasPermission(executor, PermissionLevel.MODERATOR, context)) {
    await message.reply('❌ You need moderator permissions to use this command.');
    return;
  }

  const target = message.mentions.members?.first();
  if (!target) {
    await message.reply('❌ Please mention a user to warn. Usage: `!warn @user [reason]`');
    return;
  }

  const reason = args.slice(1).join(' ') || 'No reason provided';

  // Store warning
  const warnId = generateId();
  const guildId = message.guild!.id;

  await storage.warnings.set(
    { guildId, userId: target.id, warnId },
    {
      reason,
      moderatorId: executor.id,
      timestamp: Date.now(),
    }
  );

  // Log action
  await storage.actions.set(
    { guildId, actionId: generateId() },
    {
      userId: target.id,
      moderatorId: executor.id,
      actionType: 'warn',
      reason,
      timestamp: Date.now(),
    }
  );

  // Count warnings
  const allWarnings = await storage.warnings.findMany({ where: { guildId, userId: target.id } });
  const warnCount = allWarnings.length;

  await message.reply(
    `⚠️ Warned ${target.user.tag}. Reason: ${reason}\n` +
      `This is warning ${warnCount}/${config.warnThreshold}.`
  );

  await logAction(message, config, 'warn', target, reason);

  // Check threshold
  if (warnCount >= config.warnThreshold && config.autoActionType !== 'none') {
    if (config.autoActionType === 'kick') {
      await target.kick(`Reached warning threshold (${warnCount} warnings)`);
      if (message.channel.isSendable()) {
        await message.channel.send(`🦶 ${target.user.tag} has been kicked for reaching the warning threshold.`);
      }
    } else if (config.autoActionType === 'ban') {
      await target.ban({ reason: `Reached warning threshold (${warnCount} warnings)` });
      if (message.channel.isSendable()) {
        await message.channel.send(`🔨 ${target.user.tag} has been banned for reaching the warning threshold.`);
      }
    }
  }
}

/**
 * Command: !warnings [@user]
 */
async function handleWarnings(
  context: PluginContext,
  permissionsAPI: any,
  message: Message,
  executor: GuildMember,
  storage: any,
  args: string[],
  PermissionLevel: any
): Promise<void> {
  // Check permissions
  if (!permissionsAPI.hasPermission(executor, PermissionLevel.MODERATOR, context)) {
    await message.reply('❌ You need moderator permissions to use this command.');
    return;
  }

  const target = message.mentions.members?.first() || executor;
  const guildId = message.guild!.id;

  const warnings = await storage.warnings.findMany({ where: { guildId, userId: target.id } });

  if (warnings.length === 0) {
    await message.reply(`📋 ${target.user.tag} has no warnings.`);
    return;
  }

  const embed = new EmbedBuilder()
    .setColor(0xffa500)
    .setTitle(`⚠️ Warnings for ${target.user.tag}`)
    .setDescription(`Total warnings: ${warnings.length}`)
    .setTimestamp();

  for (const warning of warnings.slice(0, 10)) {
    const mod = await message.guild!.members.fetch(warning.moderatorId);
    embed.addFields({
      name: `Warning from ${mod?.user.tag || 'Unknown'}`,
      value: `Reason: ${warning.reason}\n<t:${Math.floor(warning.timestamp / 1000)}:R>`,
    });
  }

  await message.reply({ embeds: [embed] });
}

/**
 * Command: !kick @user [reason]
 */
async function handleKick(
  context: PluginContext,
  permissionsAPI: any,
  message: Message,
  executor: GuildMember,
  config: ModerationConfig,
  args: string[],
  PermissionLevel: any
): Promise<void> {
  // Check permissions
  if (!permissionsAPI.hasPermission(executor, PermissionLevel.MODERATOR, context)) {
    await message.reply('❌ You need moderator permissions to use this command.');
    return;
  }

  const target = message.mentions.members?.first();
  if (!target) {
    await message.reply('❌ Please mention a user to kick. Usage: `!kick @user [reason]`');
    return;
  }

  const reason = args.slice(1).join(' ') || 'No reason provided';

  await target.kick(reason);
  await message.reply(`🦶 Kicked ${target.user.tag}. Reason: ${reason}`);

  await logAction(message, config, 'kick', target, reason);

  // Log action
  const guildId = message.guild!.id;
  const storage = context.storage;

  await storage.actions.set(
    { guildId, actionId: generateId() },
    {
      userId: target.id,
      moderatorId: executor.id,
      actionType: 'kick',
      reason,
      timestamp: Date.now(),
    }
  );
}

/**
 * Command: !ban @user [reason]
 */
async function handleBan(
  context: PluginContext,
  permissionsAPI: any,
  message: Message,
  executor: GuildMember,
  config: ModerationConfig,
  args: string[],
  PermissionLevel: any
): Promise<void> {
  // Check permissions
  if (!permissionsAPI.hasPermission(executor, PermissionLevel.ADMIN, context)) {
    await message.reply('❌ You need admin permissions to use this command.');
    return;
  }

  const target = message.mentions.members?.first();
  if (!target) {
    await message.reply('❌ Please mention a user to ban. Usage: `!ban @user [reason]`');
    return;
  }

  const reason = args.slice(1).join(' ') || 'No reason provided';

  await target.ban({ reason });
  await message.reply(`🔨 Banned ${target.user.tag}. Reason: ${reason}`);

  await logAction(message, config, 'ban', target, reason);

  // Log action
  const guildId = message.guild!.id;
  const storage = context.storage;

  await storage.actions.set(
    { guildId, actionId: generateId() },
    {
      userId: target.id,
      moderatorId: executor.id,
      actionType: 'ban',
      reason,
      timestamp: Date.now(),
    }
  );
}

export default moderationPlugin;
