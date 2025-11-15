import { z } from 'zod';
import type { ParsedConfigSchema, ParsedConfigField, FieldMetadata } from '../types/config';
import type { Plugin } from '../types/plugin';
import { getZodMetadata } from './zodExtensions';

/**
 * Parse a Zod schema into a format suitable for UI rendering
 */
export function parseZodSchema(schema: z.ZodObject<any>): ParsedConfigSchema {
  const shape = schema.shape;
  const fields: ParsedConfigField[] = [];

  for (const [key, zodType] of Object.entries(shape)) {
    fields.push(parseZodType(key, zodType as z.ZodTypeAny));
  }

  return { fields };
}

/**
 * Parse a single Zod type into a field definition
 */
function parseZodType(key: string, zodType: z.ZodTypeAny): ParsedConfigField {
  let unwrapped = zodType;
  let required = true;
  let defaultValue: any = undefined;

  // Unwrap optional/default/nullable
  if (unwrapped instanceof z.ZodOptional) {
    required = false;
    unwrapped = unwrapped._def.innerType;
  }

  if (unwrapped instanceof z.ZodDefault) {
    defaultValue = unwrapped._def.defaultValue();
    unwrapped = unwrapped._def.innerType;
  }

  if (unwrapped instanceof z.ZodNullable) {
    required = false;
    unwrapped = unwrapped._def.innerType;
  }

  // Extract metadata from Zod schema (using our custom .meta() extension)
  const metadata: FieldMetadata = getZodMetadata(zodType) || {};
  const description = (zodType as any)._def.description;

  // Determine type and validation
  const field: ParsedConfigField = {
    key,
    type: getZodTypeName(unwrapped),
    description,
    defaultValue,
    required,
    validation: extractValidation(unwrapped),
    metadata,
  };

  // Auto-detect UI type if not specified
  if (!field.metadata.uiType) {
    field.metadata.uiType = inferUIType(field);
  }

  return field;
}

/**
 * Get the type name from a Zod type
 */
function getZodTypeName(zodType: z.ZodTypeAny): ParsedConfigField['type'] {
  if (zodType instanceof z.ZodString) return 'string';
  if (zodType instanceof z.ZodNumber) return 'number';
  if (zodType instanceof z.ZodBoolean) return 'boolean';
  if (zodType instanceof z.ZodArray) return 'array';
  if (zodType instanceof z.ZodObject) return 'object';
  if (zodType instanceof z.ZodEnum) return 'enum';
  return 'unknown';
}

/**
 * Extract validation rules from a Zod type
 */
function extractValidation(zodType: z.ZodTypeAny): ParsedConfigField['validation'] {
  const validation: ParsedConfigField['validation'] = {};

  if (zodType instanceof z.ZodString) {
    const checks = (zodType as any)._def.checks || [];
    for (const check of checks) {
      if (check.kind === 'min') validation.min = check.value;
      if (check.kind === 'max') validation.max = check.value;
      if (check.kind === 'regex') validation.pattern = check.regex.source;
    }
  }

  if (zodType instanceof z.ZodNumber) {
    const checks = (zodType as any)._def.checks || [];
    for (const check of checks) {
      if (check.kind === 'min') validation.min = check.value;
      if (check.kind === 'max') validation.max = check.value;
      if (check.kind === 'int') validation.min = Math.ceil(validation.min || 0);
    }
  }

  if (zodType instanceof z.ZodEnum) {
    validation.options = zodType._def.values;
  }

  return validation;
}

/**
 * Infer the appropriate UI type based on field properties
 */
function inferUIType(field: ParsedConfigField): FieldMetadata['uiType'] {
  // Boolean always checkbox
  if (field.type === 'boolean') return 'checkbox';

  // Number with min/max range becomes slider
  if (field.type === 'number') {
    if (field.validation.min !== undefined && field.validation.max !== undefined) {
      const range = field.validation.max - field.validation.min;
      if (range <= 1000) return 'slider';
    }
    return 'number';
  }

  // Enum becomes select
  if (field.type === 'enum') return 'select';

  // String with max > 100 becomes textarea
  if (field.type === 'string') {
    if (field.validation.max && field.validation.max > 100) return 'textarea';
  }

  // Default to text
  return 'text';
}

/**
 * Convert a full Plugin object into database-ready format
 * This is used for automatic plugin registration
 */
export interface PluginRegistrationData {
  id: string;
  name: string;
  description: string;
  version: string;
  author: string;
  configSchema: string; // JSON stringified ParsedConfigSchema
  dependencies: string; // JSON stringified { required?: string[], optional?: string[] }
  webComponents: string; // JSON stringified PluginWebComponent[]
}

export function parsePluginForRegistration(plugin: Plugin): PluginRegistrationData {
  const { metadata } = plugin;

  // Parse the Zod schema into UI-friendly format
  const parsedSchema = parseZodSchema(metadata.configSchema as z.ZodObject<any>);

  // Serialize dependencies
  const dependencies = JSON.stringify(metadata.dependencies || {});

  // Serialize web components
  const webComponents = JSON.stringify(metadata.webComponents || []);

  return {
    id: metadata.id,
    name: metadata.name,
    description: metadata.description,
    version: metadata.version,
    author: metadata.author,
    configSchema: JSON.stringify(parsedSchema),
    dependencies,
    webComponents,
  };
}
