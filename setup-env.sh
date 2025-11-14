#!/bin/bash

# Simple environment setup script
# This creates .env files from templates if they don't exist

set -e

echo "🔧 Environment Setup Helper"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

# Function to create .env file from template
create_env_file() {
    local package=$1
    local env_file="packages/$package/.env"

    if [ -f "$env_file" ]; then
        echo "✓ $env_file already exists (skipping)"
        return
    fi

    echo "Creating $env_file..."

    case $package in
        "api")
            cat > "$env_file" << 'EOF'
# Database
DATABASE_URL="file:./dev.db"

# Session
SESSION_SECRET="change-this-to-a-random-secret-key"

# Discord OAuth
DISCORD_CLIENT_ID="your-discord-app-id"
DISCORD_CLIENT_SECRET="your-discord-client-secret"
DISCORD_BOT_TOKEN="your-bot-token"

# Frontend
FRONTEND_URL="http://localhost:3002"

# Bot API Key (must match bot .env)
BOT_API_KEY="your-secure-api-key"
EOF
            ;;
        "bot")
            cat > "$env_file" << 'EOF'
# Discord Bot
DISCORD_TOKEN="your-bot-token"
DISCORD_CLIENT_ID="your-discord-app-id"

# API Connection
API_URL="http://localhost:3001"
API_KEY="your-secure-api-key"
TRANSPORT="polling"
POLLING_INTERVAL="30000"
EOF
            ;;
        "web")
            cat > "$env_file" << 'EOF'
# API Connection
NEXT_PUBLIC_API_URL="http://localhost:3001"
EOF
            ;;
    esac

    echo "✓ Created $env_file (you need to edit this!)"
}

# Create .env files
create_env_file "api"
create_env_file "bot"
create_env_file "web"

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "✅ Environment files created!"
echo ""
echo "⚠️  IMPORTANT: You must now edit these files with your actual values:"
echo "   - packages/api/.env"
echo "   - packages/bot/.env"
echo "   - packages/web/.env"
echo ""
echo "After editing, run: bash start.sh"
