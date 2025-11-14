import { Client, GatewayIntentBits, Events, Partials } from 'discord.js';
import dotenv from 'dotenv';
import { ApiClient } from './api/ApiClient';
import { PluginManager } from './core/PluginManager';
import { CommandManager } from './core/CommandManager';

// Load environment variables from package directory
// When running from dist/index.js, __dirname is dist/, so we need to go up one level
import path from 'path';
dotenv.config({ path: path.join(__dirname, '../.env') });

// Debug: Log what we got
console.log('🔍 Environment check:');
console.log('  DISCORD_TOKEN:', process.env.DISCORD_TOKEN ? '✓ Set' : '✗ Missing');
console.log('  DISCORD_CLIENT_ID:', process.env.DISCORD_CLIENT_ID ? '✓ Set' : '✗ Missing');
console.log('  DISCORD_CLIENT_ID value:', process.env.DISCORD_CLIENT_ID);

// Validate environment variables
if (!process.env.DISCORD_TOKEN) {
  console.error('❌ DISCORD_TOKEN is required');
  process.exit(1);
}

if (!process.env.DISCORD_CLIENT_ID) {
  console.error('❌ DISCORD_CLIENT_ID is required (your application ID)');
  process.exit(1);
}

if (!process.env.API_URL || !process.env.API_KEY) {
  console.error('❌ API_URL and API_KEY are required');
  process.exit(1);
}

// Create Discord client
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMessageReactions,
  ],
  partials: [Partials.Message, Partials.Channel, Partials.Reaction],
});

// Create API client
const apiClient = new ApiClient({
  type: (process.env.TRANSPORT as 'polling' | 'websocket') || 'polling',
  apiUrl: process.env.API_URL,
  apiKey: process.env.API_KEY,
  pollingInterval: parseInt(process.env.POLLING_INTERVAL || '30000'),
});

// Create command manager for slash commands
const commandManager = new CommandManager(
  process.env.DISCORD_TOKEN,
  process.env.DISCORD_CLIENT_ID
);

// Create plugin manager
const pluginManager = new PluginManager(client, apiClient, commandManager);

// Discord event handlers
client.once(Events.ClientReady, async () => {
  console.log(`🤖 Bot logged in as ${client.user?.tag}`);
  console.log(`📊 Serving ${client.guilds.cache.size} guilds`);

  // Load all plugins
  await pluginManager.loadAllPlugins();

  // Register plugins with API (auto-sync to database)
  await pluginManager.registerPluginsWithApi();

  // Sync plugin states (enable plugins that are already enabled in database)
  await pluginManager.syncPluginStatesFromApi();

  // Connect to API
  await apiClient.connect();

  // Notify API of all guilds we're in
  for (const [guildId, guild] of client.guilds.cache) {
    await apiClient.notifyGuildJoin(guildId, guild.name, guild.icon, guild.ownerId);
  }

  console.log('✅ Bot is ready!');
});

// Guild join event
client.on(Events.GuildCreate, async (guild) => {
  console.log(`➕ Joined guild: ${guild.name} (${guild.id})`);
  await apiClient.notifyGuildJoin(guild.id, guild.name, guild.icon, guild.ownerId);
});

// Guild leave event
client.on(Events.GuildDelete, async (guild) => {
  console.log(`➖ Left guild: ${guild.name} (${guild.id})`);
  await apiClient.notifyGuildLeave(guild.id);
});

// Member join event (for plugins)
client.on(Events.GuildMemberAdd, async (member) => {
  await pluginManager.executePluginEvents(member.guild.id, 'guildMemberAdd', member);
});

// Message create event (for plugins)
client.on(Events.MessageCreate, async (message) => {
  if (!message.guild) return;
  await pluginManager.executePluginEvents(message.guild.id, 'messageCreate', message);
});

// Slash command interactions (for plugins)
client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.isChatInputCommand()) return;
  if (!interaction.guild) return;

  await pluginManager.executePluginCommand(
    interaction.guild.id,
    interaction.commandName,
    interaction
  );
});

// Reaction add event (for plugins)
client.on(Events.MessageReactionAdd, async (reaction, user, details) => {
  if (!reaction.message.guild) return;
  await pluginManager.executePluginEvents(
    reaction.message.guild.id,
    'messageReactionAdd',
    reaction,
    user,
    details
  );
});

// Error handling
client.on(Events.Error, (error) => {
  console.error('Discord client error:', error);
});

process.on('unhandledRejection', (error) => {
  console.error('Unhandled promise rejection:', error);
});

// Graceful shutdown
process.on('SIGINT', async () => {
  console.log('\n🛑 Shutting down...');
  await apiClient.disconnect();
  await client.destroy();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  console.log('\n🛑 Shutting down...');
  await apiClient.disconnect();
  await client.destroy();
  process.exit(0);
});

// Start the bot
client.login(process.env.DISCORD_TOKEN);
