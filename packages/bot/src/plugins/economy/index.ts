import { Plugin } from '@discord-bot-manager/shared';
import { Message } from 'discord.js';
import { z } from 'zod';

const economyConfigSchema = z.object({
  enabled: z.boolean().default(true),
  currencyName: z.string().default('Bevel').describe('The name used for your guilds currency. Should be singular. Bot will make it plural when needed.'),
  currencyPerMessage: z.number().default(3)
});

type EconomyConfig = z.infer<typeof economyConfigSchema>;

const economyPlugin: Plugin = {
  metadata: {
    id: 'economy-plugin',
    name: 'Economy',
    version: '1.0.0',
    author: 'Sewdohe',
    description: 'Awards players virtual currency for performing certian actions on the server.',
    configSchema: economyConfigSchema,
  },

  events: [
    {
      event: 'messageCreate',
      execute: async (config: EconomyConfig, message: Message) => {
        if (!config.enabled) return;
        if (message.content === '!hello') {
          await message.reply(`You earned ${config.currencyPerMessage} ${config.currencyPerMessage > 1 ? config.currencyName : config.currencyName + 's' } for posting a message.`);
        }
      },
    },
  ],
};

export default economyPlugin;