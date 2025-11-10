import {
  Plugin,
  z,
  PluginContext,
  PluginStorageSchema,
  PermissionLevel,
} from '@discord-bot-manager/shared';
import {
  Message,
  GuildMember,
  MessageReaction,
  User,
  EmbedBuilder,
  ChatInputCommandInteraction,
  ApplicationCommandOptionType,
} from 'discord.js';

/**
 * Configuration schema for the human verification plugin
 */
const verificationConfigSchema = z.object({
  enabled: z
    .boolean()
    .default(true)
    .describe('Enable verification system')
    .meta({
      uiType: 'checkbox',
      label: 'Enable Verification',
    }),

  verificationChannelId: z
    .string()
    .describe('Channel for verification')
    .meta({
      uiType: 'channel-select',
      label: 'Verification Channel',
      helpText: 'Channel where the verification message will be posted',
    }),

  verifiedRoleId: z
    .string()
    .describe('Role to assign after verification')
    .meta({
      uiType: 'role-select',
      label: 'Verified Role',
      helpText: 'Role given to users who complete verification',
    }),

  unverifiedRoleId: z
    .string()
    .optional()
    .describe('Role to remove after verification (optional)')
    .meta({
      uiType: 'role-select',
      label: 'Unverified Role (Optional)',
      helpText: 'Role removed when user verifies (leave empty to skip)',
      nullable: true,
    }),

  welcomeMessage: z
    .string()
    .default('Welcome {user}! You have been verified.')
    .describe('Message sent after verification. Use {user} for mention, {username} for name')
    .meta({
      uiType: 'text',
      label: 'Welcome Message',
      placeholder: 'Welcome {user}!',
    }),

  welcomeChannelId: z
    .string()
    .optional()
    .describe('Channel to send welcome message (optional)')
    .meta({
      uiType: 'channel-select',
      label: 'Welcome Channel (Optional)',
      helpText: 'Where to send the welcome message (leave empty for DM)',
      nullable: true,
    }),

  logChannelId: z
    .string()
    .optional()
    .describe('Channel for verification logs')
    .meta({
      uiType: 'channel-select',
      label: 'Log Channel (Optional)',
      helpText: 'Channel for logging verification events',
      nullable: true,
    }),

  reactionEmoji: z
    .string()
    .default('✅')
    .describe('Emoji users react with to verify')
    .meta({
      uiType: 'text',
      label: 'Reaction Emoji',
      helpText: 'The emoji users must react with (default: ✅)',
    }),

  verificationMessageText: z
    .string()
    .default('React with ✅ to verify and gain access to the server!')
    .describe('Text of the verification message')
    .meta({
      uiType: 'text',
      label: 'Verification Message',
    }),

  assignUnverifiedOnJoin: z
    .boolean()
    .default(false)
    .describe('Automatically assign unverified role when users join')
    .meta({
      uiType: 'checkbox',
      label: 'Auto-assign Unverified Role',
      helpText: 'Give new members the unverified role automatically',
    }),
});

type VerificationConfig = z.infer<typeof verificationConfigSchema>;

/**
 * Storage schema for verification plugin
 */
const verificationStorageSchema: PluginStorageSchema = {
  verificationMessage: {
    key: ['guildId'],
    fields: {
      messageId: 'string',
      channelId: 'string',
      createdAt: 'number',
    },
  },
  verifiedUsers: {
    key: ['guildId', 'userId'],
    fields: {
      verifiedAt: 'number',
      messageId: 'string',
    },
  },
};

/**
 * Create and post the verification message
 */
async function createVerificationMessage(
  context: PluginContext,
  guild: any
): Promise<{ messageId: string; channelId: string } | null> {
  const config = context.config as VerificationConfig;
  const storage = context.storage;
  const guildId = guild.id;

  try {
    const channel = await guild.channels.fetch(config.verificationChannelId);
    if (!channel || !channel.isTextBased()) {
      console.error('Verification channel not found or is not a text channel');
      return null;
    }

    const embed = new EmbedBuilder()
      .setColor(0x5865f2)
      .setTitle('🔐 Server Verification')
      .setDescription(config.verificationMessageText)
      .setFooter({ text: `React with ${config.reactionEmoji} to verify` })
      .setTimestamp();

    const message = await channel.send({ embeds: [embed] });

    // Add the reaction to the message
    await message.react(config.reactionEmoji);

    // Store in database
    await storage.verificationMessage.set(
      { guildId },
      {
        messageId: message.id,
        channelId: channel.id,
        createdAt: Date.now(),
      }
    );

    console.log(`✅ Created verification message for guild ${guildId}`);

    return { messageId: message.id, channelId: channel.id };
  } catch (error: any) {
    console.error('Failed to create verification message:', error.message);
    return null;
  }
}

