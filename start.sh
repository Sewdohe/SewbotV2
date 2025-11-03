#!/bin/bash

# Start all services using the monorepo structure

# Start the API server
echo "Starting API server..."
cd packages/api
bun run start &
API_PID=$!
cd ../..

# Start the bot
echo "Starting bot..."
cd packages/bot
bun run start &
BOT_PID=$!
cd ../..

# Start the web server
echo "Starting web server..."
cd packages/web
bun run start &
WEB_PID=$!

# Wait for all background processes
wait $API_PID $BOT_PID $WEB_PID
