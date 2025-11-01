import { z } from 'zod';

/**
 * Type of config schema (always Zod for now)
 */
export type ConfigSchema = z.ZodObject<any>;

/**
 * UI metadata for form field rendering
 */
export interface FieldMetadata {
  uiType?:
    | 'text'
    | 'textarea'
    | 'number'
    | 'slider'
    | 'checkbox'
    | 'select'
    | 'color-picker'
    | 'channel-select'
    | 'role-select'
    | 'user-select'
    | 'multi-select';
  label?: string;
  placeholder?: string;
  helpText?: string;
  rows?: number;
  min?: number;
  max?: number;
  step?: number;
  suffix?: string;
  options?: Array<{ value: string; label: string }>;
  showIf?: {
    field: string;
    equals?: any;
    notEquals?: any;
  };
  nullable?: boolean;
}

/**
 * A parsed configuration field from a Zod schema
 */
export interface ParsedConfigField {
  key: string;
  type: 'string' | 'number' | 'boolean' | 'array' | 'object' | 'enum' | 'unknown';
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
}

/**
 * A fully parsed configuration schema ready for UI rendering
 */
export interface ParsedConfigSchema {
  fields: ParsedConfigField[];
}
