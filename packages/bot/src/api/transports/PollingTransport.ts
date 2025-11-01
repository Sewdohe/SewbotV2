import { Transport } from './Transport';
import { BotEvent } from '@discord-bot-manager/shared';
import axios, { AxiosInstance } from 'axios';

/**
 * Polling-based transport implementation
 */
export class PollingTransport extends Transport {
  private pollInterval?: NodeJS.Timeout;
  private lastEventId: number = 0;
  private axiosInstance: AxiosInstance;

  constructor(
    private apiUrl: string,
    private apiKey: string,
    private interval: number = 30000
  ) {
    super();

    this.axiosInstance = axios.create({
      baseURL: apiUrl,
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
    });
  }

  async connect(): Promise<void> {
    try {
      // Test connection
      await this.axiosInstance.get('/health');
      this.emit('connected');

      // Start polling
      this.startPolling();
    } catch (error) {
      this.emit('error', error);
      throw error;
    }
  }

  async disconnect(): Promise<void> {
    if (this.pollInterval) {
      clearInterval(this.pollInterval);
      this.pollInterval = undefined;
    }
    this.emit('disconnected');
  }

  async send(event: BotEvent): Promise<void> {
    // Not used in polling transport yet, but could be used for bot status updates
    try {
      await this.axiosInstance.post('/bot/status', event.data);
    } catch (error) {
      this.emit('error', error);
      throw error;
    }
  }

  private startPolling() {
    this.pollInterval = setInterval(() => this.poll(), this.interval);
    // Poll immediately on start
    this.poll();
  }

  private async poll() {
    try {
      const { data } = await this.axiosInstance.get(`/bot/events`, {
        params: { since: this.lastEventId },
      });

      // Process new events
      for (const event of data.events) {
        this.emit('event', event);
        this.lastEventId = Math.max(this.lastEventId, event.id || 0);
      }

      // Acknowledge processed events if any
      if (data.events.length > 0) {
        const eventIds = data.events.map((e: BotEvent) => e.id).filter(Boolean);
        await this.axiosInstance.post('/bot/events/ack', { eventIds });
      }
    } catch (error: any) {
      // Don't emit error for network timeouts, just log
      if (error.code === 'ECONNREFUSED' || error.code === 'ETIMEDOUT') {
        console.warn('API connection failed, will retry...');
      } else {
        this.emit('error', error);
      }
    }
  }
}
