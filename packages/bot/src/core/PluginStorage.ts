import axios from 'axios';
import type { PluginStorage, PluginStorageSchema } from '@discord-bot-manager/shared';

/**
 * Creates a storage API for a plugin
 * All data is stored via API calls to keep bot stateless
 */
export function createPluginStorage<T extends PluginStorageSchema>(
  pluginId: string,
  schema: T
): PluginStorage<T> {
  const storage: any = {};

  for (const collectionName in schema) {
    const collectionSchema = schema[collectionName];

    storage[collectionName] = {
      /**
       * Get a single record by key
       */
      async get(keyValues: Record<string, any>): Promise<Record<string, any> | null> {
        try {
          const response = await axios.get(
            `${process.env.API_URL}/bot/storage/${pluginId}/${collectionName}`,
            {
              params: keyValues,
              headers: {
                Authorization: `Bearer ${process.env.API_KEY}`,
              },
            }
          );
          return response.data || null;
        } catch (error: any) {
          if (error.response?.status === 404) return null;
          throw error;
        }
      },

      /**
       * Set/update a record
       */
      async set(keyValues: Record<string, any>, data: Record<string, any>): Promise<void> {
        await axios.post(
          `${process.env.API_URL}/bot/storage/${pluginId}/${collectionName}`,
          {
            key: keyValues,
            data,
          },
          {
            headers: {
              Authorization: `Bearer ${process.env.API_KEY}`,
            },
          }
        );
      },

      /**
       * Delete a record
       */
      async delete(keyValues: Record<string, any>): Promise<void> {
        await axios.delete(
          `${process.env.API_URL}/bot/storage/${pluginId}/${collectionName}`,
          {
            params: keyValues,
            headers: {
              Authorization: `Bearer ${process.env.API_KEY}`,
            },
          }
        );
      },

      /**
       * Find many records with filtering and sorting
       */
      async findMany(options?: {
        where?: Record<string, any>;
        orderBy?: Record<string, 'asc' | 'desc'>;
        limit?: number;
        offset?: number;
      }): Promise<Array<Record<string, any>>> {
        const response = await axios.post(
          `${process.env.API_URL}/bot/storage/${pluginId}/${collectionName}/query`,
          options || {},
          {
            headers: {
              Authorization: `Bearer ${process.env.API_KEY}`,
            },
          }
        );
        return response.data;
      },

      /**
       * Count records matching a filter
       */
      async count(where?: Record<string, any>): Promise<number> {
        const response = await axios.post(
          `${process.env.API_URL}/bot/storage/${pluginId}/${collectionName}/count`,
          { where },
          {
            headers: {
              Authorization: `Bearer ${process.env.API_KEY}`,
            },
          }
        );
        return response.data.count;
      },
    };
  }

  return storage as PluginStorage<T>;
}
