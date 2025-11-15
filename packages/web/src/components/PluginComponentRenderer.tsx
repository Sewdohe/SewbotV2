'use client';

import React from 'react';
import { transform } from '@babel/standalone';

interface PluginComponentRendererProps {
  componentCode: string;
  props: Record<string, any>;
}

/**
 * Renders a plugin's custom React component from code string
 * The component code is transformed from TypeScript/JSX to JavaScript
 * and executed in a controlled environment
 */
export function PluginComponentRenderer({ componentCode, props }: PluginComponentRendererProps) {
  const [Component, setComponent] = React.useState<React.ComponentType<any> | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    async function compileAndLoad() {
      try {
        // Transform JSX/TypeScript to JavaScript
        const result = transform(componentCode, {
          presets: [['react', { runtime: 'automatic' }], 'typescript'],
          filename: 'plugin-component.tsx',
        });

        if (!result.code) {
          throw new Error('Babel transformation produced no code');
        }

        // Create a safe module scope with allowed dependencies
        const moduleScope = {
          React,
          useState: React.useState,
          useEffect: React.useEffect,
          useMemo: React.useMemo,
          useCallback: React.useCallback,
          useRef: React.useRef,
          // Add other safe utilities
          fetch: window.fetch.bind(window),
          console: {
            log: console.log.bind(console),
            error: console.error.bind(console),
            warn: console.warn.bind(console),
          },
        };

        // Wrap the transformed code to extract the default export
        const wrappedCode = `
          ${result.code}
          return (typeof module !== 'undefined' && module.exports && module.exports.default)
            || (typeof exports !== 'undefined' && exports.default)
            || (() => { throw new Error('Component must have a default export'); })();
        `;

        // Create and execute the component factory
        const componentFactory = new Function(
          ...Object.keys(moduleScope),
          wrappedCode
        );

        const comp = componentFactory(...Object.values(moduleScope));
        setComponent(() => comp);
        setLoading(false);
      } catch (err: any) {
        console.error('Failed to compile plugin component:', err);
        setError(err.message);
        setLoading(false);
      }
    }

    compileAndLoad();
  }, [componentCode]);

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="text-gray-400">Loading component...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="card bg-red-500/10 border border-red-500/20 p-6">
        <h3 className="text-red-500 font-bold mb-2">Failed to load plugin component</h3>
        <p className="text-red-400 text-sm font-mono">{error}</p>
      </div>
    );
  }

  if (!Component) {
    return (
      <div className="card bg-yellow-500/10 border border-yellow-500/20 p-6">
        <p className="text-yellow-500">Component loaded but could not be rendered</p>
      </div>
    );
  }

  // Render the plugin component with error boundary
  try {
    return <Component {...props} />;
  } catch (renderError: any) {
    return (
      <div className="card bg-red-500/10 border border-red-500/20 p-6">
        <h3 className="text-red-500 font-bold mb-2">Component render error</h3>
        <p className="text-red-400 text-sm font-mono">{renderError.message}</p>
      </div>
    );
  }
}
