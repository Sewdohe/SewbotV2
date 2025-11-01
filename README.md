# Discord Bot Manager

A modular Discord bot with web panel configuration. Built with TypeScript, Discord.js, Next.js, Prisma, and powered by Bun.

> 🚀 **New here?** Start with [START_HERE.md](./START_HERE.md) for a quick overview and links to setup guides!

## Features

- 🎛️ **Web Panel Configuration** - Configure your bot through a beautiful web interface
- 🔌 **Plugin System** - Modular architecture with easy plugin development
- 🔄 **Real-time Updates** - Changes take effect immediately via polling (WebSocket coming soon)
- 🎨 **Dynamic Forms** - Auto-generated configuration forms from Zod schemas
- 🔐 **Discord OAuth** - Secure authentication with Discord
- 📊 **Per-Guild Configuration** - Different settings for each server

## Architecture

```
discord-bot-manager/
├── packages/
│   ├── shared/          # Shared types, schemas, utilities
│   ├── bot/             # Discord bot with plugin system
│   ├── api/             # Express API with Discord OAuth
│   └── web/             # Next.js web panel
└── README.md
```

## Prerequisites

- [Bun](https://bun.sh) (latest version) - Fast JavaScript runtime and package manager
- Discord Bot Token
- Discord OAuth Application

> **Why Bun?** This project uses Bun for its blazing fast package management and built-in TypeScript support. See [BUN.md](./BUN.md) for more details and performance comparisons.

## Quick Start

### 1. Install Bun

If you haven't already:
```bash
curl -fsSL https://bun.sh/install | bash
```

### 2. Clone and Install

```bash
bun install
```

### 2. Set Up Discord Application

1. Go to [Discord Developer Portal](https://discord.com/developers/applications)
2. Create a new application
3. Go to "Bot" section:
   - Create a bot
   - Copy the bot token
   - Enable "Message Content Intent" and "Server Members Intent"
4. Go to "OAuth2" section:
   - Add redirect URI: `http://localhost:3000/auth/callback`
   - Copy Client ID and Client Secret

### 3. Configure Environment Variables

**API (`packages/api/.env`):**
```env
DATABASE_URL="file:./dev.db"
DISCORD_CLIENT_ID="your_discord_client_id"
DISCORD_CLIENT_SECRET="your_discord_client_secret"
DISCORD_REDIRECT_URI="http://localhost:3000/auth/callback"
PORT=3000
API_KEY="your_secure_api_key_for_bot"
SESSION_SECRET="your_session_secret_here"
FRONTEND_URL="http://localhost:3001"
DISCORD_BOT_TOKEN="your_discord_bot_token"
NODE_ENV="development"
```

**Bot (`packages/bot/.env`):**
```env
DISCORD_TOKEN="your_discord_bot_token"
API_URL="http://localhost:3000"
API_KEY="your_secure_api_key_for_bot"
TRANSPORT="polling"
POLLING_INTERVAL="30000"
NODE_ENV="development"
```

**Web (`packages/web/.env`):**
```env
NEXT_PUBLIC_API_URL="http://localhost:3000"
NODE_ENV="development"
```

### 4. Initialize Database

```bash
cd packages/api
bun run prisma:push
bun run prisma:seed
cd ../..
```

### 5. Build Shared Package

```bash
bun run build:shared
```

### 6. Start Development Servers

```bash
# Terminal 1 - API
bun run dev:api

# Terminal 2 - Bot
bun run dev:bot

# Terminal 3 - Web
bun run dev:web
```

Or run all at once:
```bash
bun run dev
```

### 7. Invite Bot to Your Server

1. Go to Discord Developer Portal → Your Application → OAuth2 → URL Generator
2. Select scopes: `bot`, `applications.commands`
3. Select bot permissions: `Send Messages`, `Embed Links`, `Manage Roles`, etc.
4. Copy the generated URL and open it to invite the bot

### 8. Access Web Panel

1. Open http://localhost:3001
2. Click "Login with Discord"
3. Select your server
4. Configure plugins!

## Project Structure

### Shared Package (`packages/shared`)
- **Types**: TypeScript interfaces for plugins, events, config
- **Schemas**: Zod validation schemas
- **Utils**: Schema parser for dynamic form generation

### Bot Package (`packages/bot`)
- **Core**: Plugin manager, command manager, event manager
- **API**: Transport layer (polling/WebSocket), API client
- **Plugins**: Built-in plugins (welcome-message, etc.)

### API Package (`packages/api`)
- **Routes**: Auth, guilds, plugins, bot endpoints
- **Services**: Discord OAuth, event system
- **Prisma**: Database schema and migrations

### Web Package (`packages/web`)
- **App**: Next.js 14 app router pages
- **Components**: Dynamic config form components
- **Lib**: API client

## Creating a Plugin

Here's a simple example plugin:

```typescript
// packages/bot/src/plugins/my-plugin/index.ts
import { Plugin } from '@discord-bot-manager/shared';
import { z } from 'zod';

const configSchema = z.object({
  enabled: z.boolean().default(true),
  message: z.string().default('Hello!').meta({
    uiType: 'textarea',
    label: 'Message',
  }),
});

const myPlugin: Plugin = {
  metadata: {
    id: 'my-plugin',
    name: 'My Plugin',
    version: '1.0.0',
    author: 'Your Name',
    description: 'Does something cool',
    configSchema,
  },

  events: [
    {
      event: 'messageCreate',
      execute: async (config, message) => {
        if (!config.enabled) return;
        if (message.content === '!hello') {
          await message.reply(config.message);
        }
      },
    },
  ],
};

export default myPlugin;
```

Then register it in the Prisma seed file and restart the bot!

## Available Scripts

```bash
# Development
bun run dev              # Start all services
bun run dev:bot          # Start bot only
bun run dev:api          # Start API only
bun run dev:web          # Start web only

# Build
bun run build            # Build all packages
bun run build:shared     # Build shared package
bun run build:bot        # Build bot
bun run build:api        # Build API
bun run build:web        # Build web

# Database
bun run prisma:generate  # Generate Prisma client
bun run prisma:migrate   # Run migrations
bun run prisma:studio    # Open Prisma Studio
bun run prisma:push      # Push schema to database
bun run prisma:seed      # Seed database

# Linting
bun run lint             # Lint all packages
bun run format           # Format code with Prettier
```

## Configuration System

The bot uses Zod schemas for type-safe configuration with automatic form generation:

```typescript
const configSchema = z.object({
  // Text input
  name: z.string().min(1).max(100),

  // Textarea
  description: z.string().max(2000).meta({ uiType: 'textarea' }),

  // Number with slider
  count: z.number().min(0).max(100).meta({ uiType: 'slider' }),

  // Boolean checkbox
  enabled: z.boolean().default(true),

  // Discord channel select
  channelId: z.string().meta({ uiType: 'channel-select' }),

  // Discord role select
  roleId: z.string().optional().meta({ uiType: 'role-select', nullable: true }),

  // Color picker
  color: z.string().regex(/^#[0-9A-F]{6}$/i).meta({ uiType: 'color-picker' }),

  // Conditional field (only shown if enabled is true)
  message: z.string().meta({
    showIf: { field: 'enabled', equals: true }
  }),
});
```

## Database Schema

- **User**: Discord users who log in to the web panel
- **Session**: User sessions
- **Guild**: Discord servers with the bot
- **Plugin**: Available plugins
- **GuildPluginConfig**: Plugin configuration per guild
- **BotEvent**: Events for bot-API communication (polling)

## Transport Layer

The bot communicates with the API via a pluggable transport system:

- **Polling** (default): Bot polls API every 30 seconds for updates
- **WebSocket** (coming soon): Real-time bidirectional communication

To switch transports, just change the `TRANSPORT` env var!

## Deployment

### Production Build

```bash
bun run build
```

### Environment Variables

Make sure to update all `.env` files for production:
- Use production database URL
- Set `NODE_ENV=production`
- Use secure session secrets
- Update redirect URIs

### Running in Production

```bash
# API
cd packages/api
bun start

# Bot
cd packages/bot
bun start

# Web
cd packages/web
bun start
```

## Roadmap

- [ ] WebSocket transport implementation
- [ ] Plugin marketplace
- [ ] Command system (slash commands)
- [ ] Role-based permissions in web panel
- [ ] Audit logs
- [ ] More built-in plugins (moderation, logging, etc.)
- [ ] Plugin hot-reloading
- [ ] Multi-language support

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## License

MIT License - feel free to use this project for your own bots!

## Support

If you encounter any issues or have questions:
1. Check the documentation
2. Look at existing plugins for examples
3. Open an issue on GitHub

## Why Bun?

This project uses [Bun](https://bun.sh) instead of npm/Node.js for several reasons:

- ⚡ **10-100x faster** package installation
- 🔥 **Instant hot-reload** during development
- 📦 **Built-in TypeScript** support (no build step needed in dev)
- 🎯 **Drop-in replacement** for npm with better DX

For detailed information, performance comparisons, and troubleshooting, see [BUN.md](./BUN.md).

## Acknowledgments

- Powered by [Bun](https://bun.sh) - Fast JavaScript runtime
- Built with [Discord.js](https://discord.js.org/)
- UI powered by [Next.js](https://nextjs.org/) and [Tailwind CSS](https://tailwindcss.com/)
- Database with [Prisma](https://www.prisma.io/)
- Validation with [Zod](https://zod.dev/)