/**
 * Replace placeholders in message templates
 */
function replacePlaceholders(template: string, user: User, member?: GuildMember): string {
  return template
    .replace(/{user}/g, user.toString())
    .replace(/{username}/g, user.username)
    .replace(/{tag}/g, user.tag)
    .replace(/{displayName}/g, member?.displayName || user.username);
}

/**
 * Send welcome message to user or channel
 */
async function sendWelcomeMessage(
  context: PluginContext,
  member: GuildMember
): Promise<void> {
  const config = context.config as VerificationConfig;

  try {
    const welcomeText = replacePlaceholders(config.welcomeMessage, member.user, member);

    if (config.welcomeChannelId) {
      // Send to channel
      const channel = await member.guild.channels.fetch(config.welcomeChannelId);
      if (channel && channel.isTextBased()) {
        await channel.send(welcomeText);
      }
    } else {
      // Send DM
      try {
        await member.send(welcomeText);
      } catch (error) {
        console.log(`Could not DM ${member.user.tag} - they may have DMs disabled`);
      }
    }
  } catch (error: any) {
    console.error('Failed to send welcome message:', error.message);
  }
}

/**
 * Log verification to log channel
 */
async function logVerification(
  context: PluginContext,
  member: GuildMember
): Promise<void> {
  const config = context.config as VerificationConfig;

  if (!config.logChannelId) return;

  try {
    const channel = await member.guild.channels.fetch(config.logChannelId);
    if (!channel || !channel.isTextBased()) return;

    const embed = new EmbedBuilder()
      .setColor(0x00ff00)
      .setTitle('✅ User Verified')
      .addFields(
        { name: 'User', value: `${member.user.tag} (${member.id})`, inline: true },
        { name: 'Account Created', value: `<t:${Math.floor(member.user.createdTimestamp / 1000)}:R>`, inline: true },
        { name: 'Joined Server', value: member.joinedAt ? `<t:${Math.floor(member.joinedTimestamp! / 1000)}:R>` : 'Unknown', inline: true }
      )
      .setThumbnail(member.user.displayAvatarURL())
      .setTimestamp();

    await channel.send({ embeds: [embed] });
  } catch (error: any) {
    console.error('Failed to log verification:', error.message);
  }
}

/**
 * Human Verification Plugin
 * Requires users to react to a message to gain access to the server
 */
