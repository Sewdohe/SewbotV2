# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

A modular Discord bot management system with a web-based configuration panel. Built as a Bun monorepo with four packages: shared (types/schemas/plugins), bot (Discord.js), api (Express + Prisma), and web (Next.js 14).

**Runtime:** This project uses [Bun](https://bun.sh), not Node.js/npm. All commands use `bun` instead of `npm`.

## Development Commands

### Starting Development
```bash
# All services at once
bun run dev

# Individual services (requires 3 terminals)
bun run dev:api    # Terminal 1: API on :3000
bun run dev:bot    # Terminal 2: Discord bot
bun run dev:web    # Terminal 3: Web UI on :3001
```

### Building
```bash
bun run build              # Build all packages
bun run build:shared       # Shared package (types/schemas/plugins)
bun run build:bot          # Bot package
bun run build:api          # API package
bun run build:web          # Web package
```

### Deployment
```bash
bun run setup              # First-time server setup (install + Prisma + build)
bun run update             # Pull latest code and rebuild (for updates)
bun run start              # Start all services (bot, API, web)
```

**Deployment Workflow:**
- Local: Commit and push to GitHub (`git push`)
- Server: Pull and rebuild (`bun run update`), then restart
- See `DEPLOYMENT.md` for complete setup instructions

### Database Operations
```bash
bun run prisma:push        # Push schema changes to DB (development)
bun run prisma:generate    # Generate Prisma client
bun run prisma:migrate     # Create migration
bun run prisma:studio      # Open Prisma Studio GUI
bun run prisma:seed        # Seed database with initial data
```

All Prisma commands run in `packages/api/`.

## Architecture

### Monorepo Structure
- **packages/shared/**: All plugins now live here (`src/plugins/`), plus shared types, Zod schemas, and utilities
- **packages/bot/**: Discord.js bot, PluginManager, CommandManager, event handlers
- **packages/api/**: Express server, Prisma ORM, Discord OAuth, bot-API event polling
- **packages/web/**: Next.js 14 (App Router), dynamic plugin UI loading

### Critical Architecture Principle: Self-Contained Plugins

**All plugins MUST be completely self-contained within their plugin directory.** This is the fundamental design principle of the system.

#### Plugin Location
Plugins are in `packages/shared/src/plugins/[plugin-name]/`:
```
packages/shared/src/plugins/
├── reaction-roles/
│   ├── index.ts           # Bot logic, API methods, commands, events
│   ├── ui.tsx            # React component for web interface (optional)
│   └── EmojiPicker.tsx   # Additional UI components (optional)
├── economy/
│   └── index.ts
└── index.ts              # Central registry exporting allPlugins array
```

#### Plugin Structure
```typescript
const myPlugin: Plugin = {
  metadata: { id, name, version, author, description, configSchema, dependencies },
  storage: PluginStorageSchema,      // Database schema
  commands: PluginCommand[],         // Slash commands
  events: PluginEvent[],             // Discord event handlers

  // NEW: Define HTTP API routes
  apiRoutes: [
    { method: 'GET', path: 'items', handler: 'listItems' },
    { method: 'POST', path: 'items', handler: 'createItem' },
  ],

  // NEW: Define web UI pages
  webRoutes: [
    { path: '', label: 'My Plugin', icon: '🎯' }
  ],

  // API methods (called by bot with Discord client access)
  api: (context: PluginContext) => ({
    listItems: async () => { /* implementation */ },
    createItem: async (name: string) => { /* implementation */ },
  }),

  onLoad: async (context) => {},
  onUnload: async (context) => {},
  onConfigUpdate: async (context) => {},
};
```

#### How Plugin APIs Work

**Critical:** Plugin API methods require the Discord.js client, so they MUST run in the bot process, not the API server.

**Flow:**
1. Web UI calls: `POST /guilds/123/plugins/my-plugin/api/items`
2. API server (`packages/api/src/routes/plugin-api.ts`) validates the route
3. API creates a `PLUGIN_API_CALL` event in the database
4. Bot polls events, receives `PLUGIN_API_CALL`
5. Bot's PluginManager calls the plugin's API method with full Discord client access
6. Plugin executes the operation (e.g., creating a Discord message)

**Why event-based?** Plugin methods need Discord.js client (fetching channels, roles, sending messages), which only the bot has access to. The web/API layer cannot directly call these methods.

#### Plugin UI Components

**Convention:** Export a default React component from `ui.tsx`:
```typescript
// packages/shared/src/plugins/my-plugin/ui.tsx
export default function MyPluginPage({ guildId }: { guildId: string }) {
  // Fetch data via plugin API routes
  fetch(`/api/guilds/${guildId}/plugins/my-plugin/api/items`)

  return <div>{/* Your UI */}</div>;
}
```

The web app dynamically imports this at: `/dashboard/[guildId]/plugins/[pluginId]/[path]`

#### Adding a New Plugin

1. Create directory: `packages/shared/src/plugins/my-plugin/`
2. Create `index.ts` with plugin definition
3. (Optional) Create `ui.tsx` for web interface
4. Register in `packages/shared/src/plugins/index.ts`:
   ```typescript
   import myPlugin from './my-plugin';
   export const allPlugins = [..., myPlugin];
   ```
5. Done! No changes needed outside the plugin directory.

**Never:**
- Create API routes in `packages/api/src/routes/` for plugins
- Create web pages in `packages/web/src/app/` for plugins
- Add plugin-specific methods to the global API client
- Modify core files to support a plugin

### Bot-API Communication

The bot and API communicate via **polling** (WebSocket coming later):
- Bot polls `GET /bot/events` every 30 seconds
- API creates events (`BotEvent` table) for config updates, plugin enable/disable, API calls
- Bot processes events and acknowledges them
- Event types: `CONFIG_UPDATE`, `PLUGIN_ENABLE`, `PLUGIN_DISABLE`, `PLUGIN_API_CALL`

**Important:** The bot does NOT expose an HTTP server. All plugin API calls must go through the event system.

### Plugin System Deep Dive

**PluginManager** (`packages/bot/src/core/PluginManager.ts`):
- Loads plugins from `allPlugins` array in shared package
- Manages per-guild plugin state (enabled/disabled, config)
- Creates PluginContext for each plugin with: config, storage, plugins registry, Discord client
- Handles plugin lifecycle: onLoad, onUnload, onConfigUpdate
- Executes plugin commands and events
- **Processes `PLUGIN_API_CALL` events to invoke plugin API methods**

**PluginContext:**
```typescript
interface PluginContext {
  guildId: string;
  config: any;              // Plugin's guild-specific config
  storage: PluginStorage;   // Type-safe storage API
  plugins: PluginRegistry;  // Access other plugins' APIs
  client: Client;           // Discord.js client
}
```

**Plugin Storage:**
- Defined via `PluginStorageSchema` using simple schema objects
- Automatically creates Prisma models with composite keys and indexes
- Accessed via `context.storage.[collection].get/set/delete/findMany/count`
- Example:
  ```typescript
  storage: {
    userPoints: {
      key: ['guildId', 'userId'],
      fields: { points: 'number', lastActive: 'number' },
      indexes: ['points'],
    },
  }
  ```

**Inter-Plugin Communication:**
```typescript
// In plugin A
api: (context) => ({
  doSomething: async () => { /* ... */ },
})

