import { z } from 'zod';

/**
 * Discord snowflake ID schema
 */
export const snowflakeSchema = z.string().regex(/^\d{17,19}$/);

/**
 * Discord guild configuration schema
 */
export const guildConfigSchema = z.object({
  guildId: snowflakeSchema,
  enabled: z.boolean().default(true),
});

/**
 * Plugin configuration update schema
 */
export const pluginConfigUpdateSchema = z.object({
  config: z.record(z.any()),
});
