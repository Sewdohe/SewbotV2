import { Plugin, z, PluginStorageSchema, PluginStorage, PluginContext, PermissionLevel } from '@discord-bot-manager/shared';
import { Message, EmbedBuilder, ChatInputCommandInteraction, ApplicationCommandOptionType } from 'discord.js';

/**
 * Module-level storage reference (shared across all guilds, guildId is part of keys)
 */
let pluginStorage: PluginStorage<any> | null = null;

/**
 * Configuration schema for the economy plugin
 */
const economyConfigSchema = z.object({
  enabled: z
    .boolean()
    .default(true)
    .describe('Enable economy system')
    .meta({
      uiType: 'checkbox',
      label: 'Enable Economy',
      helpText: 'Toggle to enable or disable the economy system',
    }),

  currencyName: z
    .string()
    .default('Bevel')
    .describe('The name used for your guilds currency. Should be singular. Bot will make it plural when needed.')
    .meta({
      uiType: 'text',
      label: 'Currency Name',
      placeholder: 'Bevel',
      helpText: 'Enter a singular name for your server\'s currency (e.g., "coin", "credit", "point")',
    }),

  currencyPerMessage: z
    .number()
    .min(0)
    .max(100)
    .default(3)
    .describe('Amount of currency earned per message')
    .meta({
      uiType: 'slider',
      label: 'Currency Per Message',
      helpText: 'Amount of currency members earn for each message they send',
      min: 0,
      max: 100,
      step: 1,
    }),

  dailyReward: z
    .number()
    .min(1)
    .max(10000)
    .default(100)
    .describe('Daily reward amount')
    .meta({
      uiType: 'number',
      label: 'Daily Reward',
      helpText: 'Amount of currency members earn from the daily command',
      min: 1,
      max: 10000,
    }),

  workReward: z
    .tuple([z.number(), z.number()])
    .default([50, 150])
    .describe('Work reward range [min, max]')
    .meta({
      uiType: 'number-range',
      label: 'Work Reward Range',
      helpText: 'Random currency reward range for the work command',
    }),

  messageCooldown: z
    .number()
    .min(0)
    .max(300)
    .default(60)
    .describe('Cooldown in seconds before earning currency from messages again')
    .meta({
      uiType: 'number',
      label: 'Message Cooldown (seconds)',
      helpText: 'Prevents spam - users must wait this long between earning currency from messages',
      min: 0,
      max: 300,
    }),
});

type EconomyConfig = z.infer<typeof economyConfigSchema>;

/**
 * Storage schema for economy plugin
 */
const economyStorageSchema: PluginStorageSchema = {
  balances: {
    key: ['guildId', 'userId'],
    fields: {
      wallet: 'number',
      bank: 'number',
      lastDaily: 'number', // timestamp
      lastWork: 'number', // timestamp
      lastMessage: 'number', // timestamp for message cooldown
    },
  },
  inventory: {
    key: ['guildId', 'userId', 'itemId'],
    fields: {
      quantity: 'number',
    },
  },
  transactions: {
    key: ['guildId', 'transactionId'],
    fields: {
      userId: 'string',
      type: 'string', // 'daily', 'work', 'pay', 'buy', 'message'
      amount: 'number',
      timestamp: 'number',
      metadata: 'json', // extra data like item bought, recipient, etc.
    },
  },
};

/**
 * Shop items
 */
interface ShopItem {
  id: string;
  name: string;
  description: string;
  price: number;
  emoji: string;
}

const SHOP_ITEMS: ShopItem[] = [
  { id: 'coffee', name: 'Coffee', description: 'A hot cup of coffee', price: 50, emoji: '☕' },
  { id: 'pizza', name: 'Pizza', description: 'A delicious pizza slice', price: 100, emoji: '🍕' },
  { id: 'gem', name: 'Gem', description: 'A rare and valuable gem', price: 500, emoji: '💎' },
  { id: 'trophy', name: 'Trophy', description: 'A shiny golden trophy', price: 1000, emoji: '🏆' },
  { id: 'crown', name: 'Crown', description: 'A majestic crown for royalty', price: 5000, emoji: '👑' },
];

