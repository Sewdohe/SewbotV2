#!/bin/bash

# Server-side FIRST-TIME SETUP script
# Run this ONCE after uploading deploy.zip

set -e

echo "🚀 First-Time Server Setup"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "This script will:"
echo "  1. Install dependencies"
echo "  2. Generate Prisma client"
echo "  3. Setup database"
echo "  4. Build web app"
echo ""
echo "⚠️  Make sure you have created .env files first!"
echo ""

# Check if --yes flag is passed to skip confirmation
if [[ "$1" != "--yes" ]]; then
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    echo "Type 'yes' and press Enter to continue, or Ctrl+C to cancel:"
    read -r REPLY
    if [[ ! $REPLY =~ ^[Yy][Ee][Ss]$ ]]; then
        echo "Setup cancelled."
        exit 1
    fi
    echo ""
fi

# Step 1: Install dependencies
echo ""
echo "1️⃣  Installing dependencies..."
bun install

# Step 2: Generate Prisma client
echo ""
echo "2️⃣  Generating Prisma client..."
cd packages/api
bun x prisma generate
cd ../..

# Step 3: Database setup (ONE-TIME ONLY)
echo ""
echo "3️⃣  Setting up database schema..."
cd packages/api
bun x prisma db push
cd ../..

# Step 4: Build web app with server's .env
echo ""
echo "4️⃣  Building web app..."
cd packages/web
bun run build
cd ../..

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "✅ Setup complete!"
echo ""
echo "🚀 Start the bot with: bun run start"
echo ""
echo "⚠️  Your Pterodactyl startup command should be:"
echo "   bun run start"
