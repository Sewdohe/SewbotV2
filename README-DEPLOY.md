# 🚀 Simple Deployment Guide

## Quick Start (Development)

1. **Install dependencies:**
   ```bash
   bun install
   ```

2. **Create .env files:**
   ```bash
   bash setup-env.sh
   ```
   Then edit the created files with your actual credentials.

3. **Build everything:**
   ```bash
   bun run build
   ```

4. **Setup database:**
   ```bash
   cd packages/api
   bun x prisma db push
   cd ../..
   ```

5. **Start the bot:**
   ```bash
   bun run start
   ```

That's it! Your bot should be running.

---

## Production Deployment (Pterodactyl/VPS)

### First Time Setup

1. **Upload and extract:**
   ```bash
   # Build on local machine
   bash build.sh

   # Upload deploy.zip to server and extract
   unzip -o deploy.zip
   ```

2. **Install dependencies:**
   ```bash
   bun install
   ```

3. **Create .env files in these locations:**
   - `packages/api/.env`
   - `packages/bot/.env`
   - `packages/web/.env`

   See below for what goes in each file.

4. **Generate Prisma client:**
   ```bash
   cd packages/api
   bun x prisma generate
   cd ../..
   ```

5. **Setup database:**
   ```bash
   cd packages/api
   bun x prisma db push
   cd ../..
   ```

6. **Build web app (with your production .env):**
   ```bash
   cd packages/web
   bun run build
   cd ../..
   ```

7. **Start the bot:**
   ```bash
   bun run start
   ```

### Updating Existing Deployment

1. **Upload new code:**
   ```bash
   # On local machine
   bash build.sh

   # On server
   unzip -o deploy.zip
   ```

2. **Reinstall dependencies (if package.json changed):**
   ```bash
   bun install
   ```

3. **Restart:**
   ```bash
   # Just restart - your .env and database are safe
   bun run start
   ```

---

## Environment Files

### packages/api/.env
```env
# Database (SQLite for dev, your DB for production)
DATABASE_URL="file:./dev.db"

# Session secret (generate a random string)
SESSION_SECRET="your-random-secret-here"

# Discord OAuth
DISCORD_CLIENT_ID="your-discord-application-id"
DISCORD_CLIENT_SECRET="your-discord-client-secret"
DISCORD_BOT_TOKEN="your-bot-token"

# Frontend URL
FRONTEND_URL="http://localhost:3002"

# Bot API Key (must match bot .env)
BOT_API_KEY="make-this-a-secure-random-string"
```

### packages/bot/.env
```env
# Discord
DISCORD_TOKEN="your-bot-token"
DISCORD_CLIENT_ID="your-discord-application-id"

# API Connection
API_URL="http://localhost:3001"
API_KEY="make-this-a-secure-random-string"
TRANSPORT="polling"
POLLING_INTERVAL="30000"
```

### packages/web/.env
```env
# API URL
NEXT_PUBLIC_API_URL="http://localhost:3001"
```

---

## Troubleshooting

### Plugins won't enable / "Plugin not registered"

This usually means the bot can't talk to the API. Check:

1. **API is running:** Make sure the API server started successfully
2. **API_KEY matches:** The `BOT_API_KEY` in `packages/api/.env` must match `API_KEY` in `packages/bot/.env`
3. **API_URL is correct:** Should be `http://localhost:3001` for local, or your actual API URL for production

### Environment variables not loading

1. **Check .env file location:**
   - Should be `packages/api/.env` (NOT `packages/api/dist/.env`)
   - Should be `packages/bot/.env` (NOT `packages/bot/dist/.env`)

2. **Run from correct directory:**
   ```bash
   # Make sure you're in the project root
   pwd  # Should show /path/to/sewbotv2

   # Then run
   bun run start
   ```

3. **Check .env file syntax:**
   - No spaces around `=`
   - No quotes needed for simple strings
   - Use quotes for strings with spaces

### Database issues

```bash
# Reset database (WARNING: deletes all data)
cd packages/api
rm -f dev.db
bun x prisma db push
cd ../..
```

### Still not working?

1. **Check logs:** Look for error messages when starting
2. **Verify build:** Run `bun run build` to ensure everything compiled
3. **Check ports:** Make sure ports 3001, 3002 aren't already in use

---

## Pterodactyl Startup Command

Your Pterodactyl startup command should simply be:

```bash
bun run start
```

**DO NOT** use:
- ❌ `bash deploy-server.sh && bun run start` (this resets the database!)
- ❌ `bash start.sh` (old script)

Just use `bun run start` and everything will work.

---

## File Structure

```
.
├── packages/
│   ├── api/
│   │   ├── .env          ← YOUR API ENV FILE
│   │   ├── dist/         ← Built code runs from here
│   │   ├── src/          ← Source code
│   │   └── dev.db        ← SQLite database (if using file DB)
│   ├── bot/
│   │   ├── .env          ← YOUR BOT ENV FILE
│   │   ├── dist/         ← Built code runs from here
│   │   └── src/          ← Source code
│   └── web/
│       ├── .env          ← YOUR WEB ENV FILE
│       ├── .next/        ← Built web app
│       └── src/          ← Source code
├── build.sh              ← Build deployment package
├── setup-env.sh          ← Create .env templates
└── run.sh                ← Simple start script

```

**The .env files go in the package roots (next to dist/, not inside dist/)**
