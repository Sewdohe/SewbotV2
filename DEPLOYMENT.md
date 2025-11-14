# Deployment Guide

## 🚀 First-Time Deployment to Pterodactyl

### Step 1: Build the deployment package
On your local machine:
```bash
bash build.sh
```

This creates `deploy.zip` with all compiled code and dependencies.

### Step 2: Upload to server
1. Upload `deploy.zip` to your Pterodactyl server
2. Unzip the package:
   ```bash
   unzip -o deploy.zip
   ```

### Step 3: Configure environment variables
Create `.env` files in these directories (at the package root level):

**`packages/api/.env`:**
```env
DATABASE_URL="your-database-url"
SESSION_SECRET="random-secret-key"
DISCORD_CLIENT_ID="your-discord-app-id"
DISCORD_CLIENT_SECRET="your-discord-client-secret"
DISCORD_BOT_TOKEN="your-bot-token"
FRONTEND_URL="https://your-domain.com"
```

**`packages/bot/.env`:**
```env
DISCORD_TOKEN="your-bot-token"
DISCORD_CLIENT_ID="your-discord-app-id"
API_URL="http://localhost:3001"
API_KEY="your-api-key"
TRANSPORT="polling"
```

**`packages/web/.env`:**
```env
NEXT_PUBLIC_API_URL="http://localhost:3001"
```

### Step 4: Run first-time setup
⚠️ **ONLY RUN THIS ONCE!**
```bash
bash deploy-server.sh
```

This script will:
- Set up the database schema
- Build the web app with your production `.env`

It will ask for confirmation before running.

### Step 5: Set startup command
In Pterodactyl, set your startup command to:
```bash
bun run start
```

⚠️ **DO NOT** use `bash deploy-server.sh && bun run start` as the startup command!

## 🔄 Updating an Existing Deployment

When you want to deploy code updates:

### Step 1: Build new package
On your local machine:
```bash
bash build.sh
```

### Step 2: Upload and unzip
```bash
unzip -o deploy.zip
```

### Step 3: Restart the bot
Just restart the bot in Pterodactyl. Your configs and database will be preserved.

**DO NOT** run `deploy-server.sh` again unless you want to reset the database!

## 🗃️ Database Migrations

If you need to update the database schema:

1. Update the Prisma schema in `packages/api/prisma/schema.prisma`
2. Create a migration:
   ```bash
   cd packages/api
   bun x prisma migrate dev --name your_migration_name
   ```
3. Deploy the migration on the server:
   ```bash
   cd packages/api
   bun x prisma migrate deploy
   ```

## 🛑 Troubleshooting

### "All my configs are gone after restart!"
- Make sure your Pterodactyl startup command is **only** `bun run start`
- If it includes `bash deploy-server.sh`, remove that part
- `deploy-server.sh` should only be run once during initial setup

### "Environment variables not loading" / "DISCORD_TOKEN is missing"
- Ensure `.env` files are in the correct locations:
  - `packages/api/.env` (NOT in `packages/api/dist/.env`)
  - `packages/bot/.env` (NOT in `packages/bot/dist/.env`)
  - `packages/web/.env`
- The code looks for `.env` files in the package root, one level up from the `dist` folder
- Double-check there are no typos in your `.env` file variable names
- Make sure the `.env` file doesn't have a `.txt` extension (check with `ls -la`)

### "Database connection error"
- Check that your `DATABASE_URL` in `packages/api/.env` is correct
- Ensure the database exists and is accessible
- Verify the database URL format matches your database type

### "Web app shows old data"
- The web app is built during first-time setup with your `.env` values
- If you change `.env` in `packages/web`, you need to rebuild:
  ```bash
  cd packages/web
  bun run build
  ```

## 📝 Notes

- The database and configs persist across restarts
- Only `packages/web` needs rebuilding if you change its `.env`
- The bot and API use `.env` at runtime (no rebuild needed for changes)
- Prisma client binaries are pre-generated and included in `deploy.zip`