/**
 * Get or create user balance
 */
async function getBalance(
  storage: PluginStorage<typeof economyStorageSchema>,
  guildId: string,
  userId: string
): Promise<{ wallet: number; bank: number; lastDaily: number; lastWork: number; lastMessage: number }> {
  const existing = await storage.balances.get({ guildId, userId });
  if (existing) {
    return existing as any;
  }

  // Create new balance
  const newBalance = { wallet: 0, bank: 0, lastDaily: 0, lastWork: 0, lastMessage: 0 };
  await storage.balances.set({ guildId, userId }, newBalance);
  return newBalance;
}

/**
 * Update user balance
 */
async function updateBalance(
  storage: PluginStorage<typeof economyStorageSchema>,
  guildId: string,
  userId: string,
  updates: Partial<{ wallet: number; bank: number; lastDaily: number; lastWork: number; lastMessage: number }>
): Promise<void> {
  const current = await getBalance(storage, guildId, userId);
  await storage.balances.set({ guildId, userId }, { ...current, ...updates });
}

/**
 * Format currency with proper pluralization
 */
function formatCurrency(amount: number, currencyName: string): string {
  if (amount === 1) {
    return `${amount} ${currencyName}`;
  }
  return `${amount} ${currencyName}s`;
}

/**
 * Get random number between min and max (inclusive)
 */
