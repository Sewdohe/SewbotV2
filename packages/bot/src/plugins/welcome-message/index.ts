import { Plugin, z, PluginContext } from '@discord-bot-manager/shared';
import { GuildMember, TextChannel, EmbedBuilder } from 'discord.js';

/**
 * Configuration schema for the welcome message plugin
 * Uses Zod with .meta() extension for UI metadata
 */
const welcomeConfigSchema = z.object({
  enabled: z
    .boolean()
    .default(true)
    .describe('Enable welcome messages')
    .meta({
      uiType: 'checkbox',
      label: 'Enable Welcome Messages',
      helpText: 'Toggle to enable or disable welcome messages for new members',
    }),

  channelId: z
    .string()
    .describe('Channel to send welcome messages')
    .meta({
      uiType: 'channel-select',
      label: 'Welcome Channel',
      helpText: 'Select the channel where welcome messages will be sent',
    }),

  message: z
    .string()
    .default('Welcome {user} to {server}!')
    .describe('Welcome message text. Use {user} for mention, {server} for server name, {username} for username')
    .meta({
      uiType: 'textarea',
      label: 'Welcome Message',
      placeholder: 'Welcome {user} to {server}!',
      helpText: 'Use {user} for mention, {server} for server name, {username} for username',
      rows: 3,
    }),

  useEmbed: z
    .boolean()
    .default(true)
    .describe('Send as embed instead of plain text')
    .meta({
      uiType: 'checkbox',
      label: 'Use Embed',
      helpText: 'Send the welcome message as a rich embed with colors and formatting',
    }),

  embedColor: z
    .string()
    .regex(/^#[0-9A-F]{6}$/i)
    .default('#5865F2')
    .describe('Embed color in hex format (e.g., #5865F2)')
    .meta({
      uiType: 'color-picker',
      label: 'Embed Color',
      helpText: 'Choose the color for the embed border',
    }),

  includeAvatar: z
    .boolean()
    .default(true)
    .describe('Show user avatar in embed')
    .meta({
      uiType: 'checkbox',
      label: 'Show Avatar',
      helpText: 'Display the new member\'s avatar in the embed',
      showIf: {
        field: 'useEmbed',
        equals: true,
      },
    }),

  pingRole: z
    .string()
    .optional()
    .describe('Role ID to ping when someone joins (optional)')
    .meta({
      uiType: 'role-select',
      label: 'Ping Role (Optional)',
      helpText: 'Select a role to ping when a new member joins (leave empty for no ping)',
      nullable: true,
    }),
});

type WelcomeConfig = z.infer<typeof welcomeConfigSchema>;

/**
 * Welcome Message Plugin
 * Sends customizable welcome messages when users join the server
 */
const welcomePlugin: Plugin = {
  metadata: {
    id: 'welcome-message',
    name: 'Welcome Message',
    version: '1.0.0',
    author: 'Sewdohe',
    description: 'Sends a customizable welcome message when users join your server',
    configSchema: welcomeConfigSchema,
  },

  events: [
    {
      event: 'guildMemberAdd',
      execute: async (context: PluginContext, member: GuildMember) => {
        const config = context.config as WelcomeConfig;

        // Check if plugin is enabled
        if (!config.enabled) return;

        // Validate channel
        if (!config.channelId) {
          console.warn('Welcome plugin: No channel configured');
          return;
        }

        try {
          const channel = member.guild.channels.cache.get(config.channelId);

          if (!channel || !channel.isTextBased()) {
            console.warn(`Welcome plugin: Invalid channel ${config.channelId}`);
            return;
          }

          // Format message
          let message = config.message
            .replace(/{user}/g, member.toString())
            .replace(/{username}/g, member.user.username)
            .replace(/{server}/g, member.guild.name);

          // Add role ping if configured
          if (config.pingRole) {
            message = `<@&${config.pingRole}> ${message}`;
          }

          // Send message
          if (config.useEmbed) {
            const embed = new EmbedBuilder()
              .setDescription(message)
              .setColor(parseInt(config.embedColor.replace('#', ''), 16))
              .setTimestamp();

            if (config.includeAvatar) {
              embed.setThumbnail(member.user.displayAvatarURL());
            }

            await (channel as TextChannel).send({ embeds: [embed] });
          } else {
            await (channel as TextChannel).send(message);
          }

          console.log(`✅ Sent welcome message for ${member.user.tag} in ${member.guild.name}`);
        } catch (error: any) {
          console.error('Welcome plugin error:', error.message);
        }
      },
    },
  ],

  onLoad: async (context: PluginContext) => {
    const config = context.config as WelcomeConfig;
    console.log('✅ Welcome Message plugin loaded');
    if (!config.enabled) {
      console.log('  ℹ️  Plugin is disabled');
    }
  },

  onUnload: async (context: PluginContext) => {
    console.log('❌ Welcome Message plugin unloaded');
  },

  onConfigUpdate: async (context: PluginContext) => {
    console.log('🔄 Welcome Message plugin config updated');
  },
};

export default welcomePlugin;
