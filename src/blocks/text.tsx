import DOMPurify from 'dompurify';
import { marked, Renderer } from 'marked';
import React, { CSSProperties, useMemo } from 'react';
import { z } from 'zod';

import { type LinkColors, useLinkColors, VISITED_LINKS_CLASS } from './helpers/link-colors';
import { useSanitizeForDisplay } from './helpers/render-mode';
import { DISPLAY_CONTAINMENT_STYLE, sanitizeHtmlForDisplay } from './helpers/sanitize-for-display';

// EmailMarkdown Component
const ALLOWED_TAGS = [
  'a',
  'article',
  'b',
  'blockquote',
  'br',
  'caption',
  'code',
  'del',
  'details',
  'div',
  'em',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'hr',
  'i',
  'img',
  'ins',
  'kbd',
  'li',
  'main',
  'ol',
  'p',
  'pre',
  'section',
  'span',
  'strong',
  'sub',
  'summary',
  'sup',
  'table',
  'tbody',
  'td',
  'th',
  'thead',
  'tr',
  'u',
  'ul',
];
const ALLOWED_ATTR = [
  'style',
  'title',
  'src',
  'srcset',
  'alt',
  'width',
  'height',
  'href',
  'target',
  'align',
  'start',
];

function sanitizer(html: string): string {
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS,
    ALLOWED_ATTR,
  });
}

export type RenderMarkdownOptions = {
  /** Colour set inline on every link the markdown produces (`#RRGGBB`). */
  linkColor?: string | null;
};

class CustomRenderer extends Renderer {
  private readonly linkStyle: string;

  constructor(options?: RenderMarkdownOptions) {
    super();
    const linkColor = options?.linkColor;
    this.linkStyle = linkColor && /^#[0-9a-fA-F]{6}$/.test(linkColor) ? ` style="color:${linkColor}"` : '';
  }

  table(header: string, body: string) {
    return `<table width="100%">
<thead>
${header}</thead>
<tbody>
${body}</tbody>
</table>`;
  }

  link(href: string, title: string | null, text: string) {
    if (!title) {
      return `<a href="${href}" target="_blank"${this.linkStyle}>${text}</a>`;
    }
    return `<a href="${href}" title="${title}" target="_blank"${this.linkStyle}>${text}</a>`;
  }

  // Give paragraphs an explicit bottom margin that matches a blank line in the
  // raw source. Without this, click-to-edit swaps the rendered div (flattened
  // by ambient CSS) for a textarea whose blank lines take a full line-height,
  // causing a visible layout jump.
  paragraph(text: string) {
    return `<p style="margin:0 0 1em 0">${text}</p>`;
  }

  list(body: string, ordered: boolean, start: number) {
    const tag = ordered ? 'ol' : 'ul';
    const type = ordered ? 'list-style-type:decimal' : 'list-style-type:disc';
    const startAttr = ordered && start !== 1 ? ` start="${start}"` : '';
    return `<${tag} style="margin:0 0 1em 0;padding-left:1.5em;${type}"${startAttr}>${body}</${tag}>`;
  }

  listitem(text: string) {
    return `<li style="margin-bottom:0.25em">${text}</li>`;
  }
}

export function renderMarkdownString(str: string, options?: RenderMarkdownOptions): string {
  const html = marked.parse(str, {
    async: false,
    breaks: true,
    gfm: true,
    pedantic: false,
    silent: false,
    renderer: new CustomRenderer(options),
  });
  if (typeof html !== 'string') {
    throw new Error('marked.parse did not return a string');
  }
  return sanitizer(html);
}

export function renderInlineMarkdownString(str: string, options?: RenderMarkdownOptions): string {
  const html = marked.parseInline(str, {
    async: false,
    breaks: true,
    gfm: true,
    pedantic: false,
    silent: false,
    renderer: new CustomRenderer(options),
  });
  if (typeof html !== 'string') {
    throw new Error('marked.parseInline did not return a string');
  }
  return sanitizer(html);
}

type EmailMarkdownProps = {
  style: CSSProperties;
  markdown: string;
};

/** Class for the element wrapping rendered markdown, present only when a visited colour is set. */
export function getMarkdownWrapperClassName({ visitedLinkColor }: LinkColors): string | undefined {
  return visitedLinkColor ? VISITED_LINKS_CLASS : undefined;
}

