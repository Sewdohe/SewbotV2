import { Plugin, z, PluginContext, PluginStorageSchema, PermissionLevel } from '@discord-bot-manager/shared';
import { Message, EmbedBuilder, GuildMember, TextChannel, ChatInputCommandInteraction, ApplicationCommandOptionType } from 'discord.js';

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
async function logActionFromInteraction(
  interaction: ChatInputCommandInteraction,
  config: ModerationConfig,
  action: string,
  target: GuildMember,
  reason: string
): Promise<void> {
  if (!config.logChannelId) return;

  const channel = interaction.guild?.channels.cache.get(config.logChannelId);
  if (!channel || !channel.isTextBased()) return;

  const embed = new EmbedBuilder()
    .setColor(action === 'warn' ? 0xffa500 : action === 'kick' ? 0xff0000 : 0x000000)
    .setTitle(`Moderation Action: ${action.toUpperCase()}`)
    .addFields(
      { name: 'User', value: `${target.user.tag} (${target.id})`, inline: true },
      { name: 'Moderator', value: interaction.user.tag, inline: true },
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

  commands: [
    {
      name: 'warn',
      description: 'Warn a user',
      options: [
        {
          name: 'user',
          description: 'The user to warn',
          type: ApplicationCommandOptionType.User,
          required: true,
        },
        {
          name: 'reason',
          description: 'Reason for the warning',
          type: ApplicationCommandOptionType.String,
          required: false,
        },
      ],
      permissions: {
        level: PermissionLevel.MODERATOR,
      },
      execute: async (interaction: ChatInputCommandInteraction, context: PluginContext) => {
        const config = context.config as ModerationConfig;
        const storage = context.storage;
        const guildId = interaction.guild!.id;

        const targetUser = interaction.options.getUser('user', true);
        const target = await interaction.guild!.members.fetch(targetUser.id);
        const reason = interaction.options.getString('reason') || 'No reason provided';

        // Store warning
        const warnId = generateId();

        await storage.warnings.set(
          { guildId, userId: target.id, warnId },
          {
            reason,
            moderatorId: interaction.user.id,
            timestamp: Date.now(),
          }
        );

        // Log action
        await storage.actions.set(
          { guildId, actionId: generateId() },
          {
            userId: target.id,
            moderatorId: interaction.user.id,
            actionType: 'warn',
            reason,
            timestamp: Date.now(),
          }
        );

        // Count warnings
        const allWarnings = await storage.warnings.findMany({ where: { guildId, userId: target.id } });
        const warnCount = allWarnings.length;

        await interaction.reply(
          `⚠️ Warned ${target.user.tag}. Reason: ${reason}\n` +
            `This is warning ${warnCount}/${config.warnThreshold}.`
        );

        await logActionFromInteraction(interaction, config, 'warn', target, reason);

        // Check threshold
        if (warnCount >= config.warnThreshold && config.autoActionType !== 'none') {
          if (config.autoActionType === 'kick') {
            await target.kick(`Reached warning threshold (${warnCount} warnings)`);
            await interaction.followUp(`🦶 ${target.user.tag} has been kicked for reaching the warning threshold.`);
          } else if (config.autoActionType === 'ban') {
            await target.ban({ reason: `Reached warning threshold (${warnCount} warnings)` });
            await interaction.followUp(`🔨 ${target.user.tag} has been banned for reaching the warning threshold.`);
          }
        }
      },
    },
    {
      name: 'warnings',
      description: 'View warnings for a user',
      options: [
        {
          name: 'user',
          description: 'The user to check (defaults to yourself)',
          type: ApplicationCommandOptionType.User,
          required: false,
        },
      ],
      permissions: {
        level: PermissionLevel.MODERATOR,
      },
      execute: async (interaction: ChatInputCommandInteraction, context: PluginContext) => {
        const storage = context.storage;
        const guildId = interaction.guild!.id;

        const targetUser = interaction.options.getUser('user') || interaction.user;
        const target = await interaction.guild!.members.fetch(targetUser.id);

        const warnings = await storage.warnings.findMany({ where: { guildId, userId: target.id } });

        if (warnings.length === 0) {
          await interaction.reply(`📋 ${target.user.tag} has no warnings.`);
          return;
        }

        const embed = new EmbedBuilder()
          .setColor(0xffa500)
          .setTitle(`⚠️ Warnings for ${target.user.tag}`)
          .setDescription(`Total warnings: ${warnings.length}`)
          .setTimestamp();

        for (const warning of warnings.slice(0, 10)) {
          const mod = await interaction.guild!.members.fetch(warning.moderatorId);
          embed.addFields({
            name: `Warning from ${mod?.user.tag || 'Unknown'}`,
            value: `Reason: ${warning.reason}\n<t:${Math.floor(warning.timestamp / 1000)}:R>`,
          });
        }

        await interaction.reply({ embeds: [embed] });
      },
    },
    {
      name: 'kick',
      description: 'Kick a user from the server',
      options: [
        {
          name: 'user',
          description: 'The user to kick',
          type: ApplicationCommandOptionType.User,
          required: true,
        },
        {
          name: 'reason',
          description: 'Reason for the kick',
          type: ApplicationCommandOptionType.String,
          required: false,
        },
      ],
      permissions: {
        level: PermissionLevel.MODERATOR,
      },
      execute: async (interaction: ChatInputCommandInteraction, context: PluginContext) => {
        const config = context.config as ModerationConfig;
        const storage = context.storage;
        const guildId = interaction.guild!.id;

        const targetUser = interaction.options.getUser('user', true);
        const target = await interaction.guild!.members.fetch(targetUser.id);
        const reason = interaction.options.getString('reason') || 'No reason provided';

        await target.kick(reason);
        await interaction.reply(`🦶 Kicked ${target.user.tag}. Reason: ${reason}`);

        await logActionFromInteraction(interaction, config, 'kick', target, reason);

        // Log action
        await storage.actions.set(
          { guildId, actionId: generateId() },
          {
            userId: target.id,
            moderatorId: interaction.user.id,
            actionType: 'kick',
            reason,
            timestamp: Date.now(),
          }
        );
      },
    },
    {
      name: 'ban',
      description: 'Ban a user from the server',
      options: [
        {
          name: 'user',
          description: 'The user to ban',
          type: ApplicationCommandOptionType.User,
          required: true,
        },
        {
          name: 'reason',
          description: 'Reason for the ban',
          type: ApplicationCommandOptionType.String,
          required: false,
        },
      ],
      permissions: {
        level: PermissionLevel.ADMIN,
      },
      execute: async (interaction: ChatInputCommandInteraction, context: PluginContext) => {
        const config = context.config as ModerationConfig;
        const storage = context.storage;
        const guildId = interaction.guild!.id;

        const targetUser = interaction.options.getUser('user', true);
        const target = await interaction.guild!.members.fetch(targetUser.id);
        const reason = interaction.options.getString('reason') || 'No reason provided';

        await target.ban({ reason });
        await interaction.reply(`🔨 Banned ${target.user.tag}. Reason: ${reason}`);

        await logActionFromInteraction(interaction, config, 'ban', target, reason);

        // Log action
        await storage.actions.set(
          { guildId, actionId: generateId() },
          {
            userId: target.id,
            moderatorId: interaction.user.id,
            actionType: 'ban',
            reason,
            timestamp: Date.now(),
          }
        );
      },
    },
  ],

  events: [],

  onLoad: async (context: PluginContext) => {
    console.log('✅ Moderation plugin loaded');
  },

  onUnload: async (context: PluginContext) => {
    console.log('❌ Moderation plugin unloaded');
  },
};

export default moderationPlugin;
