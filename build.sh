#!/bin/bash

# Exit on error
set -e

echo "Building all packages..."
bun run build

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
  --exclude '.next/cache'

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
echo "To deploy:"
echo "1. Upload deploy.zip to your Pterodactyl server"
echo "2. Unzip: unzip deploy.zip"
echo "3. Create .env files in packages/api, packages/bot, and packages/web"
echo "4. Run ONE-TIME setup: bun run deploy:setup"
echo "   (This sets up the database schema - takes a few seconds)"
echo "5. Start services: bun run start"