function random(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * Log a transaction
 */
async function logTransaction(
  storage: PluginStorage<typeof economyStorageSchema>,
  guildId: string,
  userId: string,
  type: string,
  amount: number,
  metadata: any = {}
): Promise<void> {
  const transactionId = `${Date.now()}-${userId}-${Math.random().toString(36).substring(7)}`;
  await storage.transactions.set(
    { guildId, transactionId },
    {
      userId,
      type,
      amount,
      timestamp: Date.now(),
      metadata: JSON.stringify(metadata),
    }
  );
}

/**
 * Economy Plugin
 */
const economyPlugin: Plugin = {
  metadata: {
    id: 'economy-plugin',
    name: 'Economy',
    version: '2.0.0',
    author: 'Sewdohe',
    description: 'Complete economy system with currency, shop, inventory, and leaderboard.',
    configSchema: economyConfigSchema,
    webComponents: [
      {
        id: 'economy-leaderboard',
        name: 'Leaderboard',
        route: 'leaderboard',
        componentCode: `
import React from 'react';

export default function EconomyLeaderboard({ guildId, config }) {
  const [leaderboard, setLeaderboard] = React.useState([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState(null);

  React.useEffect(() => {
    async function loadLeaderboard() {
      try {
        // This would call a plugin API endpoint
        // For now, showing example structure
        setLeaderboard([
          { userId: '1', username: 'User1', total: 5000 },
          { userId: '2', username: 'User2', total: 3500 },
          { userId: '3', username: 'User3', total: 2100 },
        ]);
        setLoading(false);
      } catch (err) {
        setError(err.message);
        setLoading(false);
      }
    }
    loadLeaderboard();
  }, [guildId]);

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="text-gray-400">Loading leaderboard...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="card bg-red-500/10 border border-red-500/20 p-6">
        <p className="text-red-400">{error}</p>
      </div>
    );
  }

  const currencyName = config?.currencyName || 'coins';

  return (
    <div className="space-y-4">
      <div className="card">
        <h2 className="text-2xl font-bold mb-4">💰 Economy Leaderboard</h2>
        <p className="text-gray-400 mb-6">
          Top members by total {currencyName}s (wallet + bank)
        </p>

        <div className="space-y-2">
          {leaderboard.map((entry, index) => (
            <div
              key={entry.userId}
              className="flex items-center justify-between p-4 bg-gray-800 rounded-lg border border-gray-700"
            >
              <div className="flex items-center gap-4">
                <div className="text-2xl font-bold text-gray-500 w-8">
                  #{index + 1}
                </div>
                <div>
                  <div className="font-semibold text-white">
                    {entry.username}
                  </div>
                  <div className="text-sm text-gray-400">
                    ID: {entry.userId}
                  </div>
                </div>
              </div>
              <div className="text-right">
                <div className="text-xl font-bold text-discord-green">
                  {entry.total.toLocaleString()}
                </div>
                <div className="text-sm text-gray-400">
                  {currencyName}s
                </div>
              </div>
            </div>
          ))}
        </div>

        {leaderboard.length === 0 && (
          <div className="text-center text-gray-400 py-8">
            No economy data yet. Start earning {currencyName}s!
          </div>
        )}
      </div>

      <div className="card bg-gray-900">
        <h3 className="text-lg font-bold mb-2">💡 How to earn</h3>
        <ul className="list-disc list-inside text-gray-400 space-y-1">
          <li>Send messages in the server</li>
          <li>Use /daily for your daily reward</li>
          <li>Use /work to earn random amounts</li>
        </ul>
      </div>
    </div>
  );
}
        `.trim(),
      },
    ],
  },

  storage: economyStorageSchema,

  commands: [
    {
      name: 'balance',
      description: 'Check your balance or another user\'s balance',
      options: [
        {
          name: 'user',
          description: 'The user to check (defaults to yourself)',
          type: ApplicationCommandOptionType.User,
          required: false,
        },
      ],
      execute: async (interaction: ChatInputCommandInteraction, context: PluginContext) => {
        const config = context.config as EconomyConfig;
        const storage = context.storage as PluginStorage<typeof economyStorageSchema>;

        const targetUser = interaction.options.getUser('user') || interaction.user;
        const balance = await getBalance(storage, interaction.guild!.id, targetUser.id);

        const embed = new EmbedBuilder()
          .setColor(0x00ff00)
          .setTitle(`💰 ${targetUser.username}'s Balance`)
          .addFields(
            { name: '💵 Wallet', value: formatCurrency(balance.wallet, config.currencyName), inline: true },
            { name: '🏦 Bank', value: formatCurrency(balance.bank, config.currencyName), inline: true },
            { name: '💎 Total', value: formatCurrency(balance.wallet + balance.bank, config.currencyName), inline: true }
          )
          .setTimestamp();

        await interaction.reply({ embeds: [embed] });
      },
    },
    {
      name: 'daily',
      description: 'Claim your daily currency reward',
      execute: async (interaction: ChatInputCommandInteraction, context: PluginContext) => {
        const config = context.config as EconomyConfig;
        const storage = context.storage as PluginStorage<typeof economyStorageSchema>;
        const guildId = interaction.guild!.id;
        const userId = interaction.user.id;

        const balance = await getBalance(storage, guildId, userId);
        const now = Date.now();
        const cooldown = 24 * 60 * 60 * 1000; // 24 hours

        if (now - balance.lastDaily < cooldown) {
          const timeLeft = cooldown - (now - balance.lastDaily);
          const hoursLeft = Math.floor(timeLeft / (60 * 60 * 1000));
          const minutesLeft = Math.floor((timeLeft % (60 * 60 * 1000)) / (60 * 1000));

          await interaction.reply(`⏰ You've already claimed your daily reward! Come back in ${hoursLeft}h ${minutesLeft}m.`);
          return;
        }

        await updateBalance(storage, guildId, userId, {
          wallet: balance.wallet + config.dailyReward,
          lastDaily: now,
        });

        await logTransaction(storage, guildId, userId, 'daily', config.dailyReward);

        await interaction.reply(
          `🎁 You claimed your daily reward of ${formatCurrency(config.dailyReward, config.currencyName)}!`
        );
      },
    },
    {
      name: 'work',
      description: 'Work to earn currency (1 hour cooldown)',
      execute: async (interaction: ChatInputCommandInteraction, context: PluginContext) => {
        const config = context.config as EconomyConfig;
        const storage = context.storage as PluginStorage<typeof economyStorageSchema>;
        const guildId = interaction.guild!.id;
        const userId = interaction.user.id;

        const balance = await getBalance(storage, guildId, userId);
        const now = Date.now();
        const cooldown = 60 * 60 * 1000; // 1 hour

        if (now - balance.lastWork < cooldown) {
          const timeLeft = cooldown - (now - balance.lastWork);
          const minutesLeft = Math.floor(timeLeft / (60 * 1000));

          await interaction.reply(`⏰ You're tired! Rest for ${minutesLeft} more minutes before working again.`);
          return;
        }

        const [min, max] = config.workReward;
        const reward = random(min, max);

        await updateBalance(storage, guildId, userId, {
          wallet: balance.wallet + reward,
          lastWork: now,
        });

        await logTransaction(storage, guildId, userId, 'work', reward);

        const workMessages = [
          `🔨 You worked hard and earned ${formatCurrency(reward, config.currencyName)}!`,
          `💼 You completed a job and got paid ${formatCurrency(reward, config.currencyName)}!`,
          `⚒️ Your labor earned you ${formatCurrency(reward, config.currencyName)}!`,
          `🏗️ You finished your shift and made ${formatCurrency(reward, config.currencyName)}!`,
        ];

        await interaction.reply(workMessages[random(0, workMessages.length - 1)]);
      },
    },
    {
      name: 'pay',
      description: 'Pay another user from your wallet',
      options: [
        {
          name: 'user',
          description: 'The user to pay',
          type: ApplicationCommandOptionType.User,
          required: true,
        },
        {
          name: 'amount',
          description: 'Amount to pay',
          type: ApplicationCommandOptionType.Integer,
          required: true,
        },
      ],
      execute: async (interaction: ChatInputCommandInteraction, context: PluginContext) => {
        const config = context.config as EconomyConfig;
        const storage = context.storage as PluginStorage<typeof economyStorageSchema>;
        const guildId = interaction.guild!.id;
        const userId = interaction.user.id;

        const targetUser = interaction.options.getUser('user', true);
        const amount = interaction.options.getInteger('amount', true);

        if (targetUser.id === userId) {
          await interaction.reply({ content: '❌ You cannot pay yourself!', ephemeral: true });
          return;
        }

        if (targetUser.bot) {
          await interaction.reply({ content: '❌ You cannot pay bots!', ephemeral: true });
          return;
        }

        if (amount <= 0) {
          await interaction.reply({ content: '❌ Amount must be greater than 0!', ephemeral: true });
          return;
        }

        const senderBalance = await getBalance(storage, guildId, userId);

        if (senderBalance.wallet < amount) {
          await interaction.reply({
            content: `❌ You don't have enough ${config.currencyName}s! You have ${formatCurrency(senderBalance.wallet, config.currencyName)} in your wallet.`,
            ephemeral: true,
          });
          return;
        }

        const recipientBalance = await getBalance(storage, guildId, targetUser.id);

        // Transfer currency
        await updateBalance(storage, guildId, userId, { wallet: senderBalance.wallet - amount });
        await updateBalance(storage, guildId, targetUser.id, { wallet: recipientBalance.wallet + amount });

        await logTransaction(storage, guildId, userId, 'pay', -amount, { recipient: targetUser.id });
        await logTransaction(storage, guildId, targetUser.id, 'pay', amount, { sender: userId });

        await interaction.reply(
          `✅ You paid ${targetUser.toString()} ${formatCurrency(amount, config.currencyName)}!`
        );
      },
    },
    {
      name: 'shop',
      description: 'View items available for purchase',
      execute: async (interaction: ChatInputCommandInteraction, context: PluginContext) => {
        const config = context.config as EconomyConfig;

        const embed = new EmbedBuilder()
          .setColor(0xffa500)
          .setTitle('🛒 Shop')
          .setDescription('Buy items with your hard-earned currency!\nUse `/buy` to purchase.')
          .setTimestamp();

        for (const item of SHOP_ITEMS) {
          embed.addFields({
            name: `${item.emoji} ${item.name}`,
            value: `${item.description}\n💰 ${formatCurrency(item.price, config.currencyName)}`,
            inline: true,
          });
        }

        await interaction.reply({ embeds: [embed] });
      },
    },
    {
      name: 'buy',
      description: 'Buy an item from the shop',
      options: [
        {
          name: 'item',
          description: 'The item to buy',
          type: ApplicationCommandOptionType.String,
          required: true,
          choices: SHOP_ITEMS.map(item => ({ name: item.name, value: item.id })),
        },
        {
          name: 'quantity',
          description: 'How many to buy (default: 1)',
          type: ApplicationCommandOptionType.Integer,
          required: false,
        },
      ],
      execute: async (interaction: ChatInputCommandInteraction, context: PluginContext) => {
        const config = context.config as EconomyConfig;
        const storage = context.storage as PluginStorage<typeof economyStorageSchema>;
        const guildId = interaction.guild!.id;
        const userId = interaction.user.id;

        const itemId = interaction.options.getString('item', true);
        const quantity = interaction.options.getInteger('quantity') || 1;

        if (quantity <= 0) {
          await interaction.reply({ content: '❌ Quantity must be greater than 0!', ephemeral: true });
          return;
        }

        const item = SHOP_ITEMS.find((i) => i.id === itemId);

        if (!item) {
          await interaction.reply({ content: '❌ Item not found!', ephemeral: true });
          return;
        }

        const totalCost = item.price * quantity;
        const balance = await getBalance(storage, guildId, userId);

        if (balance.wallet < totalCost) {
          await interaction.reply({
            content: `❌ You don't have enough ${config.currencyName}s! You need ${formatCurrency(totalCost, config.currencyName)} but only have ${formatCurrency(balance.wallet, config.currencyName)}.`,
            ephemeral: true,
          });
          return;
        }

        // Deduct currency
        await updateBalance(storage, guildId, userId, { wallet: balance.wallet - totalCost });

        // Add to inventory
        const existing = await storage.inventory.get({ guildId, userId, itemId: item.id });
        const currentQuantity = existing ? (existing.quantity as number) : 0;
        await storage.inventory.set({ guildId, userId, itemId: item.id }, { quantity: currentQuantity + quantity });

        await logTransaction(storage, guildId, userId, 'buy', -totalCost, { itemId: item.id, quantity });

        await interaction.reply(
          `✅ You bought ${quantity}x ${item.emoji} ${item.name} for ${formatCurrency(totalCost, config.currencyName)}!`
        );
      },
    },
    {
      name: 'inventory',
      description: 'View your inventory',
      execute: async (interaction: ChatInputCommandInteraction, context: PluginContext) => {
        const storage = context.storage as PluginStorage<typeof economyStorageSchema>;
        const guildId = interaction.guild!.id;
        const userId = interaction.user.id;

        const items = await storage.inventory.findMany({ where: { guildId, userId } });

        if (items.length === 0) {
          await interaction.reply('📦 Your inventory is empty! Use `/shop` to buy items.');
          return;
        }

        const embed = new EmbedBuilder()
          .setColor(0x9b59b6)
          .setTitle(`📦 ${interaction.user.username}'s Inventory`)
          .setTimestamp();

        for (const invItem of items) {
          const shopItem = SHOP_ITEMS.find((i) => i.id === invItem.itemId);
          if (shopItem) {
            embed.addFields({
              name: `${shopItem.emoji} ${shopItem.name}`,
              value: `Quantity: ${invItem.quantity}`,
              inline: true,
            });
          }
        }

        await interaction.reply({ embeds: [embed] });
      },
    },
    {
      name: 'leaderboard',
      description: 'View the economy leaderboard',
      execute: async (interaction: ChatInputCommandInteraction, context: PluginContext) => {
        const config = context.config as EconomyConfig;
        const storage = context.storage as PluginStorage<typeof economyStorageSchema>;
        const guildId = interaction.guild!.id;

        const allBalances = await storage.balances.findMany({ where: { guildId } });

        if (allBalances.length === 0) {
          await interaction.reply('📊 No economy data yet!');
          return;
        }

        // Calculate total wealth and sort
        const ranked = allBalances
          .map((b) => ({
            userId: b.userId as string,
            total: (b.wallet as number) + (b.bank as number),
          }))
          .sort((a, b) => b.total - a.total)
          .slice(0, 10); // Top 10

        const embed = new EmbedBuilder()
          .setColor(0xffd700)
          .setTitle('🏆 Economy Leaderboard')
          .setDescription('Top 10 richest members')
          .setTimestamp();

        let description = '';
        for (let i = 0; i < ranked.length; i++) {
          const user = await interaction.guild?.members.fetch(ranked[i].userId);
          const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `${i + 1}.`;
          description += `${medal} **${user?.user.username || 'Unknown'}** - ${formatCurrency(ranked[i].total, config.currencyName)}\n`;
        }

        embed.setDescription(description);
        await interaction.reply({ embeds: [embed] });
      },
    },
  ],

  events: [
    {
      event: 'messageCreate',
      execute: async (context: PluginContext, message: Message) => {
        const config = context.config as EconomyConfig;
        const storage = context.storage as PluginStorage<typeof economyStorageSchema>;

        if (!config.enabled) return;
        if (message.author.bot) return;
        if (!message.guild) return;

        const guildId = message.guild.id;
        const userId = message.author.id;

        // Award currency for messages (with cooldown)
        if (config.currencyPerMessage > 0) {
          const balance = await getBalance(storage, guildId, userId);
          const now = Date.now();
          const cooldown = config.messageCooldown * 1000;

          if (now - balance.lastMessage >= cooldown) {
            await updateBalance(storage, guildId, userId, {
              wallet: balance.wallet + config.currencyPerMessage,
              lastMessage: now,
            });
            await logTransaction(storage, guildId, userId, 'message', config.currencyPerMessage);
          }
        }
      },
    },
  ],

  onLoad: async (context: PluginContext) => {
    const config = context.config as EconomyConfig;

    // Set module-level storage reference (only needs to happen once)
    if (!pluginStorage) {
      pluginStorage = context.storage as PluginStorage<typeof economyStorageSchema>;
    }

    console.log('✅ Economy plugin loaded');
    if (!config.enabled) {
      console.log('  ℹ️  Plugin is disabled');
    }
  },

  onUnload: async (context: PluginContext) => {
    console.log('❌ Economy plugin unloaded');
  },

  onConfigUpdate: async (context: PluginContext) => {
    const config = context.config as EconomyConfig;
    console.log('🔄 Economy plugin config updated');
    console.log(`   Currency: ${config.currencyName}, Per message: ${config.currencyPerMessage}`);
  },

  api: {
    /**
     * Get a user's balance in a guild
     */
    getBalance: async (guildId: string, userId: string) => {
      if (!pluginStorage) throw new Error('Economy plugin not initialized');
      return await getBalance(pluginStorage, guildId, userId);
    },

    /**
     * Add currency to a user's wallet
     */
    addCurrency: async (guildId: string, userId: string, amount: number) => {
      if (!pluginStorage) throw new Error('Economy plugin not initialized');
      const balance = await getBalance(pluginStorage, guildId, userId);
      await updateBalance(pluginStorage, guildId, userId, { wallet: balance.wallet + amount });
      await logTransaction(pluginStorage, guildId, userId, 'api-add', amount);
    },
  },
};

export default economyPlugin;
