import { Plugin, z, PluginContext, PluginStorageSchema } from '@discord-bot-manager/shared';
import { Message, EmbedBuilder, ChatInputCommandInteraction, ApplicationCommandOptionType } from 'discord.js';

/**
 * Configuration schema for the counting game plugin
 */
const countingConfigSchema = z.object({
  channelId: z
    .string()
    .describe('Channel ID for the counting game')
    .meta({
      uiType: 'channel-select',
      label: 'Counting Channel',
      helpText: 'Select the channel where the counting game will take place',
    }),

  allowDoubleCounting: z
    .boolean()
    .default(false)
    .describe('Allow same user to count twice in a row')
    .meta({
      uiType: 'checkbox',
      label: 'Allow Double Counting',
      helpText: 'If disabled, the same user cannot count twice consecutively',
    }),

  rewardPerCount: z
    .number()
    .min(0)
    .max(100)
    .default(1)
    .describe('Currency reward per successful count (requires Economy plugin)')
    .meta({
      uiType: 'slider',
      label: 'Currency Per Count',
      helpText: 'Amount of currency to reward for each successful count',
      min: 0,
      max: 100,
      step: 1,
      // This would require the ConfigField component to be updated to check plugin availability
      // For now, it will always show but the plugin will handle it gracefully
    }),

  rewardMilestones: z
    .boolean()
    .default(true)
    .describe('Give bonus currency at milestone counts (10, 50, 100, etc.)')
    .meta({
      uiType: 'checkbox',
      label: 'Milestone Bonuses',
      helpText: 'Reward extra currency when reaching milestone numbers',
    }),

  milestoneMultiplier: z
    .number()
    .min(1)
    .max(10)
    .default(5)
    .describe('Bonus multiplier for milestone counts')
    .meta({
      uiType: 'number',
      label: 'Milestone Multiplier',
      helpText: 'Multiply the base reward by this amount for milestones',
      min: 1,
      max: 10,
      showIf: {
        field: 'rewardMilestones',
        equals: true,
      },
    }),
});

type CountingConfig = z.infer<typeof countingConfigSchema>;

/**
 * Storage schema for counting game plugin
 */
const countingStorageSchema: PluginStorageSchema = {
  gameState: {
    key: ['guildId'],
    fields: {
      currentCount: 'number',
      lastUserId: 'string',
      highestCount: 'number',
      totalCounts: 'number',
    },
  },
  userStats: {
    key: ['guildId', 'userId'],
    fields: {
      countsContributed: 'number',
      mistakesMade: 'number',
    },
  },
};

/**
 * Get or create game state
 */
async function getGameState(storage: any, guildId: string) {
  const existing = await storage.gameState.get({ guildId });
  if (existing) {
    return existing;
  }

  // Create new game state
  const newState = {
    currentCount: 0,
    lastUserId: '',
    highestCount: 0,
    totalCounts: 0,
  };

  await storage.gameState.set({ guildId }, newState);
  return newState;
}

/**
 * Update game state
 */
async function updateGameState(storage: any, guildId: string, updates: any) {
  const current = await getGameState(storage, guildId);
  await storage.gameState.set({ guildId }, { ...current, ...updates });
}

/**
 * Get or create user stats
 */
async function getUserStats(storage: any, guildId: string, userId: string) {
  const existing = await storage.userStats.get({ guildId, userId });
  if (existing) {
    return existing;
  }

  const newStats = {
    countsContributed: 0,
    mistakesMade: 0,
  };

  await storage.userStats.set({ guildId, userId }, newStats);
  return newStats;
}

/**
 * Update user stats
 */
async function updateUserStats(storage: any, guildId: string, userId: string, updates: any) {
  const current = await getUserStats(storage, guildId, userId);
  await storage.userStats.set({ guildId, userId }, { ...current, ...updates });
}

/**
 * Check if a number is a milestone
 */
function isMilestone(num: number): boolean {
  if (num % 100 === 0) return true;
  if (num % 50 === 0) return true;
  if (num % 10 === 0 && num < 100) return true;
  return false;
}

/**
 * Counting Game Plugin
 * A fun counting game with optional economy integration
 */
