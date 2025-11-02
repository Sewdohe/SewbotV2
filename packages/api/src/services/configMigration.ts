import type { ParsedConfigSchema } from '@discord-bot-manager/shared';

/**
 * Merge existing guild config with new plugin schema
 * Strategy: Keep existing values, add new fields with defaults, remove obsolete fields
 */
export function mergeConfigWithNewSchema(
  existingConfig: Record<string, any>,
  newSchema: ParsedConfigSchema
): {
  mergedConfig: Record<string, any>;
  changes: {
    added: string[];
    removed: string[];
    kept: string[];
  };
} {
  const mergedConfig: Record<string, any> = {};
  const changes = {
    added: [] as string[],
    removed: [] as string[],
    kept: [] as string[],
  };

  // Get all field keys from new schema
  const newFieldKeys = new Set(newSchema.fields.map((f) => f.key));
  const existingKeys = new Set(Object.keys(existingConfig));

  // Process each field in the new schema
  for (const field of newSchema.fields) {
    if (existingKeys.has(field.key)) {
      // Field exists in old config - keep the value
      mergedConfig[field.key] = existingConfig[field.key];
      changes.kept.push(field.key);
    } else {
      // New field - use default value
      if (field.defaultValue !== undefined) {
        mergedConfig[field.key] = field.defaultValue;
      }
      changes.added.push(field.key);
    }
  }

  // Find removed fields (in old config but not in new schema)
  for (const key of existingKeys) {
    if (!newFieldKeys.has(key)) {
      changes.removed.push(key);
    }
  }

  return {
    mergedConfig,
    changes,
  };
}

/**
 * Validate a config object against a schema
 * Returns validation errors if any
 */
export function validateConfig(
  config: Record<string, any>,
  schema: ParsedConfigSchema
): string[] {
  const errors: string[] = [];

  for (const field of schema.fields) {
    const value = config[field.key];

    // Check required fields
    if (field.required && (value === undefined || value === null || value === '')) {
      errors.push(`Field '${field.key}' is required`);
      continue;
    }

    // Skip validation if value is not present and not required
    if (value === undefined || value === null) continue;

    // Type validation
    const actualType = typeof value;
    if (field.type === 'number' && actualType !== 'number') {
      errors.push(`Field '${field.key}' must be a number`);
    } else if (field.type === 'boolean' && actualType !== 'boolean') {
      errors.push(`Field '${field.key}' must be a boolean`);
    } else if (field.type === 'string' && actualType !== 'string') {
      errors.push(`Field '${field.key}' must be a string`);
    }

    // Validation rules
    if (field.type === 'string' && typeof value === 'string') {
      if (field.validation.min && value.length < field.validation.min) {
        errors.push(`Field '${field.key}' must be at least ${field.validation.min} characters`);
      }
      if (field.validation.max && value.length > field.validation.max) {
        errors.push(`Field '${field.key}' must be at most ${field.validation.max} characters`);
      }
      if (field.validation.pattern) {
        const regex = new RegExp(field.validation.pattern);
        if (!regex.test(value)) {
          errors.push(`Field '${field.key}' does not match required pattern`);
        }
      }
    }

    if (field.type === 'number' && typeof value === 'number') {
      if (field.validation.min !== undefined && value < field.validation.min) {
        errors.push(`Field '${field.key}' must be at least ${field.validation.min}`);
      }
      if (field.validation.max !== undefined && value > field.validation.max) {
        errors.push(`Field '${field.key}' must be at most ${field.validation.max}`);
      }
    }
  }

  return errors;
}
