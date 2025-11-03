'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';

interface Guild {
  id: string;
  name: string;
  icon: string | null;
  botPresent: boolean;
}

interface User {
  id: string;
  username: string;
  discriminator: string;
  avatar: string | null;
}

export default function DashboardPage() {
  const [user, setUser] = useState<User | null>(null);
  const [guilds, setGuilds] = useState<Guild[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    async function checkAuthAndLoad() {
      try {
        const userData = await api.getMe();
        setUser(userData);
        await loadGuilds();
      } catch (err) {
        router.push('/'); // Redirect to login if not authenticated
      }
    }
    checkAuthAndLoad();
  }, [router]);

  async function loadGuilds() {
    try {
      setLoading(true);
      const data = await api.getGuilds();
      setGuilds(data);
      setError(null);
    } catch (err: any) {
      console.error('Failed to load guilds:', err);
      if (err.message.includes('rate limit') || err.message.includes('429')) {
        setError('Discord rate limit reached. The data is being cached. Please wait a moment and refresh.');
      } else {
        setError(err.message || 'Failed to fetch guilds');
      }
    } finally {
      setLoading(false);
    }
  }

  function getGuildIcon(guild: Guild) {
    if (guild.icon) {
      return `https://cdn.discordapp.com/icons/${guild.id}/${guild.icon}.png`;
    }
    return null;
  }

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-xl">Loading...</div>
      </div>
    );
  }

  if (error) {
    const isRateLimit = error.includes('rate limit');

    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="card max-w-md">
          <h2 className="text-2xl font-bold mb-4 text-discord-yellow">
            {isRateLimit ? '⏱️ Rate Limited' : 'Error'}
          </h2>
          <p className="text-gray-300 mb-4">{error}</p>
          <div className="flex gap-2">
            <button onClick={loadGuilds} className="btn btn-primary">
              Retry
            </button>
            {!isRateLimit && (
              <a href={`${process.env.NEXT_PUBLIC_API_URL}/auth/discord`} className="btn btn-secondary">
                Re-authenticate
              </a>
            )}
          </div>
        </div>
      </div>
    );
  }

  const guildsWithBot = guilds.filter((g) => g.botPresent);
  const guildsWithoutBot = guilds.filter((g) => !g.botPresent);

  return (
    <div className="min-h-screen p-8">
      <div className="max-w-6xl mx-auto">
        <h1 className="text-4xl font-bold mb-8">Select a Server</h1>

        {guildsWithBot.length > 0 && (
          <div className="mb-12">
            <h2 className="text-2xl font-semibold mb-4 text-discord-green">Bot is Active</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {guildsWithBot.map((guild) => (
                <Link
                  key={guild.id}
                  href={`/dashboard/${guild.id}`}
                  className="card hover:bg-gray-700 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-4">
                    {getGuildIcon(guild) ? (
                      <Image
                        src={getGuildIcon(guild)!}
                        alt={guild.name}
                        width={64}
                        height={64}
                        className="rounded-full"
                      />
                    ) : (
                      <div className="w-16 h-16 rounded-full bg-discord-blurple flex items-center justify-center text-2xl font-bold">
                        {guild.name.charAt(0)}
                      </div>
                    )}
                    <div>
                      <h3 className="text-xl font-bold">{guild.name}</h3>
                      <p className="text-sm text-discord-green">✓ Bot Active</p>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}

        {guildsWithoutBot.length > 0 && (
          <div>
            <h2 className="text-2xl font-semibold mb-4 text-gray-400">Bot Not Added</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {guildsWithoutBot.map((guild) => (
                <div key={guild.id} className="card opacity-60">
                  <div className="flex items-center gap-4">
                    {getGuildIcon(guild) ? (
                      <Image
                        src={getGuildIcon(guild)!}
                        alt={guild.name}
                        width={64}
                        height={64}
                        className="rounded-full"
                      />
                    ) : (
                      <div className="w-16 h-16 rounded-full bg-gray-600 flex items-center justify-center text-2xl font-bold">
                        {guild.name.charAt(0)}
                      </div>
                    )}
                    <div>
                      <h3 className="text-xl font-bold">{guild.name}</h3>
                      <p className="text-sm text-gray-400">Bot not added</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {guilds.length === 0 && (
          <div className="card text-center">
            <p className="text-xl text-gray-400">No servers found. Make sure you have the Manage Server permission.</p>
          </div>
        )}
      </div>
    </div>
  );
}
