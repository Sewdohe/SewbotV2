#!/bin/bash

# Deployment setup script - run this ONCE after uploading to your server

echo "🚀 Setting up Discord Bot Manager for deployment..."
echo ""

# Check if .env files exist
echo "📋 Checking for .env files..."
if [ ! -f "packages/api/.env" ]; then
  echo "❌ Missing packages/api/.env"
  echo "   Copy packages/api/.env.example to packages/api/.env and configure it"
  exit 1
fi

if [ ! -f "packages/bot/.env" ]; then
  echo "❌ Missing packages/bot/.env"
  echo "   Copy packages/bot/.env.example to packages/bot/.env and configure it"
  exit 1
fi

if [ ! -f "packages/web/.env" ]; then
  echo "❌ Missing packages/web/.env"
  echo "   Copy packages/web/.env.example to packages/web/.env and configure it"
  exit 1
fi

echo "✅ All .env files found"
echo ""

# Install dependencies
echo "📦 Installing dependencies..."
bun install
echo "✅ Dependencies installed"
echo ""

# Generate Prisma client for deployment environment
echo "🔧 Generating Prisma client..."
echo "   (This may take 1-2 minutes - downloading engine binaries...)"
cd packages/api
bun x prisma generate
echo "✅ Prisma client generated"
cd ../..
echo ""

# Push database schema
echo "💾 Setting up database..."
cd packages/api
bun x prisma db push
echo "✅ Database ready"
cd ../..
echo ""

echo "🎉 Setup complete! You can now start the services with:"
echo "   bun run start"
echo ""
