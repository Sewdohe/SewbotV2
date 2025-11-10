# Plugin Development Guide

This guide explains how the plugin system works and how to create custom plugins for the Discord bot.

## Table of Contents

- [Overview](#overview)
- [Plugin Anatomy](#plugin-anatomy)
- [Creating Your First Plugin](#creating-your-first-plugin)
- [Configuration Schemas](#configuration-schemas)
- [Storage System](#storage-system)
- [Slash Commands](#slash-commands)
- [Event Handlers](#event-handlers)
- [Plugin APIs](#plugin-apis)
- [Dependencies](#dependencies)
- [Permissions](#permissions)
- [Complete Examples](#complete-examples)
- [Best Practices](#best-practices)

---

## Overview

The plugin system is a modular architecture that allows you to extend the bot's functionality without modifying core code. Each plugin is:

- **Self-contained**: All logic, storage, and configuration in one file
- **Configurable**: Each guild can customize plugin settings via the web dashboard
- **Persistent**: Automatic database-backed storage per plugin
- **Interdependent**: Plugins can depend on and communicate with other plugins
- **Hot-swappable**: Enable/disable plugins per guild without restarting the bot

**Key Features:**
- Slash command registration with automatic Discord sync
- Type-safe configuration with Zod schemas
- Event-driven architecture (messageCreate, guildMemberAdd, etc.)
- Plugin-to-plugin communication via public APIs
- Built-in permission system integration
- Dependency validation and ordering

---

## Plugin Anatomy

Every plugin is a TypeScript file that exports a `Plugin` object with the following structure:

```typescript
import { Plugin } from '@discord-bot-manager/shared';

const myPlugin: Plugin = {
  metadata: {
    id: 'unique-plugin-id',           // Unique identifier (kebab-case)
    name: 'My Plugin',                 // Display name
    version: '1.0.0',                  // Semantic version
    author: 'Your Name',               // Plugin author
    description: 'What it does',       // Short description
    configSchema: myConfigSchema,      // Zod schema for configuration
    dependencies: {                     // Optional plugin dependencies
      required: ['other-plugin'],
      optional: ['enhancement-plugin'],
    },
  },

  storage: myStorageSchema,            // Optional: Define database collections
  commands: [...],                     // Optional: Slash commands
  events: [...],                       // Optional: Discord event handlers
  api: {...},                          // Optional: Public API for other plugins

  onLoad: async (context) => {},      // Optional: Called when plugin enables
  onUnload: async (context) => {},    // Optional: Called when plugin disables
  onConfigUpdate: async (context) => {}, // Optional: Called when config changes
};

export default myPlugin;
```

---

## Creating Your First Plugin

Let's create a simple "Hello World" plugin that responds to a slash command.

### 1. Create the Plugin File

Create `packages/bot/src/plugins/hello/index.ts`:

```typescript
import {
  Plugin,
  z,
  PluginContext
} from '@discord-bot-manager/shared';
import {
  ChatInputCommandInteraction,
  ApplicationCommandOptionType
} from 'discord.js';

// Define configuration schema
const helloConfigSchema = z.object({
  greeting: z
    .string()
    .default('Hello')
    .describe('The greeting to use')
    .meta({
      uiType: 'text',
      label: 'Greeting Message',
      helpText: 'Customize the greeting message',
    }),
});

type HelloConfig = z.infer<typeof helloConfigSchema>;

// Define the plugin
const helloPlugin: Plugin = {
  metadata: {
    id: 'hello-plugin',
    name: 'Hello World',
    version: '1.0.0',
    author: 'You',
    description: 'A simple hello world plugin',
    configSchema: helloConfigSchema,
  },

  commands: [
    {
      name: 'hello',
      description: 'Say hello to someone',
      options: [
        {
          name: 'user',
          description: 'The user to greet',
          type: ApplicationCommandOptionType.User,
          required: false,
        },
      ],
      execute: async (interaction: ChatInputCommandInteraction, context: PluginContext) => {
        const config = context.config as HelloConfig;
        const targetUser = interaction.options.getUser('user') || interaction.user;

        await interaction.reply(`${config.greeting}, ${targetUser.toString()}! 👋`);
      },
    },
  ],

  onLoad: async (context: PluginContext) => {
    console.log('✅ Hello plugin loaded');
  },
};

export default helloPlugin;
```

### 2. Register the Plugin

Add it to `packages/bot/src/plugins/index.ts`:

```typescript
import helloPlugin from './hello';

export const plugins = [
  helloPlugin,
  // ... other plugins
];
```

### 3. Test It

1. Restart the bot: `bun dev`
2. Enable the plugin in your guild via the web dashboard
3. Type `/hello` in Discord
4. Customize the greeting in the web dashboard settings

---

## Configuration Schemas

Configuration schemas use [Zod](https://zod.dev/) for type-safe validation and auto-generate UI in the web dashboard.

### Supported Field Types

```typescript
const configSchema = z.object({
  // Text input
  channelId: z
    .string()
    .describe('Channel ID')
    .meta({
      uiType: 'channel-select',
      label: 'Target Channel',
      helpText: 'Select where messages will be sent',
    }),

  // Checkbox
  enabled: z
    .boolean()
    .default(true)
    .describe('Enable feature')
    .meta({
      uiType: 'checkbox',
      label: 'Enable Feature',
    }),

  // Number input
  maxWarnings: z
    .number()
    .min(1)
    .max(10)
    .default(3)
    .meta({
      uiType: 'number',
      label: 'Max Warnings',
      min: 1,
      max: 10,
    }),

  // Slider
  cooldown: z
    .number()
    .min(0)
    .max(300)
    .default(60)
    .meta({
      uiType: 'slider',
      label: 'Cooldown (seconds)',
      min: 0,
      max: 300,
      step: 5,
    }),

  // Dropdown select
  actionType: z
    .enum(['kick', 'ban', 'timeout'])
    .default('kick')
    .meta({
      uiType: 'select',
      label: 'Action Type',
    }),

  // Conditional visibility
  threshold: z
    .number()
    .default(5)
    .meta({
      label: 'Threshold',
      showIf: {
        field: 'enabled',
        equals: true,
      },
    }),
});
```

### Accessing Config in Code

```typescript
execute: async (interaction, context) => {
  const config = context.config as MyConfigType;

  if (config.enabled) {
    console.log(`Cooldown: ${config.cooldown}`);
  }
}
```

---

## Storage System

Plugins get automatic database-backed storage. Define collections in your storage schema:

### Defining Storage Schema

```typescript
import { PluginStorageSchema } from '@discord-bot-manager/shared';

const myStorageSchema: PluginStorageSchema = {
  // Collection name
  userStats: {
    // Composite key fields (required for uniqueness)
    key: ['guildId', 'userId'],

    // Data fields
    fields: {
      points: 'number',
      lastActive: 'number',
      badges: 'json',
    },

    // Optional: Additional indexed fields for fast queries
    indexes: ['points'],
  },

  leaderboard: {
    key: ['guildId', 'rank'],
    fields: {
      userId: 'string',
      score: 'number',
    },
  },
};
```

### Field Types

- `string` - Text data
- `number` - Integers or floats
- `boolean` - True/false
- `date` - Timestamps
- `json` - Complex objects (stored as JSON string)

### Using Storage

```typescript
const plugin: Plugin = {
  storage: myStorageSchema,

  commands: [{
    execute: async (interaction, context) => {
      const storage = context.storage;
      const guildId = interaction.guild!.id;
      const userId = interaction.user.id;

      // GET: Retrieve a record
      const stats = await storage.userStats.get({ guildId, userId });

      if (!stats) {
        // CREATE: Set a new record
        await storage.userStats.set(
          { guildId, userId },
          { points: 0, lastActive: Date.now(), badges: [] }
        );
      } else {
        // UPDATE: Modify existing record
        await storage.userStats.set(
          { guildId, userId },
          { ...stats, points: stats.points + 10 }
        );
      }

      // FIND MANY: Query records
      const topUsers = await storage.userStats.findMany({
        where: { guildId },
        orderBy: { points: 'desc' },
        limit: 10,
      });

      // COUNT: Count records
      const totalUsers = await storage.userStats.count({ guildId });

      // DELETE: Remove a record
      await storage.userStats.delete({ guildId, userId });
    },
  }],
};
```

---

## Slash Commands

Slash commands are Discord's native command system. They auto-complete, validate inputs, and appear in the Discord UI.

### Basic Command

```typescript
import { ApplicationCommandOptionType } from 'discord.js';

commands: [
  {
    name: 'ping',
    description: 'Check bot latency',
    execute: async (interaction, context) => {
      await interaction.reply(`Pong! 🏓`);
    },
  },
]
```

### Command with Options

```typescript
{
  name: 'give',
  description: 'Give points to a user',
  options: [
    {
      name: 'user',
      description: 'The user to give points to',
      type: ApplicationCommandOptionType.User,
      required: true,
    },
    {
      name: 'amount',
      description: 'Amount of points',
      type: ApplicationCommandOptionType.Integer,
      required: true,
    },
    {
      name: 'reason',
      description: 'Reason for giving points',
      type: ApplicationCommandOptionType.String,
      required: false,
    },
  ],
  execute: async (interaction, context) => {
    const targetUser = interaction.options.getUser('user', true);
    const amount = interaction.options.getInteger('amount', true);
    const reason = interaction.options.getString('reason') || 'No reason';

    // Validation
    if (amount <= 0) {
      await interaction.reply({
        content: '❌ Amount must be positive!',
        ephemeral: true // Only visible to command user
      });
      return;
    }

    // Execute logic...
    await interaction.reply(`✅ Gave ${amount} points to ${targetUser.toString()}`);
  },
}
```

### Command Option Types

```typescript
ApplicationCommandOptionType.String    // Text input
ApplicationCommandOptionType.Integer   // Whole numbers
ApplicationCommandOptionType.Number    // Decimals allowed
ApplicationCommandOptionType.Boolean   // True/false
ApplicationCommandOptionType.User      // @mention user
ApplicationCommandOptionType.Channel   // #channel
ApplicationCommandOptionType.Role      // @role
ApplicationCommandOptionType.Mentionable // User or role
```

### Command with Choices

```typescript
{
  name: 'set-difficulty',
  description: 'Set game difficulty',
  options: [
    {
      name: 'level',
      description: 'Difficulty level',
      type: ApplicationCommandOptionType.String,
      required: true,
      choices: [
        { name: 'Easy', value: 'easy' },
        { name: 'Medium', value: 'medium' },
        { name: 'Hard', value: 'hard' },
        { name: 'Extreme', value: 'extreme' },
      ],
    },
  ],
  execute: async (interaction, context) => {
    const level = interaction.options.getString('level', true);
    // level is guaranteed to be one of: 'easy' | 'medium' | 'hard' | 'extreme'
  },
}
```

### Commands with Permissions

```typescript
import { PermissionLevel } from '@discord-bot-manager/shared';

{
  name: 'ban',
  description: 'Ban a user from the server',
  permissions: {
    level: PermissionLevel.ADMIN, // Requires admin role
  },
  execute: async (interaction, context) => {
    // Only admins can execute this
  },
}
```

Permission levels (requires Permissions plugin):
- `PermissionLevel.USER` - Everyone (default)
- `PermissionLevel.MODERATOR` - Moderator role or higher
- `PermissionLevel.ADMIN` - Admin role or higher
- `PermissionLevel.OWNER` - Server owner only

---

## Event Handlers

React to Discord events like messages, member joins, reactions, etc.

### Available Events

```typescript
events: [
  {
    event: 'messageCreate',
    execute: async (context, message) => {
      if (message.author.bot) return;
      // Handle message
    },
  },
  {
    event: 'guildMemberAdd',
    execute: async (context, member) => {
      // Welcome new member
    },
  },
  {
    event: 'guildMemberRemove',
    execute: async (context, member) => {
      // Handle member leaving
    },
  },
  {
    event: 'messageReactionAdd',
    execute: async (context, reaction, user) => {
      // Handle reaction added
    },
  },
]
```

Common Discord.js events:
- `messageCreate` - New message sent
- `messageDelete` - Message deleted
- `messageUpdate` - Message edited
- `guildMemberAdd` - User joined server
- `guildMemberRemove` - User left server
- `guildMemberUpdate` - Member updated (roles, nickname, etc.)
- `messageReactionAdd` - Reaction added to message
- `messageReactionRemove` - Reaction removed

Full list: [Discord.js Events](https://discord.js.org/#/docs/discord.js/main/class/Client)

### Example: Auto-Role on Join

```typescript
{
  event: 'guildMemberAdd',
  execute: async (context, member) => {
    const config = context.config as MyConfig;

    if (config.autoRoleId) {
      try {
        await member.roles.add(config.autoRoleId);
        console.log(`Gave auto-role to ${member.user.tag}`);
      } catch (error) {
        console.error('Failed to add auto-role:', error);
      }
    }
  },
}
```

### Example: Message Filtering

```typescript
{
  event: 'messageCreate',
  execute: async (context, message) => {
    if (message.author.bot || !message.guild) return;

    const config = context.config as MyConfig;
    const bannedWords = config.bannedWords || [];

    const hasBannedWord = bannedWords.some(word =>
      message.content.toLowerCase().includes(word.toLowerCase())
    );

    if (hasBannedWord) {
      await message.delete();
      await message.channel.send(
        `${message.author.toString()}, that word is not allowed!`
      );
    }
  },
}
```

---

## Plugin APIs

Plugins can expose public APIs for other plugins to use.

### Exporting an API

```typescript
const economyPlugin: Plugin = {
  metadata: {
    id: 'economy-plugin',
    // ...
  },

  // Public API
  api: {
    getBalance: async (guildId: string, userId: string) => {
      // Return user's balance
      return { wallet: 100, bank: 500 };
    },

    addCurrency: async (guildId: string, userId: string, amount: number) => {
      // Add currency to user
    },

    removeCurrency: async (guildId: string, userId: string, amount: number) => {
      // Remove currency from user
    },
  },
};
```

### Using Another Plugin's API

```typescript
const myPlugin: Plugin = {
  metadata: {
    id: 'my-plugin',
    dependencies: {
      optional: ['economy-plugin'], // Declare dependency
    },
  },

  commands: [{
    execute: async (interaction, context) => {
      // Check if economy plugin is enabled
      const economyEnabled = context.plugins.isEnabled('economy-plugin');

      if (economyEnabled) {
        // Get the API
        const economyAPI = context.plugins.getAPI<any>('economy-plugin');

        // Use the API
        const balance = await economyAPI.getBalance(
          interaction.guild!.id,
          interaction.user.id
        );

        await interaction.reply(`Your balance: ${balance.wallet}`);
      } else {
        await interaction.reply('Economy plugin is not enabled!');
      }
    },
  }],
};
```

### Type-Safe API Usage

For better TypeScript support, define an interface:

```typescript
// In economy plugin or shared types
interface EconomyAPI {
  getBalance(guildId: string, userId: string): Promise<{ wallet: number; bank: number }>;
  addCurrency(guildId: string, userId: string, amount: number): Promise<void>;
  removeCurrency(guildId: string, userId: string, amount: number): Promise<void>;
}

// In consuming plugin
const economyAPI = context.plugins.getAPI<EconomyAPI>('economy-plugin');
// Now fully type-safe!
```

---

## Dependencies

Plugins can depend on other plugins. Dependencies are validated before enabling.

### Declaring Dependencies

```typescript
metadata: {
  id: 'moderation',
  dependencies: {
    // Required: Plugin cannot enable without these
    required: ['permissions'],

    // Optional: Enhanced features if available
    optional: ['logging', 'economy-plugin'],
  },
}
```

### Dependency Behavior

**Required Dependencies:**
- Plugin **cannot** be enabled without them
- Must be enabled **before** the dependent plugin
- Automatically sorted by the plugin manager

**Optional Dependencies:**
- Plugin works without them
- Check availability at runtime with `context.plugins.isEnabled()`
- Use `getAPI()` to access their features

### Example: Optional Integration

```typescript
const countingPlugin: Plugin = {
  metadata: {
    dependencies: {
      optional: ['economy-plugin'],
    },
  },

  events: [{
    event: 'messageCreate',
    execute: async (context, message) => {
      // Core functionality works without economy
      const isCorrectNumber = checkNumber(message.content);

      if (isCorrectNumber) {
        await message.react('✅');

        // Bonus: Reward currency if economy is enabled
        const economyAPI = context.plugins.getAPI<any>('economy-plugin');
        if (economyAPI) {
          await economyAPI.addCurrency(
            message.guild!.id,
            message.author.id,
            10
          );
        }
      }
    },
  }],
};
```

---

## Permissions

Integrate with the Permissions plugin for role-based access control.

### Using Permissions in Commands

```typescript
import { PermissionLevel } from '@discord-bot-manager/shared';

commands: [
  {
    name: 'warn',
    description: 'Warn a user',
    permissions: {
      level: PermissionLevel.MODERATOR,
    },
    execute: async (interaction, context) => {
      // Automatically checked before execution
      // Only moderators+ can run this
    },
  },
]
```

### Manual Permission Checks

```typescript
{
  event: 'messageCreate',
  execute: async (context, message) => {
    if (!message.member) return;

    // Get permissions API
    const permissionsAPI = context.plugins.getAPI<any>('permissions');
    if (!permissionsAPI) return;

    // Check permission level
    const permContext = // Need permissions plugin's context
    const isMod = permissionsAPI.hasPermission(
      message.member,
      permissionsAPI.PermissionLevel.MODERATOR,
      permContext
    );

    if (isMod) {
      // User is a moderator
    }
  },
}
```

### Permission Levels

```typescript
enum PermissionLevel {
  USER = 0,       // Everyone
  MODERATOR = 1,  // Moderator role
  ADMIN = 2,      // Admin role
  OWNER = 3,      // Server owner
}
```

Configured in the Permissions plugin settings:
- Admin Role IDs
- Moderator Role IDs

---

## Complete Examples

### Example 1: Points System

```typescript
import { Plugin, z, PluginContext, PluginStorageSchema } from '@discord-bot-manager/shared';
import { ChatInputCommandInteraction, ApplicationCommandOptionType, Message } from 'discord.js';

const pointsConfigSchema = z.object({
  pointsPerMessage: z.number().min(0).max(10).default(1),
  cooldown: z.number().min(0).max(300).default(60),
});

type PointsConfig = z.infer<typeof pointsConfigSchema>;

const pointsStorageSchema: PluginStorageSchema = {
  points: {
    key: ['guildId', 'userId'],
    fields: {
      total: 'number',
      lastMessage: 'number',
    },
  },
};

const pointsPlugin: Plugin = {
  metadata: {
    id: 'points-system',
    name: 'Points System',
    version: '1.0.0',
    author: 'You',
    description: 'Earn points by chatting',
    configSchema: pointsConfigSchema,
  },

  storage: pointsStorageSchema,

  commands: [
    {
      name: 'points',
      description: 'Check your points',
      options: [
        {
          name: 'user',
          description: 'User to check',
          type: ApplicationCommandOptionType.User,
          required: false,
        },
      ],
      execute: async (interaction: ChatInputCommandInteraction, context: PluginContext) => {
        const targetUser = interaction.options.getUser('user') || interaction.user;
        const storage = context.storage;

        const data = await storage.points.get({
          guildId: interaction.guild!.id,
          userId: targetUser.id,
        });

        const points = data?.total || 0;
        await interaction.reply(`${targetUser.username} has ${points} points!`);
      },
    },
  ],

  events: [
    {
      event: 'messageCreate',
      execute: async (context: PluginContext, message: Message) => {
        if (message.author.bot || !message.guild) return;

        const config = context.config as PointsConfig;
        const storage = context.storage;
        const guildId = message.guild.id;
        const userId = message.author.id;

        const data = await storage.points.get({ guildId, userId });
        const now = Date.now();

        if (!data) {
          await storage.points.set(
            { guildId, userId },
            { total: config.pointsPerMessage, lastMessage: now }
          );
        } else {
          const cooldownMs = config.cooldown * 1000;

          if (now - data.lastMessage >= cooldownMs) {
            await storage.points.set(
              { guildId, userId },
              {
                total: data.total + config.pointsPerMessage,
                lastMessage: now,
              }
            );
          }
        }
      },
    },
  ],

  onLoad: async (context: PluginContext) => {
    console.log('✅ Points System loaded');
  },
};

export default pointsPlugin;
```

### Example 2: Announcement System

```typescript
import { Plugin, z, PluginContext } from '@discord-bot-manager/shared';
import { ChatInputCommandInteraction, ApplicationCommandOptionType, EmbedBuilder, PermissionLevel } from 'discord.js';

const announcementConfigSchema = z.object({
  announcementChannelId: z
    .string()
    .describe('Announcement channel')
    .meta({
      uiType: 'channel-select',
      label: 'Announcement Channel',
    }),

  color: z
    .string()
    .default('#5865F2')
    .describe('Embed color')
    .meta({
      uiType: 'text',
      label: 'Embed Color (hex)',
    }),
});

type AnnouncementConfig = z.infer<typeof announcementConfigSchema>;

const announcementPlugin: Plugin = {
  metadata: {
    id: 'announcements',
    name: 'Announcements',
    version: '1.0.0',
    author: 'You',
    description: 'Send announcements to a designated channel',
    configSchema: announcementConfigSchema,
    dependencies: {
      required: ['permissions'],
    },
  },

  commands: [
    {
      name: 'announce',
      description: 'Send an announcement',
      permissions: {
        level: PermissionLevel.MODERATOR,
      },
      options: [
        {
          name: 'title',
          description: 'Announcement title',
          type: ApplicationCommandOptionType.String,
          required: true,
        },
        {
          name: 'message',
          description: 'Announcement message',
          type: ApplicationCommandOptionType.String,
          required: true,
        },
        {
          name: 'mention',
          description: 'Role to mention',
          type: ApplicationCommandOptionType.Role,
          required: false,
        },
      ],
      execute: async (interaction: ChatInputCommandInteraction, context: PluginContext) => {
        const config = context.config as AnnouncementConfig;

        const title = interaction.options.getString('title', true);
        const message = interaction.options.getString('message', true);
        const role = interaction.options.getRole('mention');

        const channel = await interaction.guild!.channels.fetch(config.announcementChannelId);

        if (!channel || !channel.isTextBased()) {
          await interaction.reply({
            content: '❌ Announcement channel not found or is not a text channel!',
            ephemeral: true,
          });
          return;
        }

        const embed = new EmbedBuilder()
          .setColor(config.color as any)
          .setTitle(title)
          .setDescription(message)
          .setAuthor({
            name: interaction.user.username,
            iconURL: interaction.user.displayAvatarURL(),
          })
          .setTimestamp();

        const content = role ? role.toString() : undefined;

        await channel.send({ content, embeds: [embed] });

        await interaction.reply({
          content: '✅ Announcement sent!',
          ephemeral: true,
        });
      },
    },
  ],

  onLoad: async (context: PluginContext) => {
    console.log('✅ Announcements plugin loaded');
  },
};

export default announcementPlugin;
```

---

## Best Practices

### 1. Error Handling

Always wrap risky operations in try-catch:

```typescript
execute: async (interaction, context) => {
  try {
    // Risky operation
    await doSomething();
    await interaction.reply('✅ Success!');
  } catch (error: any) {
    console.error('Command failed:', error.message);

    const errorMsg = '❌ An error occurred!';

    if (interaction.replied || interaction.deferred) {
      await interaction.editReply(errorMsg);
    } else {
      await interaction.reply({ content: errorMsg, ephemeral: true });
    }
  }
}
```

### 2. Validate User Input

Never trust user input:

```typescript
const amount = interaction.options.getInteger('amount', true);

if (amount <= 0) {
  await interaction.reply({
    content: '❌ Amount must be positive!',
    ephemeral: true
  });
  return;
}

if (amount > 1000) {
  await interaction.reply({
    content: '❌ Amount too large!',
    ephemeral: true
  });
  return;
}
```

### 3. Use Ephemeral Responses for Errors

```typescript
// ❌ BAD: Everyone sees the error
await interaction.reply('❌ You do not have permission!');

// ✅ GOOD: Only the user sees it
await interaction.reply({
  content: '❌ You do not have permission!',
  ephemeral: true
});
```

### 4. Check Guild Context

```typescript
if (!interaction.guild) {
  await interaction.reply({
    content: '❌ This command can only be used in a server!',
    ephemeral: true,
  });
  return;
}
```

### 5. Defer Long Operations

If your command takes >3 seconds, defer the reply:

```typescript
execute: async (interaction, context) => {
  // Defer immediately
  await interaction.deferReply();

  // Long operation (fetch data, complex calculation, etc.)
  const result = await longRunningOperation();

  // Edit the deferred reply
  await interaction.editReply(`Result: ${result}`);
}
```

### 6. Use TypeScript Types

```typescript
// Define config type
type MyConfig = z.infer<typeof myConfigSchema>;

// Type-cast context.config
const config = context.config as MyConfig;

// Now you get autocomplete and type safety!
config.myField // ✅ TypeScript knows about this
```

### 7. Clean Up Resources

```typescript
onUnload: async (context) => {
  // Clean up intervals, timers, etc.
  if (myInterval) {
    clearInterval(myInterval);
  }

  console.log('✅ Plugin cleaned up');
}
```

### 8. Log Important Actions

```typescript
await interaction.reply('✅ User banned!');
console.log(`[Moderation] ${interaction.user.tag} banned ${targetUser.tag} in ${interaction.guild.name}`);
```

### 9. Use Embeds for Rich Content

```typescript
import { EmbedBuilder } from 'discord.js';

const embed = new EmbedBuilder()
  .setColor(0x5865F2)
  .setTitle('📊 Statistics')
  .setDescription('Here are your stats')
  .addFields(
    { name: 'Points', value: '100', inline: true },
    { name: 'Rank', value: '#5', inline: true }
  )
  .setFooter({ text: 'Last updated' })
  .setTimestamp();

await interaction.reply({ embeds: [embed] });
```

### 10. Document Your Plugin

Add comments explaining complex logic:

```typescript
/**
 * Calculate user rank based on points
 * Uses binary search for O(log n) performance
 */
async function calculateRank(points: number): Promise<number> {
  // Implementation...
}
```

---

## Plugin Lifecycle

Understanding when hooks are called:

```
1. Bot starts
2. loadAllPlugins() - Load plugin files
3. registerPluginsWithApi() - Sync to database
4. syncPluginStatesFromApi() - Enable plugins for guilds
   └─> For each enabled plugin:
       ├─> enablePluginForGuild()
       ├─> onLoad() hook called
       └─> Commands registered with Discord

5. Runtime:
   - User runs /command → execute() called
   - Discord event fires → event handler called
   - Config updated via dashboard → onConfigUpdate() called
   - Plugin disabled → onUnload() called, commands unregistered

6. Bot shuts down
   - All plugins call onUnload()
   - Clean shutdown
```

---

## Debugging Tips

### Check Plugin Loaded

```bash
# Bot should log:
✓ Loaded plugin: My Plugin v1.0.0
```

### Check Plugin Enabled

```bash
# Bot should log:
✅ Enabled plugin my-plugin for guild 123456789
```

### Check Commands Registered

```bash
# Bot should log:
✅ Synced 5 commands for guild 123456789
```

In Discord:
- Type `/` and your command should appear in the autocomplete

### Common Issues

**Command not appearing:**
- Check bot has `applications.commands` scope
- Verify plugin is enabled for your guild
- Check for command name conflicts
- Look for registration errors in bot logs

**Permission errors:**
- Ensure Permissions plugin is enabled
- Check role IDs are correct in Permissions config
- Verify your role is configured as moderator/admin

**Storage not working:**
- Check storage schema is defined
- Verify you're using correct key fields
- Check for errors in bot logs

**Config not updating:**
- Check Zod schema is valid
- Verify meta fields for UI generation
- Check dashboard for errors

---

## Next Steps

1. **Study existing plugins** in `packages/bot/src/plugins/`
2. **Read Discord.js docs** at https://discord.js.org/
3. **Experiment** with the examples in this guide
4. **Build something cool** and share it!

Need help? Check the bot logs for detailed error messages, or review the existing plugin implementations for reference.

Happy coding! 🎉
