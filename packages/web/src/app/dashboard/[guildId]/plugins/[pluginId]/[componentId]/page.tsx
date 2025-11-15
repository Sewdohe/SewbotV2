'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { api } from '@/lib/api';
import { PluginComponentRenderer } from '@/components/PluginComponentRenderer';

export default function PluginComponentPage() {
  const params = useParams();
  const { guildId, pluginId, componentId } = params;

  const [plugin, setPlugin] = useState<any>(null);
  const [component, setComponent] = useState<any>(null);
  const [config, setConfig] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const data = await api.getPlugin(guildId as string, pluginId as string);
        setPlugin(data.plugin);
        setConfig(data.currentConfig);

        // Find the component with matching ID
        const webComponent = data.plugin.webComponents?.find(
          (c: any) => c.id === componentId
        );

        if (!webComponent) {
          setError('Component not found');
        } else {
          setComponent(webComponent);
        }

        setLoading(false);
      } catch (err: any) {
        console.error('Failed to load plugin component:', err);
        setError(err.message || 'Failed to load plugin data');
        setLoading(false);
      }
    }
    load();
  }, [guildId, pluginId, componentId]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-gray-400">Loading...</div>
      </div>
    );
  }

  if (error || !component) {
    return (
      <div className="min-h-screen container-safe py-8">
        <div className="max-w-4xl mx-auto">
          <Link
            href={`/dashboard/${guildId}/plugins/${pluginId}`}
            className="text-discord-blurple hover:underline mb-6 inline-block"
          >
            ← Back to {plugin?.name || 'Plugin'}
          </Link>

          <div className="card bg-red-500/10 border border-red-500/20 p-6">
            <h2 className="text-red-500 font-bold mb-2">Error</h2>
            <p className="text-red-400">{error || 'Component not found'}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen container-safe py-8">
      <div className="max-w-4xl mx-auto">
        {/* Navigation breadcrumb */}
        <div className="mb-6 flex items-center gap-2 text-sm text-gray-400">
          <Link
            href={`/dashboard/${guildId}`}
            className="hover:text-discord-blurple transition-colors"
          >
            Dashboard
          </Link>
          <span>/</span>
          <Link
            href={`/dashboard/${guildId}/plugins/${pluginId}`}
            className="hover:text-discord-blurple transition-colors"
          >
            {plugin.name}
          </Link>
          <span>/</span>
          <span className="text-white">{component.name}</span>
        </div>

        {/* Component title */}
        <h1 className="text-4xl font-bold mb-6">{component.name}</h1>

        {/* Render the custom component */}
        <PluginComponentRenderer
          componentCode={component.componentCode}
          props={{
            guildId,
            pluginId,
            config,
            api,
          }}
        />
      </div>
    </div>
  );
}
