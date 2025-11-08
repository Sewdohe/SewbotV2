import { REST, Routes, SlashCommandBuilder, ApplicationCommandOptionType } from 'discord.js';
import type { PluginCommand } from '@discord-bot-manager/shared';

/**
 * Manages Discord slash command registration and lifecycle
 */
export class CommandManager {
  private rest: REST;
  private clientId: string;

  // Track which commands belong to which plugins per guild
  // guildId -> commandName -> pluginId
  private guildCommands = new Map<string, Map<string, string>>();

  constructor(token: string, clientId: string) {
    this.rest = new REST().setToken(token);
    this.clientId = clientId;
  }

  /**
   * Register commands for a plugin in a specific guild
   * Checks for conflicts before registering
   */
  async registerCommands(
    guildId: string,
    pluginId: string,
    commands: PluginCommand[]
  ): Promise<void> {
    if (!commands || commands.length === 0) return;

    // Check for command name conflicts
    const conflicts = this.checkConflicts(guildId, pluginId, commands);
    if (conflicts.length > 0) {
      throw new Error(
        `Cannot register commands for plugin ${pluginId}: ` +
        `command names conflict with existing commands: ${conflicts.join(', ')}`
      );
    }

    // Get current guild commands
    const currentCommands = await this.getCurrentCommands(guildId);

    // Convert plugin commands to Discord format
    const newCommands = commands.map(cmd => this.buildSlashCommand(cmd));

    // Merge with existing commands from other plugins
    const allCommands = [...currentCommands, ...newCommands];

    // Register all commands with Discord
    await this.rest.put(
      Routes.applicationGuildCommands(this.clientId, guildId),
      { body: allCommands }
    );

    // Track the new commands
    if (!this.guildCommands.has(guildId)) {
      this.guildCommands.set(guildId, new Map());
    }

    const commandMap = this.guildCommands.get(guildId)!;
    for (const command of commands) {
      commandMap.set(command.name, pluginId);
    }

    console.log(`✅ Registered ${commands.length} commands for plugin ${pluginId} in guild ${guildId}`);
  }

  /**
   * Unregister commands for a plugin in a specific guild
   */
  async unregisterCommands(guildId: string, pluginId: string): Promise<void> {
    const commandMap = this.guildCommands.get(guildId);
    if (!commandMap) return;

    // Find command names owned by this plugin
    const commandsToRemove = Array.from(commandMap.entries())
      .filter(([_, owner]) => owner === pluginId)
      .map(([name, _]) => name);

    if (commandsToRemove.length === 0) return;

    // Get current guild commands
    const currentCommands = await this.getCurrentCommands(guildId);

    // Filter out commands owned by this plugin
    const remainingCommands = currentCommands.filter(
      cmd => !commandsToRemove.includes(cmd.name)
    );

    // Re-register only the remaining commands
    await this.rest.put(
      Routes.applicationGuildCommands(this.clientId, guildId),
      { body: remainingCommands }
    );

    // Remove from tracking
    for (const commandName of commandsToRemove) {
      commandMap.delete(commandName);
    }

    console.log(`✅ Unregistered ${commandsToRemove.length} commands for plugin ${pluginId} in guild ${guildId}`);
  }

