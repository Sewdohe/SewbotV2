#!/bin/bash

# Server-side deployment setup script
# Run this AFTER unzipping deploy.zip and creating .env files

set -e

echo "🚀 Running server-side deployment setup..."
echo ""

# Step 1: Database setup (one-time, safe to run multiple times)
echo "1️⃣  Setting up database schema..."
cd packages/api
bun x prisma db push --skip-generate
cd ../..

# Step 2: Build web app with server's .env
echo ""
echo "2️⃣  Building web app with production environment..."
cd packages/web
bun run build
cd ../..

echo ""
echo "✅ Server-side setup complete!"
echo ""
echo "You can now start the services with: bun run start"
