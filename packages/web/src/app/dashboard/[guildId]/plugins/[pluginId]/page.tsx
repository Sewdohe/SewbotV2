'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { ConfigField } from '@/components/ConfigField';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';

interface ParsedField {
  key: string;
  type: string;
  description?: string;
  defaultValue?: any;
  required: boolean;
  validation: {
    min?: number;
    max?: number;
    pattern?: string;
    options?: string[];
  };
  metadata: any;
}

export default function PluginConfigPage() {
  const params = useParams();
  const router = useRouter();
  const guildId = params.guildId as string;
  const pluginId = params.pluginId as string;

  const [plugin, setPlugin] = useState<any>(null);
  const [schema, setSchema] = useState<any>(null);
  const [config, setConfig] = useState<Record<string, any>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);

  useEffect(() => {
    loadPlugin();
  }, [guildId, pluginId]);

  async function loadPlugin() {
    try {
      const data = await api.getPlugin(guildId, pluginId);
      setPlugin(data.plugin);
      setSchema(data.schema);
      setConfig(data.currentConfig);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSaveSuccess(false);

    try {
      await api.updatePluginConfig(guildId, pluginId, config);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err: any) {
      alert(`Failed to save config: ${err.message}`);
    } finally {
      setSaving(false);
    }
  }

  function handleChange(key: string, value: any) {
    setConfig((prev) => ({ ...prev, [key]: value }));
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
      <div className="max-w-4xl mx-auto">
        <div className="mb-8">
          <Link
            href={`/dashboard/${guildId}`}
            className="text-discord-blurple hover:underline mb-2 inline-block"
          >
            ← Back to Plugins
          </Link>
          <h1 className="text-4xl font-bold mb-2">{plugin.name}</h1>
          <p className="text-gray-300">{plugin.description}</p>
          <p className="text-sm text-gray-400 mt-1">
            v{plugin.version} by {plugin.author}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="card">
          <h2 className="text-2xl font-bold mb-6">Configuration</h2>

          {/* Help banner */}
          <div className="bg-discord-blurple/10 border border-discord-blurple/30 rounded-lg p-4 mb-6">
            <h3 className="text-sm font-semibold text-discord-blurple mb-1">
              ⚙️ Configure this plugin
            </h3>
            <p className="text-sm text-gray-300">
              Set up the options below and click "Save Configuration" for the changes to take effect.
              The bot will apply your settings immediately.
            </p>
          </div>

          {schema?.fields?.map((field: ParsedField) => (
            <ConfigField
              key={field.key}
              guildId={guildId}
              field={field}
              value={config[field.key] ?? field.defaultValue}
              onChange={(value) => handleChange(field.key, value)}
              allValues={config}
            />
          ))}

          {(!schema?.fields || schema.fields.length === 0) && (
            <p className="text-gray-400 mb-6">This plugin has no configurable options.</p>
          )}

          <div className="flex items-center gap-4">
            <button type="submit" disabled={saving} className="btn btn-primary">
              {saving ? 'Saving...' : 'Save Configuration'}
            </button>

            {saveSuccess && (
              <span className="text-discord-green flex items-center gap-2">
                <svg
                  className="w-5 h-5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M5 13l4 4L19 7"
                  />
                </svg>
                Saved successfully!
              </span>
            )}
          </div>
        </form>

        <div className="mt-8 card bg-gray-900">
          <h3 className="text-lg font-bold mb-2">Tips</h3>
          <ul className="list-disc list-inside text-gray-400 space-y-1">
            <li>Changes take effect immediately after saving</li>
            <li>The bot must be enabled for this plugin to work</li>
            <li>Make sure the bot has the necessary permissions in your server</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
