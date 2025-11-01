const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';

class ApiClient {
  private baseUrl: string;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl;
  }

  private async fetch(path: string, options: RequestInit = {}) {
    const response = await fetch(`${this.baseUrl}${path}`, {
      ...options,
      credentials: 'include', // Include cookies for session
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: 'Unknown error' }));
      throw new Error(error.error || `HTTP ${response.status}`);
    }

    return response.json();
  }

  // Auth
  async getMe() {
    return this.fetch('/auth/me');
  }

  async logout() {
    return this.fetch('/auth/logout', { method: 'POST' });
  }

  // Guilds
  async getGuilds() {
    return this.fetch('/guilds');
  }

  async getGuild(guildId: string) {
    return this.fetch(`/guilds/${guildId}`);
  }

  async getGuildChannels(guildId: string) {
    return this.fetch(`/guilds/${guildId}/channels`);
  }

  async getGuildRoles(guildId: string) {
    return this.fetch(`/guilds/${guildId}/roles`);
  }

  // Plugins
  async getPlugins() {
    return this.fetch('/plugins');
  }

  async getGuildPlugins(guildId: string) {
    return this.fetch(`/plugins/${guildId}`);
  }

  async getPlugin(guildId: string, pluginId: string) {
    return this.fetch(`/plugins/${guildId}/${pluginId}`);
  }

  async updatePluginConfig(guildId: string, pluginId: string, config: any) {
    return this.fetch(`/plugins/${guildId}/${pluginId}/config`, {
      method: 'PATCH',
      body: JSON.stringify(config),
    });
  }

  async enablePlugin(guildId: string, pluginId: string) {
    return this.fetch(`/plugins/${guildId}/${pluginId}/enable`, {
      method: 'POST',
    });
  }

  async disablePlugin(guildId: string, pluginId: string) {
    return this.fetch(`/plugins/${guildId}/${pluginId}/disable`, {
      method: 'POST',
    });
  }
}

export const api = new ApiClient(API_URL);
