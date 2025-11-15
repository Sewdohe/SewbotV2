#!/bin/bash

# Exit on error
set -e

echo "Building backend packages (bot and api)..."
echo "Note: Web app will be built on server with production .env"
cd packages/shared && bun run build && cd ../..
cd packages/bot && bun run build && cd ../..
cd packages/api && bun run build && cd ../..

echo "Generating Prisma client with deployment binaries..."
cd packages/api
bun x prisma generate
cd ../..

echo "Creating deployment package..."

# Create a fresh deploy directory
rm -rf deploy
mkdir deploy

# Copy the entire monorepo structure, excluding node_modules but keeping Prisma binaries
rsync -av --progress . deploy/ \
  --exclude 'node_modules' \
  --exclude '.git' \
  --exclude '.vscode' \
  --exclude '*.log' \
  --exclude '.env' \
  --exclude '.env.*' \
  --exclude 'deploy' \
  --exclude 'deploy.zip' \
  --exclude '.next' \
  --exclude 'setup-env.sh' \
  --exclude 'start.sh' \
  --exclude '/dist' \
  --exclude '/api' \
  --exclude '/bot' \
  --exclude '/shared' \
  --exclude '/web' \
  --exclude 'packages/bot/src' \
  --exclude 'packages/api/src' \
  --exclude 'packages/shared/src'

# Copy the generated Prisma client WITH binaries
echo "Copying Prisma client binaries..."
mkdir -p deploy/node_modules/@prisma
mkdir -p deploy/node_modules/.prisma
cp -r node_modules/@prisma/client deploy/node_modules/@prisma/
cp -r node_modules/.prisma/client deploy/node_modules/.prisma/

# Create a zip file
cd deploy
zip -r ../deploy.zip .
cd ..

# Clean up
rm -rf deploy

echo ""
echo "✅ Deployment package created: deploy.zip"
echo ""
echo "NOTE: Prisma client binaries are pre-generated and included in the package!"
echo ""
echo "📦 FIRST TIME DEPLOYMENT (Pterodactyl):"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "1. Upload deploy.zip to your server"
echo "2. Unzip: unzip deploy.zip"
echo "3. Create .env files in packages/api, packages/bot, and packages/web"
echo "4. Run ONE-TIME setup: bash deploy-server.sh"
echo "   (This sets up database + builds web app with production .env)"
echo "5. Set Pterodactyl startup command to: bun run start"
echo ""
echo "🔄 UPDATE EXISTING DEPLOYMENT (RECOMMENDED):"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "1. Upload new deploy.zip to your server"
echo "2. Run: bash update-server.sh"
echo "   (This automatically preserves your .env files!)"
echo "3. Restart: bun run start"
echo ""
echo "⚠️  IMPORTANT:"
echo "   - Startup command should ONLY be: bun run start"
echo "   - deploy-server.sh = first time only"
echo "   - update-server.sh = all future updates (preserves .env)"
