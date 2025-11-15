# Deployment Guide

This project uses Git-based deployment. **No more deploy.zip uploads!**

## Quick Start

**Local development:**
```bash
git add .
git commit -m "Your changes"
git push
```

**On server:**
```bash
bun run update  # Pull latest, rebuild, ready to restart
```

---

## First-Time Server Setup

### 1. Clone Repository

```bash
cd /home/container  # or your server directory
git clone https://github.com/YOUR_USERNAME/sewbotv2.git .
```

### 2. Create Environment Files

Create three `.env` files from the examples:

**packages/api/.env:**
```bash
DATABASE_URL="file:./production.db"
SESSION_SECRET="random-secret-key-here"
DISCORD_CLIENT_ID="your-discord-app-id"
DISCORD_CLIENT_SECRET="your-discord-client-secret"
DISCORD_BOT_TOKEN="your-bot-token-here"
FRONTEND_URL="http://your-server-ip:3001"
BOT_API_KEY="secure-random-string"
```

**packages/bot/.env:**
```bash
DISCORD_TOKEN="your-bot-token-here"
DISCORD_CLIENT_ID="your-discord-app-id"
API_URL="http://localhost:3033"
API_KEY="same-as-bot-api-key-above"
TRANSPORT="polling"
POLLING_INTERVAL="30000"
```

**packages/web/.env:**
```bash
NEXT_PUBLIC_API_URL="http://your-server-ip:3033"
```

### 3. Run Setup

```bash
bun run setup
```

This will:
- Install all dependencies
- Generate Prisma client
- Setup the database
- Build all packages (bot, api, web)

### 4. Start the Bot

```bash
bun run start
```

Or set this as your Pterodactyl startup command.

---

## Updating Your Deployment

### Simple Update (Recommended)

```bash
bun run update
```

This pulls the latest code, installs dependencies, regenerates Prisma client, and rebuilds everything.

Then restart your bot (via Pterodactyl panel or `bun run start`).

---

## Pterodactyl Configuration

### Recommended Setup

- **Docker Image:** `ghcr.io/parkervcp/yolks:bun_latest`
- **Startup Command:** `bun run start`
- **Installation:** Clone from Git, create .env files, run `bun run setup`

---

## Scripts Reference

| Script | What It Does |
|--------|--------------|
| `bun run setup` | First-time setup (install, Prisma, DB, build) |
| `bun run update` | Pull latest + rebuild |
| `bun run start` | Start all services (bot, API, web) |
| `bun run build` | Build all packages |
| `bun run prisma:generate` | Generate Prisma client |
| `bun run prisma:push` | Push schema changes to DB |
