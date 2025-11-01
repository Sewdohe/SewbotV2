/**
 * Transport layer configuration
 */
export interface TransportConfig {
  type: 'polling' | 'websocket';
  apiUrl: string;
  apiKey: string;
  pollingInterval?: number;
}

/**
 * Transport connection states
 */
export enum TransportState {
  DISCONNECTED = 'DISCONNECTED',
  CONNECTING = 'CONNECTING',
  CONNECTED = 'CONNECTED',
  RECONNECTING = 'RECONNECTING',
  ERROR = 'ERROR',
}