const countingGamePlugin: Plugin = {
  metadata: {
    id: 'counting-game',
    name: 'Counting Game',
    version: '1.0.0',
    author: 'Sewdohe',
    description: 'A fun counting game where users count up together. Optionally integrates with Economy plugin to reward counters.',
    configSchema: countingConfigSchema,
    dependencies: {
      optional: ['economy-plugin'],
    },
  },

  storage: countingStorageSchema,

  commands: [
    {
      name: 'countingleaderboard',
      description: 'View the counting game leaderboard',
      execute: async (interaction: ChatInputCommandInteraction, context: PluginContext) => {
        const storage = context.storage;
        const guildId = interaction.guild!.id;

        const allStats = await storage.userStats.findMany({ where: { guildId } });

        if (allStats.length === 0) {
          await interaction.reply('📊 No counting stats yet!');
          return;
        }

        const ranked = allStats
          .map((s: any) => ({
            userId: s.userId,
            countsContributed: s.countsContributed,
          }))
          .sort((a: any, b: any) => b.countsContributed - a.countsContributed)
          .slice(0, 10);

        const embed = new EmbedBuilder()
          .setColor(0x5865f2)
          .setTitle('🔢 Counting Game Leaderboard')
          .setDescription('Top 10 counters')
          .setTimestamp();

        let description = '';
        for (let i = 0; i < ranked.length; i++) {
          const user = await interaction.guild?.members.fetch(ranked[i].userId);
          const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `${i + 1}.`;
          description += `${medal} **${user?.user.username || 'Unknown'}** - ${ranked[i].countsContributed} counts\n`;
        }

        embed.setDescription(description);
        await interaction.reply({ embeds: [embed] });
      },
    },
    {
      name: 'countingstats',
      description: 'View counting game statistics',
      execute: async (interaction: ChatInputCommandInteraction, context: PluginContext) => {
        const storage = context.storage;
        const guildId = interaction.guild!.id;
        const userId = interaction.user.id;

        const gameState = await getGameState(storage, guildId);
        const userStats = await getUserStats(storage, guildId, userId);

        const embed = new EmbedBuilder()
          .setColor(0x5865f2)
          .setTitle(`📊 Counting Stats for ${interaction.user.username}`)
          .addFields(
            { name: 'Current Count', value: gameState.currentCount.toString(), inline: true },
            { name: 'Highest Count', value: gameState.highestCount.toString(), inline: true },
            { name: 'Your Contributions', value: userStats.countsContributed.toString(), inline: true },
            { name: 'Mistakes Made', value: userStats.mistakesMade.toString(), inline: true }
          )
          .setTimestamp();

        await interaction.reply({ embeds: [embed] });
      },
    },
  ],

  events: [
    {
      event: 'messageCreate',
      execute: async (context: PluginContext, message: Message) => {
        if (message.author.bot || !message.guild) return;

        const config = context.config as CountingConfig;
        const storage = context.storage;

        // Only process messages in the counting channel
        if (message.channel.id !== config.channelId) return;

        const guildId = message.guild.id;
        const userId = message.author.id;

        // Parse the number
        const numMatch = message.content.match(/^(\d+)$/);
        if (!numMatch) {
          // Ignore non-number messages
          return;
        }

        const userNumber = parseInt(numMatch[1]);
        const gameState = await getGameState(storage, guildId);

        // Check if it's the correct number
        const expectedNumber = gameState.currentCount + 1;

        if (userNumber !== expectedNumber) {
          // Wrong number - reset the game
          await message.react('❌');
          await message.reply(
            `💥 Wrong number! The count has been reset.\n` +
              `Expected: ${expectedNumber}, Got: ${userNumber}\n` +
              `The count was at ${gameState.currentCount}.`
          );

          await updateGameState(storage, guildId, {
            currentCount: 0,
            lastUserId: '',
          });

          await updateUserStats(storage, guildId, userId, {
            mistakesMade: (await getUserStats(storage, guildId, userId)).mistakesMade + 1,
          });

          return;
        }

        // Check double counting
        if (!config.allowDoubleCounting && gameState.lastUserId === userId && gameState.currentCount > 0) {
          await message.react('⏭️');
          await message.reply(`⚠️ You can't count twice in a row! Let someone else count.`);

          await updateGameState(storage, guildId, {
            currentCount: 0,
            lastUserId: '',
          });

          return;
        }

        // Correct number!
        await message.react('✅');

        const newCount = expectedNumber;
        const newHighest = Math.max(gameState.highestCount, newCount);

        await updateGameState(storage, guildId, {
          currentCount: newCount,
          lastUserId: userId,
          highestCount: newHighest,
          totalCounts: gameState.totalCounts + 1,
        });

        await updateUserStats(storage, guildId, userId, {
          countsContributed: (await getUserStats(storage, guildId, userId)).countsContributed + 1,
        });

        // Check for economy integration
        const economyAPI = context.plugins.getAPI<any>('economy-plugin');

        if (economyAPI && config.rewardPerCount > 0) {
          let reward = config.rewardPerCount;

          // Check for milestone bonus
          if (config.rewardMilestones && isMilestone(newCount)) {
            reward *= config.milestoneMultiplier;

            if (message.channel.isSendable()) {
              await message.channel.send(
                `🎉 Milestone reached: ${newCount}! ${message.author.toString()} earned ${reward} bonus currency!`
              );
            }
          }

          // Award currency
          try {
            await economyAPI.addCurrency(guildId, userId, reward);
          } catch (error: any) {
            console.error('Failed to award counting currency:', error.message);
          }
        } else if (config.rewardMilestones && isMilestone(newCount)) {
          // Show milestone message even without economy
          if (message.channel.isSendable()) {
            await message.channel.send(`🎉 Milestone reached: ${newCount}!`);
          }
        }

        // Show new high score
        if (newCount > gameState.highestCount && message.channel.isSendable()) {
          if(isMilestone(newCount)) {
            await message.channel.send(`🏆 New high score: ${newCount}!`);
          }
        }
      },
    },
  ],

  onLoad: async (context: PluginContext) => {
    const economyEnabled = context.plugins.isEnabled('economy-plugin');
    console.log('✅ Counting Game plugin loaded');
    if (economyEnabled) {
      console.log('   💰 Economy integration enabled');
    } else {
      console.log('   ℹ️  Economy integration disabled (Economy plugin not enabled)');
    }

    // Announce the current count in the counting channel
    const config = context.config as CountingConfig;
    const storage = context.storage;
    const guildId = context.guildId;

    if (config.channelId) {
      try {
        const guild = await context.client.guilds.fetch(guildId);
        const channel = await guild.channels.fetch(config.channelId);

        if (channel && channel.isTextBased()) {
          const gameState = await getGameState(storage, guildId);

          if (gameState.currentCount === 0) {
            await channel.send('🔢 **Counting game is now active!** Start counting from 1.');
          } else {
            await channel.send(
              `🔢 **Counting game is back online!**\n` +
                `The last count was **${gameState.currentCount}**. Continue from **${gameState.currentCount + 1}**.`
            );
          }
        }
      } catch (error: any) {
        console.error('Failed to send counting game startup message:', error.message);
      }
    }
  },

  onUnload: async (context: PluginContext) => {
    console.log('❌ Counting Game plugin unloaded');

    // Announce that counting has been disabled
    const config = context.config as CountingConfig;
    const storage = context.storage;
    const guildId = context.guildId;

    if (config.channelId) {
      try {
        const guild = await context.client.guilds.fetch(guildId);
        const channel = await guild.channels.fetch(config.channelId);

        if (channel && channel.isTextBased()) {
          const gameState = await getGameState(storage, guildId);

          if (gameState.currentCount === 0) {
            await channel.send('🛑 **Counting game has been disabled.**');
          } else {
            await channel.send(
              `🛑 **Counting game has been disabled.**\n` +
                `The count was at **${gameState.currentCount}**.`
            );
          }
        }
      } catch (error: any) {
        console.error('Failed to send counting game shutdown message:', error.message);
      }
    }
  },
};

export default countingGamePlugin;
