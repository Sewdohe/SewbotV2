import { Plugin, z } from '@discord-bot-manager/shared';
import { Message } from 'discord.js';

/**
 * Configuration schema for the economy plugin
 * Uses Zod with .meta() extension for UI metadata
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
});

type EconomyConfig = z.infer<typeof economyConfigSchema>;

const economyPlugin: Plugin = {
  metadata: {
    id: 'economy-plugin',
    name: 'Economy',
    version: '1.0.0',
    author: 'Sewdohe',
    description: 'Awards players virtual currency for performing certain actions on the server.',
    configSchema: economyConfigSchema,
  },

  events: [
    {
      event: 'messageCreate',
      execute: async (config: EconomyConfig, message: Message) => {
        if (!config.enabled) return;
        if (message.content === '!hello') {
          await message.reply(
            `You earned ${config.currencyPerMessage} ${config.currencyPerMessage > 1 ? config.currencyName + 's' : config.currencyName} for posting a message.`
          );
        }
      },
    },
  ],

  onLoad: async (config: EconomyConfig) => {
    console.log('✅ Economy plugin loaded');
    if (!config.enabled) {
      console.log('  ℹ️  Plugin is disabled');
    }
  },

  onUnload: async () => {
    console.log('❌ Economy plugin unloaded');
  },

  onConfigUpdate: async (newConfig: EconomyConfig) => {
    console.log('🔄 Economy plugin config updated');
    console.log(`   Currency: ${newConfig.currencyName}, Per message: ${newConfig.currencyPerMessage}`);
  },
};

export default economyPlugin;