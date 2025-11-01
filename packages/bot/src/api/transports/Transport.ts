import { EventEmitter } from 'events';
import { BotEvent } from '@discord-bot-manager/shared';

/**
 * Abstract base class for transport implementations
 */
export abstract class Transport extends EventEmitter {
  /**
   * Connect to the API
   */
  abstract connect(): Promise<void>;

  /**
   * Disconnect from the API
   */
  abstract disconnect(): Promise<void>;

  /**
   * Send an event to the API
   */
  abstract send(event: BotEvent): Promise<void>;

  /**
   * Events emitted:
   * - 'event': (event: BotEvent) - Received an event from API
   * - 'connected': () - Successfully connected
   * - 'disconnected': () - Disconnected
   * - 'error': (error: Error) - An error occurred
   */
}
