#!/bin/bash

# Simple startup script - just runs bun start from the root
# .env files should be in packages/api/.env, packages/bot/.env, packages/web/.env

echo "🚀 Starting Discord Bot Manager..."
echo ""

# Check that we're in the right directory
if [ ! -f "package.json" ]; then
    echo "❌ Error: Must run from project root"
    exit 1
fi

# Start all services
bun run start