function EmailMarkdown({ markdown, style }: EmailMarkdownProps) {
  const sanitize = useSanitizeForDisplay();
  const linkColors = useLinkColors();
  const { linkColor } = linkColors;
  const data = useMemo(() => {
    // renderMarkdownString's own sanitiser is part of the exported email and
    // stays as is; in a live DOM the display sanitiser is applied on top.
    const html = renderMarkdownString(markdown, { linkColor });
    return sanitize ? sanitizeHtmlForDisplay(html) : html;
  }, [markdown, sanitize, linkColor]);
  const wStyle = sanitize ? { ...style, ...DISPLAY_CONTAINMENT_STYLE } : style;
  return (
    <div
      className={getMarkdownWrapperClassName(linkColors)}
      style={wStyle}
      dangerouslySetInnerHTML={{ __html: data }}
    />
  );
}

// Text Component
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

function getFontFamily(fontFamily: z.infer<typeof FONT_FAMILY_SCHEMA>) {
  switch (fontFamily) {
    case 'MODERN_SANS':
      return '"Helvetica Neue", "Arial Nova", "Nimbus Sans", Arial, sans-serif';
    case 'BOOK_SANS':
      return 'Optima, Candara, "Noto Sans", source-sans-pro, sans-serif';
    case 'ORGANIC_SANS':
      return 'Seravek, "Gill Sans Nova", Ubuntu, Calibri, "DejaVu Sans", source-sans-pro, sans-serif';
    case 'GEOMETRIC_SANS':
      return 'Avenir, "Avenir Next LT Pro", Montserrat, Corbel, "URW Gothic", source-sans-pro, sans-serif';
    case 'HEAVY_SANS':
      return 'Bahnschrift, "DIN Alternate", "Franklin Gothic Medium", "Nimbus Sans Narrow", sans-serif-condensed, sans-serif';
    case 'ROUNDED_SANS':
      return 'ui-rounded, "Hiragino Maru Gothic ProN", Quicksand, Comfortaa, Manjari, "Arial Rounded MT Bold", Calibri, source-sans-pro, sans-serif';
    case 'MODERN_SERIF':
      return 'Charter, "Bitstream Charter", "Sitka Text", Cambria, serif';
    case 'BOOK_SERIF':
      return '"Iowan Old Style", "Palatino Linotype", "URW Palladio L", P052, serif';
    case 'MONOSPACE':
      return '"Nimbus Mono PS", "Courier New", "Cutive Mono", monospace';
  }
  return undefined;
}

const COLOR_SCHEMA = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/)
  .nullable()
  .optional();

const PADDING_SCHEMA = z
  .object({
    top: z.number(),
    bottom: z.number(),
    right: z.number(),
    left: z.number(),
  })
  .optional()
  .nullable();

const getPadding = (padding: z.infer<typeof PADDING_SCHEMA>) =>
  padding ? `${padding.top}px ${padding.right}px ${padding.bottom}px ${padding.left}px` : undefined;

export const TextPropsSchema = z.object({
  style: z
    .object({
      color: COLOR_SCHEMA,
      backgroundColor: COLOR_SCHEMA,
      fontSize: z.number().gte(0).optional().nullable(),
      fontFamily: FONT_FAMILY_SCHEMA,
      fontWeight: z.enum(['bold', 'normal']).optional().nullable(),
      lineHeight: z.number().gte(0).optional().nullable(),
      letterSpacing: z.number().optional().nullable(),
      textAlign: z.enum(['left', 'center', 'right']).optional().nullable(),
      padding: PADDING_SCHEMA,
    })
    .optional()
    .nullable(),
  props: z
    .object({
      markdown: z.boolean().optional().nullable(),
      text: z.string().optional().nullable(),
    })
    .optional()
    .nullable(),
});

export type TextProps = z.infer<typeof TextPropsSchema>;
// Export for runtime usage
export const TextProps = TextPropsSchema;

export const TextPropsDefaults = {
  text: '',
};

export function Text({ style, props }: TextProps) {
  const wStyle: CSSProperties = {
    color: style?.color ?? undefined,
    backgroundColor: style?.backgroundColor ?? undefined,
    fontSize: style?.fontSize ?? undefined,
    fontFamily: getFontFamily(style?.fontFamily),
    fontWeight: style?.fontWeight ?? undefined,
    lineHeight: style?.lineHeight ?? undefined,
    letterSpacing: style?.letterSpacing != null ? `${style.letterSpacing}px` : undefined,
    textAlign: style?.textAlign ?? undefined,
    padding: getPadding(style?.padding),
  };

  const text = props?.text ?? TextPropsDefaults.text;
  if (props?.markdown) {
    return <EmailMarkdown style={wStyle} markdown={text} />;
  }
  return <div style={wStyle}>{text}</div>;
}

// Export the Text component as default
export default Text;

// Also export the EmailMarkdown component for direct use if needed
export { EmailMarkdown }; 