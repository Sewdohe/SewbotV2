'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import Link from 'next/link';
import { useParams } from 'next/navigation';

interface Plugin {
  id: string;
  name: string;
  description: string;
  version: string;
  author: string;
  enabled: boolean;
  dependencies?: {
    required?: string[];
    optional?: string[];
  };
}

export default function GuildPluginsPage() {
  const params = useParams();
  const guildId = params.guildId as string;

  const [plugins, setPlugins] = useState<Plugin[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadPlugins();
  }, [guildId]);

  async function loadPlugins() {
    try {
      const data = await api.getGuildPlugins(guildId);
      setPlugins(data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function togglePlugin(pluginId: string, currentlyEnabled: boolean) {
    try {
      if (currentlyEnabled) {
        await api.disablePlugin(guildId, pluginId);
        await loadPlugins();
      } else {
        await api.enablePlugin(guildId, pluginId);
        // Redirect to config page after enabling
        window.location.href = `/dashboard/${guildId}/plugins/${pluginId}`;
      }
    } catch (err: any) {
      // Show better error messages for dependency issues
      const errorData = err.response?.data;
      const errorMessage = errorData?.error || err.message;

      alert(`Failed to ${currentlyEnabled ? 'disable' : 'enable'} plugin:\n\n${errorMessage}`);

      // Reload plugins to ensure UI is in sync
      await loadPlugins();
    }
  }

  // Helper to get plugin name by ID
  function getPluginName(pluginId: string): string {
    const plugin = plugins.find(p => p.id === pluginId);
    return plugin?.name || pluginId;
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-xl">Loading...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="card max-w-md">
          <h2 className="text-2xl font-bold mb-4 text-discord-red">Error</h2>
          <p className="text-gray-300">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen p-8">
      <div className="max-w-6xl mx-auto">
        <div className="mb-8">
          <Link href="/dashboard" className="text-discord-blurple hover:underline mb-2 inline-block">
            ← Back to Servers
          </Link>
          <h1 className="text-4xl font-bold">Plugins</h1>
        </div>

        <div className="grid grid-cols-1 gap-6">
          {plugins.map((plugin) => (
            <div key={plugin.id} className="card">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <h3 className="text-2xl font-bold">{plugin.name}</h3>
                    <span className="text-sm text-gray-400">v{plugin.version}</span>
                    {plugin.enabled && (
                      <span className="px-2 py-1 bg-discord-green/20 text-discord-green text-xs rounded">
                        Active
                      </span>
                    )}
                  </div>
                  <p className="text-gray-300 mb-2">{plugin.description}</p>
                  <p className="text-sm text-gray-400">by {plugin.author}</p>

                  {/* Show dependencies if any */}
                  {(plugin.dependencies?.required && plugin.dependencies.required.length > 0) && (
                    <div className="mt-3 text-sm">
                      <span className="text-gray-400">Required plugins: </span>
                      <span className="text-discord-blurple">
                        {plugin.dependencies.required.map(getPluginName).join(', ')}
                      </span>
                    </div>
                  )}

                  {(plugin.dependencies?.optional && plugin.dependencies.optional.length > 0) && (
                    <div className="mt-2 text-sm">
                      <span className="text-gray-400">Optional plugins: </span>
                      <span className="text-gray-500">
                        {plugin.dependencies.optional.map(getPluginName).join(', ')}
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex gap-2 ml-4">
                  {plugin.enabled ? (
                    <>
                      <Link
                        href={`/dashboard/${guildId}/plugins/${plugin.id}`}
                        className="btn btn-primary"
                      >
                        Configure
                      </Link>
                      <button
                        onClick={() => togglePlugin(plugin.id, plugin.enabled)}
                        className="btn btn-danger"
                      >
                        Disable
                      </button>
                    </>
                  ) : (
                    <button
                      onClick={() => togglePlugin(plugin.id, plugin.enabled)}
                      className="btn btn-primary"
                    >
                      Enable
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}

          {plugins.length === 0 && (
            <div className="card text-center">
              <p className="text-xl text-gray-400">No plugins available</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
