import { z } from 'zod';

/**
 * EmailLayout schema
 * 
 * The EmailLayout is the top-level container for email templates.
 * It provides styling options for the entire email and contains
 * all other blocks.
 */

const COLOR_SCHEMA = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/)
  .nullable()
  .optional();

const FONT_FAMILY_SCHEMA = z
  .enum([
    'MODERN_SANS',
    'BOOK_SANS',
    'ORGANIC_SANS',
    'GEOMETRIC_SANS',
    'HEAVY_SANS',
    'ROUNDED_SANS',
    'MODERN_SERIF',
    'BOOK_SERIF',
    'MONOSPACE',
  ])
  .nullable()
  .optional();

export const TemplateVariableSchema = z.object({
  name: z.string(),
  description: z.string().optional().nullable(),
  sampleValue: z.string().optional().nullable(),
});

export const EmailLayoutPropsSchema = z.object({
  backdropColor: COLOR_SCHEMA,
  backdropDisabled: z.boolean().optional().nullable(),
  borderColor: COLOR_SCHEMA,
  borderRadius: z.number().optional().nullable(),
  canvasColor: COLOR_SCHEMA,
  textColor: COLOR_SCHEMA,
  linkColor: COLOR_SCHEMA,
  visitedLinkColor: COLOR_SCHEMA,
  fontFamily: FONT_FAMILY_SCHEMA,
  childrenIds: z.array(z.string()).optional().nullable(),
  subject: z.string().optional().nullable(),
  variables: z.array(TemplateVariableSchema).optional().nullable(),
});

export type EmailLayoutProps = z.infer<typeof EmailLayoutPropsSchema>; 