  /**
   * Sync commands for a guild based on enabled plugins
   * Used on bot startup to ensure commands match enabled plugins
   */
  async syncCommands(
    guildId: string,
    enabledPlugins: Array<{ pluginId: string; commands: PluginCommand[] }>
  ): Promise<void> {
    // Clear existing tracking for this guild
    this.guildCommands.set(guildId, new Map());

    // Check for conflicts across all enabled plugins
    const allCommands = enabledPlugins.flatMap(p => p.commands);
    const commandNames = allCommands.map(c => c.name);
    const duplicates = commandNames.filter((name, index) => commandNames.indexOf(name) !== index);

    if (duplicates.length > 0) {
      console.error(`⚠️  Command name conflicts detected in guild ${guildId}: ${duplicates.join(', ')}`);
      console.error(`   Some plugins may not have their commands registered.`);
    }

    // Build all commands
    const discordCommands = allCommands.map(cmd => this.buildSlashCommand(cmd));

    // Register all at once
    await this.rest.put(
      Routes.applicationGuildCommands(this.clientId, guildId),
      { body: discordCommands }
    );

    // Track command ownership
    const commandMap = this.guildCommands.get(guildId)!;
    for (const { pluginId, commands } of enabledPlugins) {
      for (const command of commands) {
        commandMap.set(command.name, pluginId);
      }
    }

    console.log(`✅ Synced ${discordCommands.length} commands for guild ${guildId}`);
  }

  /**
   * Get the plugin ID that owns a command in a guild
   */
  getCommandOwner(guildId: string, commandName: string): string | null {
    const commandMap = this.guildCommands.get(guildId);
    return commandMap?.get(commandName) || null;
  }

  /**
   * Check if registering these commands would cause conflicts
   * Returns array of conflicting command names
   */
  private checkConflicts(
    guildId: string,
    pluginId: string,
    commands: PluginCommand[]
  ): string[] {
    const commandMap = this.guildCommands.get(guildId);
    if (!commandMap) return [];

    const conflicts: string[] = [];

    for (const command of commands) {
      const existingOwner = commandMap.get(command.name);
      if (existingOwner && existingOwner !== pluginId) {
        conflicts.push(command.name);
      }
    }

    return conflicts;
  }

  /**
   * Get current registered commands for a guild from Discord
   */
  private async getCurrentCommands(guildId: string): Promise<any[]> {
    try {
      const commands = await this.rest.get(
        Routes.applicationGuildCommands(this.clientId, guildId)
      ) as any[];

      return commands;
    } catch (error: any) {
      console.error(`Failed to fetch commands for guild ${guildId}:`, error.message);
      return [];
    }
  }

  /**
   * Convert PluginCommand to Discord SlashCommandBuilder format
   */
  private buildSlashCommand(command: PluginCommand): any {
    const builder = new SlashCommandBuilder()
      .setName(command.name)
      .setDescription(command.description);

    // Add options if present
    if (command.options) {
      for (const option of command.options) {
        switch (option.type) {
          case ApplicationCommandOptionType.String:
            builder.addStringOption(opt =>
              opt
                .setName(option.name)
                .setDescription(option.description)
                .setRequired(option.required ?? false)
                .setChoices(...(option.choices || []))
            );
            break;

          case ApplicationCommandOptionType.Integer:
            builder.addIntegerOption(opt =>
              opt
                .setName(option.name)
                .setDescription(option.description)
                .setRequired(option.required ?? false)
                .setChoices(...(option.choices || []))
            );
            break;

          case ApplicationCommandOptionType.Number:
            builder.addNumberOption(opt =>
              opt
                .setName(option.name)
                .setDescription(option.description)
                .setRequired(option.required ?? false)
            );
            break;

          case ApplicationCommandOptionType.Boolean:
            builder.addBooleanOption(opt =>
              opt
                .setName(option.name)
                .setDescription(option.description)
                .setRequired(option.required ?? false)
            );
            break;

          case ApplicationCommandOptionType.User:
            builder.addUserOption(opt =>
              opt
                .setName(option.name)
                .setDescription(option.description)
                .setRequired(option.required ?? false)
            );
            break;

          case ApplicationCommandOptionType.Channel:
            builder.addChannelOption(opt =>
              opt
                .setName(option.name)
                .setDescription(option.description)
                .setRequired(option.required ?? false)
            );
            break;

          case ApplicationCommandOptionType.Role:
            builder.addRoleOption(opt =>
              opt
                .setName(option.name)
                .setDescription(option.description)
                .setRequired(option.required ?? false)
            );
            break;
        }
      }
    }

    return builder.toJSON();
  }
}
