'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { PluginComponentRenderer } from './PluginComponentRenderer';

interface FieldMetadata {
  uiType?: string;
  label?: string;
  placeholder?: string;
  helpText?: string;
  rows?: number;
  min?: number;
  max?: number;
  step?: number;
  suffix?: string;
  showIf?: {
    field: string;
    equals?: any;
  };
  nullable?: boolean;
}

interface ConfigFieldProps {
  guildId: string;
  field: {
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
    metadata: FieldMetadata;
  };
  value: any;
  onChange: (value: any) => void;
  allValues: Record<string, any>;
  customComponents?: any[]; // Plugin web components
}

export function ConfigField({ guildId, field, value, onChange, allValues, customComponents }: ConfigFieldProps) {
  const [channels, setChannels] = useState<any[]>([]);
  const [roles, setRoles] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (field.metadata.uiType === 'channel-select') {
      loadChannels();
    } else if (field.metadata.uiType === 'role-select' || field.metadata.uiType === 'role-multi-select') {
      loadRoles();
    }
  }, [field.metadata.uiType, guildId]);

  async function loadChannels() {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getGuildChannels(guildId);
      setChannels(data);
      console.log(`Loaded ${data.length} channels for guild ${guildId}`);
    } catch (err: any) {
      const errorMsg = err.message || 'Failed to load channels';
      console.error('Failed to load channels:', err);
      setError(errorMsg);
    } finally {
      setLoading(false);
    }
  }

  async function loadRoles() {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getGuildRoles(guildId);
      setRoles(data);
      console.log(`Loaded ${data.length} roles for guild ${guildId}`);
    } catch (err: any) {
      const errorMsg = err.message || 'Failed to load roles';
      console.error('Failed to load roles:', err);
      setError(errorMsg);
    } finally {
      setLoading(false);
    }
  }

  // Check conditional rendering
  if (field.metadata.showIf) {
    const { field: dependentField, equals } = field.metadata.showIf;
    const dependentValue = allValues[dependentField];

    if (equals !== undefined && dependentValue !== equals) {
      return null;
    }
  }

  const label = field.metadata.label || field.key;
  const helpText = field.metadata.helpText || field.description;

  function renderInput() {
    // Check for custom field component first
    if (customComponents && field.metadata.uiType) {
      const customComponent = customComponents.find(
        (c: any) => c.isConfigField && c.fieldType === field.metadata.uiType
      );

      if (customComponent) {
        return (
          <PluginComponentRenderer
            componentCode={customComponent.componentCode}
            props={{
              field,
              value,
              onChange,
              allValues,
              guildId,
            }}
          />
        );
      }
    }

    // Default built-in field types
    switch (field.metadata.uiType) {
      case 'checkbox':
        return (
          <label className="flex items-center cursor-pointer touch-manipulation">
            <input
              type="checkbox"
              checked={value || false}
              onChange={(e) => onChange(e.target.checked)}
              className="w-6 h-6 sm:w-5 sm:h-5 rounded bg-gray-700 border-gray-600 text-discord-blurple focus:ring-discord-blurple focus:ring-offset-gray-800 touch-manipulation"
            />
            <span className="ml-3 text-sm sm:text-base text-gray-300">{label}</span>
          </label>
        );

      case 'textarea':
        return (
          <textarea
            value={value || ''}
            onChange={(e) => onChange(e.target.value)}
            placeholder={field.metadata.placeholder}
            rows={field.metadata.rows || 3}
            className="input w-full"
            required={field.required}
          />
        );

      case 'number':
        return (
          <input
            type="number"
            value={value ?? ''}
            onChange={(e) => onChange(parseFloat(e.target.value))}
            min={field.metadata.min ?? field.validation?.min}
            max={field.metadata.max ?? field.validation?.max}
            className="input w-full"
            required={field.required}
          />
        );

      case 'slider':
        return (
          <div>
            <input
              type="range"
              value={value ?? field.defaultValue}
              onChange={(e) => onChange(parseInt(e.target.value))}
              min={field.metadata.min || field.validation.min || 0}
              max={field.metadata.max || field.validation.max || 100}
              step={field.metadata.step || 1}
              className="w-full h-3 sm:h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer touch-manipulation"
            />
            <div className="text-sm sm:text-sm text-gray-400 mt-2 text-center font-medium">
              {value ?? field.defaultValue}
              {field.metadata.suffix && ` ${field.metadata.suffix}`}
            </div>
          </div>
        );

      case 'color-picker':
        return (
          <div className="flex flex-col xs:flex-row items-stretch xs:items-center gap-3 xs:gap-4">
            <input
              type="color"
              value={value || field.defaultValue}
              onChange={(e) => onChange(e.target.value)}
              className="h-12 xs:h-12 w-full xs:w-20 rounded cursor-pointer bg-gray-700 border border-gray-600 touch-manipulation"
            />
            <input
              type="text"
              value={value || field.defaultValue}
              onChange={(e) => onChange(e.target.value)}
              placeholder="#5865F2"
              className="input flex-1"
            />
          </div>
        );

      case 'select':
        return (
          <select
            value={value || ''}
            onChange={(e) => onChange(e.target.value)}
            className="input w-full"
            required={field.required}
          >
            {field.metadata.nullable && <option value="">None</option>}
            {field.validation.options?.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        );

      case 'channel-select':
        if (loading) return <div className="input text-sm sm:text-base">Loading channels...</div>;
        if (error) {
          return (
            <div className="input bg-discord-red/10 border-discord-red text-discord-red text-sm sm:text-base">
              {error}
            </div>
          );
        }
        return (
          <select
            value={value || ''}
            onChange={(e) => onChange(e.target.value)}
            className="input w-full"
            required={field.required}
          >
            <option value="">Select a channel</option>
            {channels.map((channel) => (
              <option key={channel.id} value={channel.id}>
                #{channel.name}
              </option>
            ))}
          </select>
        );

      case 'role-select':
        if (loading) return <div className="input text-sm sm:text-base">Loading roles...</div>;
        if (error) {
          return (
            <div className="input bg-discord-red/10 border-discord-red text-discord-red text-sm sm:text-base">
              {error}
            </div>
          );
        }
        return (
          <select
            value={value || ''}
            onChange={(e) => onChange(e.target.value)}
            className="input w-full"
          >
            {field.metadata.nullable && <option value="">None</option>}
            {roles.map((role) => (
              <option key={role.id} value={role.id}>
                {role.name}
              </option>
            ))}
          </select>
        );

      case 'role-multi-select': {
        if (loading) return <div className="input text-sm sm:text-base">Loading roles...</div>;
        if (error) {
          return (
            <div className="input bg-discord-red/10 border-discord-red text-discord-red text-sm sm:text-base">
              {error}
            </div>
          );
        }

        const selectedRoles = Array.isArray(value) ? value : [];

        const handleRoleToggle = (roleId: string) => {
          const newSelection = selectedRoles.includes(roleId)
            ? selectedRoles.filter((id) => id !== roleId)
            : [...selectedRoles, roleId];
          onChange(newSelection);
        };

        return (
          <div className="border border-gray-600 rounded-lg bg-gray-700 max-h-64 overflow-y-auto">
            {roles.length === 0 ? (
              <div className="p-4 text-sm text-gray-400 text-center">
                No roles available
              </div>
            ) : (
              <div className="p-2">
                {roles.map((role) => (
                  <label
                    key={role.id}
                    className="flex items-center p-2 sm:p-3 hover:bg-gray-600 rounded cursor-pointer touch-manipulation transition-colors"
                  >
                    <input
                      type="checkbox"
                      checked={selectedRoles.includes(role.id)}
                      onChange={() => handleRoleToggle(role.id)}
                      className="w-5 h-5 sm:w-4 sm:h-4 rounded bg-gray-800 border-gray-500 text-discord-blurple focus:ring-discord-blurple focus:ring-offset-gray-700 touch-manipulation"
                    />
                    <span className="ml-3 text-sm sm:text-base text-gray-200 flex-1">
                      {role.name}
                    </span>
                    <span className="text-xs text-gray-500 ml-2">
                      {role.id}
                    </span>
                  </label>
                ))}
              </div>
            )}
            {selectedRoles.length > 0 && (
              <div className="border-t border-gray-600 p-3 bg-gray-800/50">
                <div className="text-xs sm:text-sm text-gray-400 mb-2">
                  Selected: {selectedRoles.length} role{selectedRoles.length !== 1 ? 's' : ''}
                </div>
                <div className="flex flex-wrap gap-2">
                  {selectedRoles.map((roleId) => {
                    const role = roles.find((r) => r.id === roleId);
                    if (!role) return null;
                    return (
                      <span
                        key={roleId}
                        className="inline-flex items-center gap-1 px-2 py-1 bg-discord-blurple/20 text-discord-blurple rounded text-xs sm:text-sm"
                      >
                        {role.name}
                        <button
                          type="button"
                          onClick={() => handleRoleToggle(roleId)}
                          className="hover:text-white transition-colors touch-manipulation"
                          aria-label={`Remove ${role.name}`}
                        >
                          ×
                        </button>
                      </span>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        );
      }

      default:
        return (
          <input
            type="text"
            value={value || ''}
            onChange={(e) => onChange(e.target.value)}
            placeholder={field.metadata.placeholder}
            className="input w-full"
            required={field.required}
          />
        );
    }
  }

  // For checkbox, render differently
  if (field.metadata.uiType === 'checkbox') {
    return (
      <div className="mb-5 sm:mb-6">
        {renderInput()}
        {helpText && <p className="text-xs sm:text-sm text-gray-400 mt-2 ml-9 sm:ml-8">{helpText}</p>}
      </div>
    );
  }

  return (
    <div className="mb-5 sm:mb-6">
      <label className="label">
        {label}
        {field.required && <span className="text-discord-red ml-1">*</span>}
      </label>
      {renderInput()}
      {helpText && <p className="text-xs sm:text-sm text-gray-400 mt-2">{helpText}</p>}
    </div>
  );
}
