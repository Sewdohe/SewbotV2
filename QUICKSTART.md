# Quick Start

Get your Discord Bot Manager up and running in 5 minutes!

## Prerequisites
- [Bun](https://bun.sh) (latest version)
- Discord Bot Token ([Get one here](https://discord.com/developers/applications))

Install Bun if needed:
```bash
curl -fsSL https://bun.sh/install | bash
```

## 1. Install
```bash
bun install
```

## 2. Configure

Copy `.env.example` to `.env` in each package and fill in your Discord credentials:

```bash
# API
cp packages/api/.env.example packages/api/.env

# Bot
cp packages/bot/.env.example packages/bot/.env

# Web
cp packages/web/.env.example packages/web/.env
```

**Required values:**
- `DISCORD_TOKEN` - Your bot token
- `DISCORD_CLIENT_ID` - Your OAuth client ID
- `DISCORD_CLIENT_SECRET` - Your OAuth client secret
- `API_KEY` - Any random secure string (must match in both bot and API)
- `SESSION_SECRET` - Any random secure string

## 3. Setup Database
```bash
cd packages/api
bun run prisma:push
bun run prisma:seed
cd ../..
```

## 4. Build Shared
```bash
bun run build:shared
```

## 5. Start Everything
```bash
bun run dev
```

Enjoy the blazing fast hot-reload with Bun! ⚡

## 6. Use It!

1. Invite bot: https://discord.com/developers/applications → OAuth2 → URL Generator
   - Scopes: `bot`, `applications.commands`
   - Permissions: Send Messages, Embed Links, etc.

2. Open web panel: http://localhost:3001

3. Login with Discord and configure plugins!

## Need Help?

See [SETUP.md](./SETUP.md) for detailed instructions.