// In plugin B
const pluginAAPI = context.plugins.getAPI<PluginAAPI>('plugin-a');
if (pluginAAPI) {
  await pluginAAPI.doSomething();
}
```

### Configuration System

Uses Zod schemas with `.meta()` for auto-generated forms:

```typescript
const configSchema = z.object({
  channelId: z.string().meta({
    uiType: 'channel-select',
    label: 'Target Channel',
    helpText: 'Where to send messages',
  }),

  message: z.string().max(2000).meta({
    uiType: 'textarea',
    label: 'Message Content',
    showIf: { field: 'enabled', equals: true },  // Conditional rendering
  }),

  color: z.string().regex(/^#[0-9A-F]{6}$/i).meta({
    uiType: 'color-picker',
  }),
});
```

Supported `uiType` values:
- `text`, `textarea`, `number`, `slider`, `checkbox`
- `select`, `color-picker`
- `channel-select`, `role-select`, `role-multi-select`

The web app's `ConfigField` component (`packages/web/src/components/ConfigField.tsx`) parses these schemas and renders appropriate inputs.

### Database Schema (Prisma)

Key models:
- **User**: Discord OAuth users
- **Session**: Express sessions
- **Guild**: Discord servers
- **Plugin**: Available plugins (seeded from code)
- **GuildPluginConfig**: Per-guild plugin configuration
- **PluginStorage**: Generic JSON storage for all plugins
- **BotEvent**: Event queue for bot-API communication

Plugin storage is normalized: `pluginId + collectionName + JSON data + composite key fields`.

## Common Workflows

### Adding a Custom UI Field Type

1. Extend the Zod meta type in `packages/shared/src/utils/zodExtensions.ts`
2. Update `packages/web/src/components/ConfigField.tsx` to render the new type
3. Add the type to the supported `uiType` union in type definitions

### Debugging Plugin Issues

1. Check bot logs for plugin load errors
2. Verify plugin is enabled for the guild in Prisma Studio
3. Check `BotEvent` table for pending events
4. Test plugin API methods directly via `PLUGIN_API_CALL` events
5. Ensure Discord client has required intents and permissions

### Working with the Shared Package

**Important:** The shared package builds directly from source (`main: "./src/index.ts"`) instead of compiling to dist. This is because:
- It contains both TypeScript and React (TSX) code
- Bot and API use Bun's bundler which handles TypeScript natively
- Web app imports plugin UI via dynamic imports at runtime

**Plugin imports:** Plugins in shared package use relative imports:
```typescript
// In packages/shared/src/plugins/my-plugin/index.ts
import { Plugin, PluginContext } from '../..';  // NOT '@discord-bot-manager/shared'
```

## Key Files Reference

- `DEPLOYMENT.md` - Complete deployment guide (Git-based workflow)
- `packages/bot/PLUGIN_GUIDE.md` - Comprehensive plugin development guide
- `packages/shared/src/types/plugin.ts` - Core plugin type definitions
- `packages/shared/src/plugins/index.ts` - Central plugin registry
- `packages/bot/src/core/PluginManager.ts` - Plugin lifecycle management
- `packages/api/src/routes/plugin-api.ts` - Generic plugin API router
- `packages/web/src/app/dashboard/[guildId]/plugins/[pluginId]/[...path]/page.tsx` - Dynamic plugin UI loader
- `packages/api/prisma/schema.prisma` - Database schema

## Environment Variables

**Required for all services:**
- `DISCORD_TOKEN` (bot)
- `DISCORD_CLIENT_ID` (api)
- `DISCORD_CLIENT_SECRET` (api)
- `API_KEY` (shared secret for bot-API auth)
- `SESSION_SECRET` (api)
- `DATABASE_URL` (api)

See README.md for complete `.env` examples.
