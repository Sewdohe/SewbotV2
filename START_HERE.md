# 🚀 Discord Bot Manager - Start Here!

Welcome to your new Discord Bot Manager! This guide will help you get started quickly.

## 📚 Documentation Guide

Choose your path based on your needs:

### Quick Setup (5 minutes)
**→ [QUICKSTART.md](./QUICKSTART.md)**
- Fastest way to get running
- Step-by-step commands only
- Perfect if you know what you're doing

### Detailed Setup (15 minutes)
**→ [SETUP.md](./SETUP.md)**
- Complete walkthrough with explanations
- Screenshots and troubleshooting
- Perfect for first-time setup

### Understanding the Project
**→ [README.md](./README.md)**
- Full project documentation
- Architecture overview
- Plugin development guide
- All available commands

### About Bun
**→ [BUN.md](./BUN.md)**
- Why we use Bun instead of npm
- Performance comparisons
- Tips and troubleshooting

### Migration Info
**→ [MIGRATION_TO_BUN.md](./MIGRATION_TO_BUN.md)**
- What changed to support Bun
- Benefits and benchmarks
- Compatibility notes

## ⚡ Quick Start (TL;DR)

If you just want to run it NOW:

```bash
# 1. Install Bun
curl -fsSL https://bun.sh/install | bash

# 2. Install dependencies
bun install

# 3. Copy environment files
cp packages/api/.env.example packages/api/.env
cp packages/bot/.env.example packages/bot/.env
cp packages/web/.env.example packages/web/.env

# 4. Edit .env files with your Discord credentials
# (Get them from https://discord.com/developers/applications)

# 5. Setup database
cd packages/api && bun run prisma:push && bun run prisma:seed && cd ../..

# 6. Build shared package
bun run build:shared

# 7. Start everything
bun run dev
```

Then:
- Open http://localhost:3001
- Login with Discord
- Configure your bot!

## 🎯 What You Need

Before starting, make sure you have:

1. **Bun installed** (not Node.js!)
   ```bash
   curl -fsSL https://bun.sh/install | bash
   ```

2. **Discord Bot Token**
   - Go to [Discord Developer Portal](https://discord.com/developers/applications)
   - Create an application
   - Create a bot and copy the token

3. **Discord OAuth Credentials**
   - Same application as above
   - Get Client ID and Client Secret
   - Add redirect: `http://localhost:3000/auth/callback`

## 📁 Project Structure

```
discord-bot-manager/
├── packages/
│   ├── shared/          # Shared types and utilities
│   ├── bot/             # Discord bot with plugin system
│   ├── api/             # Express API with Discord OAuth
│   └── web/             # Next.js web panel
├── README.md            # Main documentation
├── SETUP.md             # Detailed setup guide
├── QUICKSTART.md        # 5-minute quick start
├── BUN.md               # About Bun
└── START_HERE.md        # This file!
```

## 🔥 Key Features

- **Web Panel Configuration** - No code changes needed to configure
- **Plugin System** - Easy to add new features
- **Zod-Powered Forms** - Auto-generated from schemas
- **Per-Guild Settings** - Different config for each server
- **Hot Reload** - Changes apply instantly
- **Discord OAuth** - Secure authentication
- **Blazing Fast** - Powered by Bun

## 🤔 Common Questions

### Why Bun instead of npm?
Bun is 10-100x faster for package installation and has built-in TypeScript support. See [BUN.md](./BUN.md) for details.

### Can I use npm instead?
Yes! The project is npm-compatible. Just use `npm` instead of `bun` in all commands. But you'll be slower.

### Do I need to know TypeScript?
Not to use it! But knowing TypeScript helps if you want to create plugins.

### How do I create a plugin?
Check the example in `packages/bot/src/plugins/welcome-message/` and see the plugin development section in [README.md](./README.md).

### Where's the database?
SQLite file at `packages/api/dev.db`. You can view it with Prisma Studio:
```bash
bun run prisma:studio
```

## 🐛 Troubleshooting

### Bot won't start
- Check `DISCORD_TOKEN` in `packages/bot/.env`
- Make sure intents are enabled in Discord Developer Portal

### Can't login to web panel
- Check `DISCORD_CLIENT_ID` and `DISCORD_CLIENT_SECRET` in `packages/api/.env`
- Verify redirect URI is `http://localhost:3000/auth/callback`

### Database errors
- Delete `packages/api/dev.db` and run `bun run prisma:push` again

### Ports already in use
- Change `PORT` in environment files (default: 3000 for API, 3001 for web)

## 🆘 Need Help?

1. Check the documentation files above
2. Look at the example welcome plugin
3. Read the console error messages
4. Check environment variables

## 🎉 Next Steps

After getting it running:

1. **Invite your bot to a server**
   - Discord Developer Portal → OAuth2 → URL Generator
   - Select `bot` and `applications.commands` scopes
   - Add permissions
   - Use the generated URL

2. **Login to the web panel**
   - http://localhost:3001
   - Login with Discord
   - Select your server

3. **Enable and configure plugins**
   - Enable the Welcome Message plugin
   - Configure it for your server
   - Test by having someone join

4. **Create your own plugin**
   - Copy the welcome-message plugin as a template
   - Modify it for your needs
   - Add it to the seed script

## 📖 Documentation Hierarchy

1. **START_HERE.md** (this file) - Overview and quick links
2. **QUICKSTART.md** - Minimal steps to run
3. **SETUP.md** - Detailed walkthrough
4. **README.md** - Complete reference
5. **BUN.md** - Bun-specific info
6. **MIGRATION_TO_BUN.md** - What changed for Bun

## 🌟 Features Showcase

### Dynamic Forms
Define a Zod schema in your plugin, get a beautiful form automatically:
```typescript
const schema = z.object({
  channelId: z.string().meta({ uiType: 'channel-select' }),
  message: z.string().meta({ uiType: 'textarea' }),
  color: z.string().meta({ uiType: 'color-picker' }),
});
```

### Hot Config Updates
Change settings in the web panel, they apply immediately to the bot. No restart needed!

### Per-Guild Configuration
Each Discord server can have completely different settings. One config, many servers.

### Plugin System
Want to add a feature? Create a plugin. Want to remove a feature? Disable the plugin.

## 🏁 Ready to Start?

Choose your path:
- **Fast**: [QUICKSTART.md](./QUICKSTART.md) → Get running in 5 minutes
- **Detailed**: [SETUP.md](./SETUP.md) → Follow step-by-step guide
- **Learn**: [README.md](./README.md) → Understand the architecture

Happy coding! 🚀
