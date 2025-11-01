import { EventEmitter } from 'events';
import { Transport } from './transports/Transport';
import { PollingTransport } from './transports/PollingTransport';
import { BotEvent, BotEventType, TransportConfig } from '@discord-bot-manager/shared';
import axios from 'axios';

/**
 * High-level API client for bot-API communication
 */
export class ApiClient extends EventEmitter {
  private transport: Transport;
  private axiosInstance;

  constructor(config: TransportConfig) {
    super();

    // Create axios instance for direct API calls
    this.axiosInstance = axios.create({
      baseURL: config.apiUrl,
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
      },
    });

    // Choose transport based on config
    if (config.type === 'websocket') {
      throw new Error('WebSocket transport not yet implemented');
    } else {
      this.transport = new PollingTransport(
        config.apiUrl,
        config.apiKey,
        config.pollingInterval || 30000
      );
    }

    // Forward transport events
    this.transport.on('event', (event: BotEvent) => {
      this.handleEvent(event);
    });

    this.transport.on('connected', () => {
      console.log('✅ Connected to API');
      this.emit('connected');
    });

    this.transport.on('disconnected', () => {
      console.log('❌ Disconnected from API');
      this.emit('disconnected');
    });

    this.transport.on('error', (error) => {
      console.error('Transport error:', error.message);
      this.emit('error', error);
    });
  }

  async connect(): Promise<void> {
    await this.transport.connect();
  }

  async disconnect(): Promise<void> {
    await this.transport.disconnect();
  }

  async notifyGuildJoin(guildId: string, name: string, icon: string | null, ownerId: string) {
    try {
      await this.axiosInstance.post(`/bot/guilds/${guildId}/join`, {
        name,
        icon,
        ownerId,
      });
    } catch (error) {
      console.error('Failed to notify guild join:', error);
    }
  }

  async notifyGuildLeave(guildId: string) {
    try {
      await this.axiosInstance.delete(`/bot/guilds/${guildId}/leave`);
    } catch (error) {
      console.error('Failed to notify guild leave:', error);
    }
  }

  async getGuildPluginConfigs(guildId: string): Promise<any[]> {
    try {
      // This would need a bot-specific endpoint, for now return empty
      return [];
    } catch (error) {
      console.error('Failed to get guild plugin configs:', error);
      return [];
    }
  }

  private handleEvent(event: BotEvent) {
    // Emit specific event types for easy listening
    switch (event.type) {
      case BotEventType.CONFIG_UPDATE:
        this.emit('configUpdate', event.data, event.guildId);
        break;
      case BotEventType.PLUGIN_RELOAD:
        this.emit('pluginReload', event.data, event.guildId);
        break;
      case BotEventType.PLUGIN_ENABLE:
        this.emit('pluginEnable', event.data, event.guildId);
        break;
      case BotEventType.PLUGIN_DISABLE:
        this.emit('pluginDisable', event.data, event.guildId);
        break;
      default:
        this.emit('unknownEvent', event);
    }
  }
}
