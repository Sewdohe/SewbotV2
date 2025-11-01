# Setup Guide

This guide will walk you through setting up the Discord Bot Manager from scratch.

## Step 1: Prerequisites

Make sure you have:
- [Bun](https://bun.sh) installed (latest version)
- A Discord account
- A text editor (VS Code recommended)

To install Bun:
```bash
curl -fsSL https://bun.sh/install | bash
```

## Step 2: Create Discord Application

### 2.1 Create Application
1. Go to https://discord.com/developers/applications
2. Click "New Application"
3. Give it a name (e.g., "My Bot Manager")
4. Click "Create"

### 2.2 Set Up Bot
1. Go to the "Bot" section in the left sidebar
2. Click "Add Bot" → "Yes, do it!"
3. Under "Token", click "Reset Token" and copy it - **save this, you'll need it later**
4. Scroll down to "Privileged Gateway Intents"
5. Enable:
   - ✅ Presence Intent
   - ✅ Server Members Intent
   - ✅ Message Content Intent
6. Click "Save Changes"

### 2.3 Set Up OAuth
1. Go to the "OAuth2" section
2. Click "Add Redirect" under "Redirects"
3. Add: `http://localhost:3000/auth/callback`
4. Click "Save Changes"
5. Copy your "Client ID" and "Client Secret" - **save these**

## Step 3: Install Dependencies

```bash
# From the project root
bun install
```

This will install dependencies for all packages in the monorepo. Bun is much faster than npm!

## Step 4: Configure Environment Variables

### 4.1 API Configuration

Create `packages/api/.env`:

```env
# Database
DATABASE_URL="file:./dev.db"

# Discord OAuth (paste your values here)
DISCORD_CLIENT_ID="YOUR_CLIENT_ID_HERE"
DISCORD_CLIENT_SECRET="YOUR_CLIENT_SECRET_HERE"
DISCORD_REDIRECT_URI="http://localhost:3000/auth/callback"
DISCORD_BOT_TOKEN="YOUR_BOT_TOKEN_HERE"

# API
PORT=3000
API_KEY="change_this_to_something_random_and_secure"
SESSION_SECRET="change_this_to_something_random_and_secure"
FRONTEND_URL="http://localhost:3001"

# Environment
NODE_ENV="development"
```

**Important**:
- Replace `YOUR_CLIENT_ID_HERE` with your Discord Client ID
- Replace `YOUR_CLIENT_SECRET_HERE` with your Discord Client Secret
- Replace `YOUR_BOT_TOKEN_HERE` with your Discord Bot Token
- Change `API_KEY` to a random secure string (e.g., use a password generator)
- Change `SESSION_SECRET` to a random secure string

### 4.2 Bot Configuration

Create `packages/bot/.env`:

```env
# Discord Bot Token (same as above)
DISCORD_TOKEN="YOUR_BOT_TOKEN_HERE"

# API Configuration (must match API_KEY from api/.env)
API_URL="http://localhost:3000"
API_KEY="same_api_key_as_in_api_env"

# Transport
TRANSPORT="polling"
POLLING_INTERVAL="30000"

# Environment
NODE_ENV="development"
```

**Important**:
- Replace `YOUR_BOT_TOKEN_HERE` with your Discord Bot Token
- Replace `same_api_key_as_in_api_env` with the same API_KEY you used in `api/.env`

### 4.3 Web Configuration

Create `packages/web/.env`:

```env
# API URL
NEXT_PUBLIC_API_URL="http://localhost:3000"

# Environment
NODE_ENV="development"
```

## Step 5: Initialize Database

```bash
# Navigate to API package
cd packages/api

# Push schema to database (creates SQLite file)
bun run prisma:push

# Seed initial data (adds welcome plugin)
bun run prisma:seed

# Go back to root
cd ../..
```

You should see:
```
✓ Database schema pushed
✓ Database seeded successfully!
```

## Step 6: Build Shared Package

The shared package contains types and utilities used by all other packages:

```bash
bun run build:shared
```

You should see TypeScript compile successfully.

## Step 7: Start the Services

You have two options:

### Option A: Start All Services at Once (Recommended)

```bash
bun run dev
```

This starts all three services (API, Bot, Web) in parallel. Bun will hot-reload on file changes!

### Option B: Start Services Individually

Open 3 separate terminal windows:

**Terminal 1 - API Server:**
```bash
bun run dev:api
```
Should show: `API server listening on port 3000`

**Terminal 2 - Discord Bot:**
```bash
bun run dev:bot
```
Should show: `🤖 Bot logged in as YourBotName#1234`

**Terminal 3 - Web Panel:**
```bash
bun run dev:web
```
Should show: `Ready on http://localhost:3001`

## Step 8: Invite Bot to Your Server

### 8.1 Generate Invite Link
1. Go back to https://discord.com/developers/applications
2. Select your application
3. Go to "OAuth2" → "URL Generator"
4. Select scopes:
   - ✅ `bot`
   - ✅ `applications.commands` (for future slash commands)
5. Select bot permissions (scroll down):
   - ✅ Read Messages/View Channels
   - ✅ Send Messages
   - ✅ Embed Links
   - ✅ Attach Files
   - ✅ Read Message History
   - ✅ Mention Everyone
   - ✅ Add Reactions
   - ✅ Manage Roles (if needed)
6. Copy the generated URL at the bottom

### 8.2 Invite Bot
1. Paste the URL in your browser
2. Select a server you manage
3. Click "Authorize"
4. Complete the captcha

You should see your bot appear online in your server!

## Step 9: Access Web Panel

1. Open your browser and go to http://localhost:3001
2. Click "Login with Discord"
3. Authorize the application
4. You should be redirected to the dashboard
5. Click on your server
6. You'll see the Welcome Message plugin
7. Click "Enable" to activate it
8. Click "Configure" to set it up

## Step 10: Test the Welcome Plugin

1. In the web panel, configure the welcome plugin:
   - Select a channel
   - Customize the welcome message
   - Choose your embed settings
   - Click "Save Configuration"

2. In Discord, have someone join your server (or use a second account)

3. The bot should send a welcome message in the configured channel!

## Troubleshooting

### Bot Won't Start
- Check that `DISCORD_TOKEN` is correct in `packages/bot/.env`
- Make sure all intents are enabled in Discord Developer Portal

### Can't Login to Web Panel
- Verify `DISCORD_CLIENT_ID` and `DISCORD_CLIENT_SECRET` in `packages/api/.env`
- Check that redirect URI is exactly `http://localhost:3000/auth/callback`
- Make sure API server is running

### Bot Not Receiving Config Updates
- Verify `API_KEY` matches in both `packages/api/.env` and `packages/bot/.env`
- Check that API server is running
- Look at bot console for connection errors

### Database Errors
- Delete `packages/api/dev.db` and run `bun run prisma:push` again
- Make sure you ran `bun run prisma:seed`

### Port Already in Use
If port 3000 or 3001 is already in use:
1. Change `PORT` in `packages/api/.env`
2. Update `API_URL` in `packages/bot/.env`
3. Update `NEXT_PUBLIC_API_URL` in `packages/web/.env`
4. Update `FRONTEND_URL` in `packages/api/.env`

## Next Steps

Now that everything is running:

1. **Explore the Web Panel**: Browse through the configuration options
2. **Create Your Own Plugin**: Check the README for plugin development guide
3. **Customize the Welcome Message**: Make it match your server's style
4. **Add More Plugins**: Extend the functionality

## Getting Help

If you're stuck:
1. Check the main README.md
2. Look at the example welcome plugin
3. Check the console logs for errors
4. Make sure all environment variables are set correctly

Enjoy your new Discord Bot Manager! 🎉