const humanVerificationPlugin: Plugin = {
  metadata: {
    id: 'human-verification',
    name: 'Human Verification',
    version: '1.0.0',
    author: 'Sewdohe',
    description: 'Reaction-based verification system to prevent bots. Users must react to verify.',
    configSchema: verificationConfigSchema,
  },

  storage: verificationStorageSchema,

  commands: [
    {
      name: 'verify-setup',
      description: 'Create or recreate the verification message',
      permissions: {
        level: PermissionLevel.ADMIN,
      },
      execute: async (interaction: ChatInputCommandInteraction, context: PluginContext) => {
        await interaction.deferReply({ ephemeral: true });

        const guild = interaction.guild!;
        const result = await createVerificationMessage(context, guild);

        if (result) {
          await interaction.editReply(
            `✅ Verification message created in <#${result.channelId}>!`
          );
        } else {
          await interaction.editReply(
            '❌ Failed to create verification message. Check bot permissions and channel configuration.'
          );
        }
      },
    },
    {
      name: 'verify-status',
      description: 'View verification statistics',
      permissions: {
        level: PermissionLevel.MODERATOR,
      },
      execute: async (interaction: ChatInputCommandInteraction, context: PluginContext) => {
        const storage = context.storage;
        const guildId = interaction.guild!.id;

        const verifiedUsers = await storage.verifiedUsers.findMany({
          where: { guildId },
        });

        const verificationData = await storage.verificationMessage.get({ guildId });

        const embed = new EmbedBuilder()
          .setColor(0x5865f2)
          .setTitle('📊 Verification Statistics')
          .addFields(
            { name: 'Total Verified Users', value: verifiedUsers.length.toString(), inline: true },
            {
              name: 'Verification Message',
              value: verificationData
                ? `[Jump to message](https://discord.com/channels/${guildId}/${verificationData.channelId}/${verificationData.messageId})`
                : 'Not set up',
              inline: true,
            }
          )
          .setTimestamp();

        await interaction.reply({ embeds: [embed], ephemeral: true });
      },
    },
    {
      name: 'verify-user',
      description: 'Manually verify a user',
      permissions: {
        level: PermissionLevel.MODERATOR,
      },
      options: [
        {
          name: 'user',
          description: 'The user to verify',
          type: ApplicationCommandOptionType.User,
          required: true,
        },
      ],
      execute: async (interaction: ChatInputCommandInteraction, context: PluginContext) => {
        const config = context.config as VerificationConfig;
        const storage = context.storage;
        const guildId = interaction.guild!.id;

        const targetUser = interaction.options.getUser('user', true);
        const member = await interaction.guild!.members.fetch(targetUser.id);

        // Check if already verified
        const existing = await storage.verifiedUsers.get({ guildId, userId: targetUser.id });
        if (existing) {
          await interaction.reply({
            content: `${targetUser.username} is already verified!`,
            ephemeral: true,
          });
          return;
        }

        try {
          // Add verified role
          if (config.verifiedRoleId) {
            await member.roles.add(config.verifiedRoleId);
          }

          // Remove unverified role
          if (config.unverifiedRoleId) {
            await member.roles.remove(config.unverifiedRoleId);
          }

          // Store verification
          await storage.verifiedUsers.set(
            { guildId, userId: targetUser.id },
            { verifiedAt: Date.now(), messageId: 'manual' }
          );

          // Send welcome message
          await sendWelcomeMessage(context, member);

          // Log verification
          await logVerification(context, member);

          await interaction.reply({
            content: `✅ Manually verified ${targetUser.username}!`,
            ephemeral: true,
          });
        } catch (error: any) {
          await interaction.reply({
            content: `❌ Failed to verify user: ${error.message}`,
            ephemeral: true,
          });
        }
      },
    },
  ],

  events: [
    {
      event: 'messageReactionAdd',
      execute: async (context: PluginContext, reaction: MessageReaction, user: User) => {
        const config = context.config as VerificationConfig;

        if (!config.enabled) return;

        // Ignore bot reactions
        if (user.bot) return;

        // Fetch partial reaction if needed
        if (reaction.partial) {
          try {
            await reaction.fetch();
          } catch (error) {
            console.error('Failed to fetch reaction:', error);
            return;
          }
        }

        const storage = context.storage;
        const guildId = reaction.message.guild!.id;

        // Get verification message data
        const verificationData = await storage.verificationMessage.get({ guildId });
        if (!verificationData) return;

        // Check if this is the verification message
        if (reaction.message.id !== verificationData.messageId) return;

        // Check if the emoji matches
        if (reaction.emoji.name !== config.reactionEmoji) return;

        // Check if user is already verified
        const existing = await storage.verifiedUsers.get({ guildId, userId: user.id });
        if (existing) {
          // Already verified, remove their reaction
          try {
            await reaction.users.remove(user.id);
          } catch (error) {
            // Ignore error
          }
          return;
        }

        // Get member object
        const guild = reaction.message.guild;
        if (!guild) return;

        try {
          const member = await guild.members.fetch(user.id);

          // Add verified role
          if (config.verifiedRoleId) {
            await member.roles.add(config.verifiedRoleId);
          }

          // Remove unverified role
          if (config.unverifiedRoleId) {
            await member.roles.remove(config.unverifiedRoleId);
          }

          // Store verification
          await storage.verifiedUsers.set(
            { guildId, userId: user.id },
            { verifiedAt: Date.now(), messageId: verificationData.messageId }
          );

          // Send welcome message
          await sendWelcomeMessage(context, member);

          // Log verification
          await logVerification(context, member);

          console.log(`✅ Verified user: ${user.tag} in guild ${guildId}`);
        } catch (error: any) {
          console.error(`Failed to verify user ${user.tag}:`, error.message);
        }
      },
    },
    {
      event: 'guildMemberAdd',
      execute: async (context: PluginContext, member: GuildMember) => {
        const config = context.config as VerificationConfig;

        if (!config.enabled) return;
        if (!config.assignUnverifiedOnJoin) return;
        if (!config.unverifiedRoleId) return;

        try {
          await member.roles.add(config.unverifiedRoleId);
          console.log(`✅ Assigned unverified role to ${member.user.tag}`);
        } catch (error: any) {
          console.error(`Failed to assign unverified role to ${member.user.tag}:`, error.message);
        }
      },
    },
  ],

  onLoad: async (context: PluginContext) => {
    const config = context.config as VerificationConfig;
    const storage = context.storage;
    const guildId = context.guildId;

    console.log('✅ Human Verification plugin loaded');

    if (!config.enabled) {
      console.log('  ℹ️  Plugin is disabled');
      return;
    }

    // Check if verification message exists
    const verificationData = await storage.verificationMessage.get({ guildId });

    if (!verificationData) {
      console.log('  ℹ️  No verification message found. Use /verify-setup to create one.');
    } else {
      console.log(`  ✓ Verification message exists: ${verificationData.messageId}`);
    }
  },

  onUnload: async (context: PluginContext) => {
    console.log('❌ Human Verification plugin unloaded');
  },
};

export default humanVerificationPlugin;
