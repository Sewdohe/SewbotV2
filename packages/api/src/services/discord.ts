import axios, { AxiosError } from 'axios';

const DISCORD_API = 'https://discord.com/api/v10';

// Simple in-memory cache for Discord API responses
interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

const cache = new Map<string, CacheEntry<any>>();

function getCached<T>(key: string): T | null {
  const entry = cache.get(key);
  if (!entry) return null;

  if (Date.now() > entry.expiresAt) {
    cache.delete(key);
    return null;
  }

  return entry.data;
}

function setCache<T>(key: string, data: T, ttlSeconds: number = 300): void {
  cache.set(key, {
    data,
    expiresAt: Date.now() + ttlSeconds * 1000,
  });
}

async function handleRateLimitedRequest<T>(
  requestFn: () => Promise<T>,
  cacheKey?: string
): Promise<T> {
  // Check cache first if cacheKey provided
  if (cacheKey) {
    const cached = getCached<T>(cacheKey);
    if (cached) {
      return cached;
    }
  }

  try {
    const result = await requestFn();

    // Cache the result
    if (cacheKey) {
      setCache(cacheKey, result, 300); // Cache for 5 minutes
    }

    return result;
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 429) {
      const retryAfter = parseInt(error.response.headers['retry-after'] || '1');
      console.warn(`Discord rate limit hit, waiting ${retryAfter}s...`);

      // Return cached data if available while rate limited
      if (cacheKey) {
        const staleCache = cache.get(cacheKey);
        if (staleCache) {
          console.log('Returning stale cache due to rate limit');
          return staleCache.data;
        }
      }

      throw new Error(`Discord rate limit exceeded. Please wait ${retryAfter} seconds and try again.`);
    }
    throw error;
  }
}

export interface DiscordUser {
  id: string;
  username: string;
  discriminator: string;
  avatar: string | null;
}

export interface DiscordTokenResponse {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  token_type: string;
}

export interface DiscordGuild {
  id: string;
  name: string;
  icon: string | null;
  owner: boolean;
  permissions: string;
}

/**
 * Exchange OAuth code for access token
 */
export async function exchangeCode(code: string): Promise<DiscordTokenResponse> {
  const params = new URLSearchParams({
    client_id: process.env.DISCORD_CLIENT_ID!,
    client_secret: process.env.DISCORD_CLIENT_SECRET!,
    grant_type: 'authorization_code',
    code,
    redirect_uri: process.env.DISCORD_REDIRECT_URI!,
  });

  const response = await axios.post(`${DISCORD_API}/oauth2/token`, params, {
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  });

  return response.data;
}

/**
 * Get user info from Discord
 */
export async function getDiscordUser(accessToken: string): Promise<DiscordUser> {
  const response = await axios.get(`${DISCORD_API}/users/@me`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  return response.data;
}

/**
 * Get user's guilds from Discord (with caching and rate limit handling)
 */
export async function getDiscordGuilds(accessToken: string): Promise<DiscordGuild[]> {
  // Use a cache key based on first 10 chars of token (to avoid storing full token in cache key)
  const cacheKey = `guilds:${accessToken.substring(0, 10)}`;

  return handleRateLimitedRequest(
    async () => {
      const response = await axios.get(`${DISCORD_API}/users/@me/guilds`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      return response.data;
    },
    cacheKey
  );
}

/**
 * Get guild channels (with caching)
 */
export async function getGuildChannels(guildId: string): Promise<any[]> {
  const botToken = process.env.DISCORD_BOT_TOKEN;
  if (!botToken) {
    throw new Error('Bot token not configured');
  }

  const cacheKey = `channels:${guildId}`;

  return handleRateLimitedRequest(
    async () => {
      const response = await axios.get(`${DISCORD_API}/guilds/${guildId}/channels`, {
        headers: { Authorization: `Bot ${botToken}` },
      });
      return response.data;
    },
    cacheKey
  );
}

/**
 * Get guild roles (with caching)
 */
export async function getGuildRoles(guildId: string): Promise<any[]> {
  const botToken = process.env.DISCORD_BOT_TOKEN;
  if (!botToken) {
    throw new Error('Bot token not configured');
  }

  const cacheKey = `roles:${guildId}`;

  return handleRateLimitedRequest(
    async () => {
      const response = await axios.get(`${DISCORD_API}/guilds/${guildId}/roles`, {
        headers: { Authorization: `Bot ${botToken}` },
      });
      return response.data;
    },
    cacheKey
  );
}
