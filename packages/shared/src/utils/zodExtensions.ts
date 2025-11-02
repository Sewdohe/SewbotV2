import { z } from 'zod';

/**
 * UI metadata that can be attached to Zod schema fields
 */
export interface ZodUIMetadata {
  /**
   * UI component type to render
   * - 'text': Standard text input (default for strings)
   * - 'textarea': Multi-line text input
   * - 'number': Number input (default for numbers)
   * - 'checkbox': Checkbox (default for booleans)
   * - 'slider': Range slider with value display
   * - 'select': Dropdown select
   * - 'color-picker': Color picker with hex input
   * - 'channel-select': Discord channel selector
   * - 'role-select': Discord role selector
   */
  uiType?:
    | 'text'
    | 'textarea'
    | 'number'
    | 'checkbox'
    | 'slider'
    | 'select'
    | 'color-picker'
    | 'channel-select'
    | 'role-select';

  /**
   * Display label for the field (defaults to field key)
   */
  label?: string;

  /**
   * Placeholder text for input fields
   */
  placeholder?: string;

  /**
   * Help text displayed below the field
   */
  helpText?: string;

  /**
   * Number of rows for textarea (default 3)
   */
  rows?: number;

  /**
   * Minimum value for slider
   */
  min?: number;

  /**
   * Maximum value for slider
   */
  max?: number;

  /**
   * Step value for slider
   */
  step?: number;

  /**
   * Suffix to display after value (e.g., "seconds", "%")
   */
  suffix?: string;

  /**
   * Conditional display logic
   */
  showIf?: {
    field: string;
    equals?: any;
  };

  /**
   * Whether the field can be empty/null
   */
  nullable?: boolean;
}

/**
 * Extended Zod types with .meta() method
 */
declare module 'zod' {
  interface ZodType<Output = any, Def extends z.ZodTypeDef = z.ZodTypeDef, Input = Output> {
    meta(metadata: ZodUIMetadata): this;
  }
}

/**
 * Add .meta() method to all Zod types
 * This allows chaining like: z.string().describe('...').meta({ uiType: 'channel-select' })
 */
export function extendZod() {
  const meta = function (this: z.ZodType, metadata: ZodUIMetadata) {
    // Store metadata in the Zod type's internal definition
    // Using 'as any' because we're extending the internal structure
    (this._def as any).metadata = metadata;
    return this;
  };

  // Add to ZodType prototype so all Zod types inherit it
  (z.ZodType.prototype as any).meta = meta;
}

/**
 * Get metadata from a Zod type
 */
export function getZodMetadata(zodType: z.ZodType): ZodUIMetadata | undefined {
  return (zodType as any)._def?.metadata;
}

/**
 * Initialize Zod extensions
 * Call this once at app startup
 */
export function initZodExtensions() {
  extendZod();
}

// Auto-initialize when this module is imported
// This ensures .meta() is available before plugin schemas are defined
initZodExtensions();
