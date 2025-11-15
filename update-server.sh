#!/bin/bash

# Server-side UPDATE script
# Run this when updating an existing deployment
# This script preserves your .env files!

set -e

echo "🔄 Server Update Script"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "This script will:"
echo "  1. Backup your .env files"
echo "  2. Extract new deploy.zip"
echo "  3. Restore your .env files"
echo "  4. Install dependencies"
echo "  5. Build packages"
echo ""

# Check if deploy.zip exists
if [ ! -f "deploy.zip" ]; then
    echo "❌ Error: deploy.zip not found!"
    echo "   Please upload deploy.zip to this directory first."
    exit 1
fi

read -p "Continue? (y/n) " -n 1 -r
echo
if [[ ! $REPLY =~ ^[Yy]$ ]]
then
    echo "Update cancelled."
    exit 1
fi

# Step 1: Backup .env files
echo ""
echo "1️⃣  Backing up .env files..."
mkdir -p .env-backup
for env_file in packages/api/.env packages/bot/.env packages/web/.env; do
    if [ -f "$env_file" ]; then
        cp "$env_file" .env-backup/
        echo "   ✓ Backed up $env_file"
    fi
done

# Step 2: Extract deploy.zip
echo ""
echo "2️⃣  Extracting deploy.zip..."
unzip -o deploy.zip

# Step 3: Restore .env files
echo ""
echo "3️⃣  Restoring .env files..."
for env_file in packages/api/.env packages/bot/.env packages/web/.env; do
    backup_file=".env-backup/$(basename $env_file)"
    if [ -f "$backup_file" ]; then
        cp "$backup_file" "$env_file"
        echo "   ✓ Restored $env_file"
    fi
done

# Clean up backup
rm -rf .env-backup
echo "   ✓ Cleaned up backup"

# Step 4: Install dependencies
echo ""
echo "4️⃣  Installing dependencies..."
bun install

# Step 5: Build web app
echo ""
echo "5️⃣  Building web app..."
cd packages/web
bun run build
cd ../..

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "✅ Update complete!"
echo ""
echo "Your .env files have been preserved."
echo ""
echo "🚀 Restart the bot with: bun run start"
echo ""
