import DOMPurify, { type DOMPurify as TDOMPurify } from 'dompurify';
import type { CSSProperties } from 'react';

// Display sanitising for author-controlled markup.
//
// The editor canvas and the Reader render templates straight into the host
// application's own document, on the host's origin. Markup a template author
// put into an Html block (or into markdown text) must therefore not be able to
// run script, submit forms with the host's cookies, frame other pages, change
// the host's base URL, restyle the host UI or lay an invisible overlay over it.
//
// This module is ONLY for what is displayed in a browser DOM. The exported
// email (renderToStaticMarkup) is the author's HTML and is never passed
// through here: email needs things a browser page must not get, such as
// Outlook conditional comments and global <style> blocks.

// Email-friendly allow-list. No form controls, no frames/objects/embeds, no
// script/meta/base/link, no SVG or MathML (they are not reliable in email and
// are a common sanitiser-bypass surface).
export const DISPLAY_ALLOWED_TAGS = [
  'a',
  'abbr',
  'address',
  'article',
  'b',
  'bdi',
  'bdo',
  'big',
  'blockquote',
  'br',
  'caption',
  'center',
  'cite',
  'code',
  'col',
  'colgroup',
  'dd',
  'del',
  'details',
  'dfn',
  'div',
  'dl',
  'dt',
  'em',
  'figcaption',
  'figure',
  'font',
  'footer',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'header',
  'hr',
  'i',
  'img',
  'ins',
  'kbd',
  'li',
  'main',
  'mark',
  'ol',
  'p',
  'pre',
  'q',
  's',
  'samp',
  'section',
  'small',
  'span',
  'strike',
  'strong',
  'sub',
  'summary',
  'sup',
  'table',
  'tbody',
  'td',
  'tfoot',
  'th',
  'thead',
  'time',
  'tr',
  'tt',
  'u',
  'ul',
  'var',
  'wbr',
];

// Attributes real emails use, including the legacy presentational ones
// Outlook and older clients rely on. Event handlers are never allowed
// (DOMPurify removes every on* attribute regardless of this list). aria-* and
// data-* attributes are kept by DOMPurify's defaults.
export const DISPLAY_ALLOWED_ATTR = [
  'abbr',
  'align',
  'alt',
  'background',
  'bgcolor',
  'border',
  'cellpadding',
  'cellspacing',
  'class',
  'color',
  'colspan',
  'datetime',
  'dir',
  'face',
  'frame',
  'headers',
  'height',
  'href',
  'hspace',
  'id',
  'lang',
  'nowrap',
  'open',
  'rel',
  'reversed',
  'role',
  'rowspan',
  'rules',
  'scope',
  'size',
  'span',
  'src',
  'srcset',
  'start',
  'style',
  'summary',
  'target',
  'title',
  'type',
  'valign',
  'vspace',
  'width',
];

// The live block container: a containing block for absolutely AND fixed
// positioned descendants (contain: layout paint), which also clips them to the
// block's box and gives them their own stacking context. inline-size
// containment keeps oversized content (a 100vw element) from widening the
// block, or the email table around it, past the email's own width. A
// full-screen `position: fixed` element inside the block therefore cannot
// cover, or take clicks from, anything outside the block.
export const DISPLAY_CONTAINMENT_STYLE: CSSProperties = {
  position: 'relative',
  maxWidth: '100%',
  overflowX: 'auto',
  overflowY: 'hidden',
  contain: 'inline-size layout paint',
};

const SCOPE_ATTR = 'data-ee-html-scope';

let purifier: TDOMPurify | null = null;
let scopeCounter = 0;

/** True when a browser DOM is available to sanitise with (false during server rendering). */
export function canSanitizeForDisplay(): boolean {
  return typeof window !== 'undefined' && typeof window.document !== 'undefined' && DOMPurify.isSupported;
}

// A private DOMPurify instance: hooks and config set here must not leak into
// the shared default instance (used by the Text block's export path, and
// possibly by the host application itself).
function getPurifier(): TDOMPurify {
  if (purifier) return purifier;
  const p = DOMPurify(window);
  p.setConfig({
    ALLOWED_TAGS: DISPLAY_ALLOWED_TAGS,
    ALLOWED_ATTR: DISPLAY_ALLOWED_ATTR,
    // Prefix id/name values ("user-content-") so author markup cannot clobber
    // host globals (window.<id>) or collide with the host's element ids.
    SANITIZE_NAMED_PROPS: true,
    // Keep leading whitespace/nodes in the body instead of letting the parser
    // hoist them into a discarded <head>.
    FORCE_BODY: true,
  });
  p.addHook('afterSanitizeAttributes', (node) => {
    const el = node as Element;
    if (!el || typeof el.getAttribute !== 'function') return;
    neutraliseFixedPosition(el as HTMLElement);
    if (el.tagName === 'A' && el.hasAttribute('href')) {
      // Never navigate the host page itself, and never give the opened page a
      // handle back to the host window.
      el.setAttribute('target', '_blank');
      el.setAttribute('rel', 'noopener noreferrer');
    } else if (el.hasAttribute('target')) {
      el.removeAttribute('target');
    }
  });
  purifier = p;
  return p;
}

function neutraliseFixedPosition(el: HTMLElement) {
  const style = el.style;
  if (!style) return;
  const position = style.getPropertyValue('position').trim().toLowerCase();
  if (position === 'fixed' || position === 'sticky') {
    style.removeProperty('position');
    if (!style.cssText) el.removeAttribute('style');
  }
}

export type SanitizeForDisplayOptions = {
  /**
   * 'scope' keeps <style> blocks but rewrites every rule so it can only match
   * inside this block (selectors prefixed with a per-block scope; html/body/
   * :root mapped to the block; @import, @font-face, @keyframes and other
   * global at-rules dropped). 'drop' removes them. Default 'drop'.
   */
  styleBlocks?: 'scope' | 'drop';
};

/**
 * Sanitise author HTML for display inside the host page. Returns the input
 * unchanged when no DOM is available (server rendering); callers that render
 * into a live DOM always have one.
 */
export function sanitizeHtmlForDisplay(html: string, options: SanitizeForDisplayOptions = {}): string {
  if (!html || !canSanitizeForDisplay()) return html;
  const p = getPurifier();
  const body = p.sanitize(html) as string;
  if (options.styleBlocks !== 'scope') return body;

  const css = extractStyleBlocks(html);
  if (!css) return body;
  scopeCounter += 1;
  const scopeId = `s${scopeCounter}`;
  const scoped = scopeCss(css, `[${SCOPE_ATTR}="${scopeId}"]`);
  if (!scoped) return body;
  return `<div ${SCOPE_ATTR}="${scopeId}"><style>${scoped}</style>${body}</div>`;
}

/** Returns the URL when it is safe as a link target in the host page (no javascript:, data:, etc.), else undefined. */
export function sanitizeUrlForDisplay(url: string | null | undefined): string | undefined {
  if (!url) return undefined;
  if (!canSanitizeForDisplay()) return url;
  return getPurifier().isValidAttribute('a', 'href', url) ? url : undefined;
}

function extractStyleBlocks(html: string): string {
  if (!/<style/i.test(html)) return '';
  // DOMParser documents are inert: no script runs and nothing is fetched.
  const doc = new DOMParser().parseFromString(html, 'text/html');
  return Array.from(doc.querySelectorAll('style'))
    .map((s) => s.textContent ?? '')
    .join('\n');
}

function scopeCss(css: string, scope: string): string {
  if (typeof CSSStyleSheet === 'undefined') return '';
  let sheet: CSSStyleSheet;
  try {
    sheet = new CSSStyleSheet();
    // replaceSync ignores @import rules.
    sheet.replaceSync(css);
  } catch {
    return '';
  }
  const out = serializeRules(sheet.cssRules, scope);
  // Text inside <style> ends at the first "</style"; CSS strings may contain
  // "<", so escape it (a valid CSS escape in strings and identifiers).
  return out.replace(/</g, '\\3c ');
}

function serializeRules(rules: CSSRuleList, scope: string): string {
  const parts: string[] = [];
  for (const rule of Array.from(rules)) {
    if (rule instanceof CSSStyleRule) {
      const selector = scopeSelectorList(rule.selectorText, scope);
      const style = rule.style;
      if (/^(fixed|sticky)$/i.test(style.getPropertyValue('position').trim())) {
        style.removeProperty('position');
      }
      if (selector && style.cssText) parts.push(`${selector} { ${style.cssText} }`);
    } else if (rule instanceof CSSMediaRule) {
      const inner = serializeRules(rule.cssRules, scope);
      if (inner) parts.push(`@media ${rule.conditionText} { ${inner} }`);
    } else if (typeof CSSSupportsRule !== 'undefined' && rule instanceof CSSSupportsRule) {
      const inner = serializeRules(rule.cssRules, scope);
      if (inner) parts.push(`@supports ${rule.conditionText} { ${inner} }`);
    }
    // Everything else (@import, @font-face, @keyframes, @page, @layer,
    // @property, @namespace, @container, ...) is global or unneeded: dropped.
  }
  return parts.join('\n');
}

function splitTopLevel(selectorText: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let quote: string | null = null;
  let start = 0;
  for (let i = 0; i < selectorText.length; i++) {
    const c = selectorText[i];
    if (quote) {
      if (c === '\\') i++;
      else if (c === quote) quote = null;
    } else if (c === '"' || c === '\'') quote = c;
    else if (c === '(' || c === '[') depth++;
    else if (c === ')' || c === ']') depth--;
    else if (c === ',' && depth === 0) {
      out.push(selectorText.slice(start, i));
      start = i + 1;
    }
  }
  out.push(selectorText.slice(start));
  return out.map((s) => s.trim()).filter(Boolean);
}

// Removes a leading document-root compound (html, :root, body) from a
// selector. `attached` is true when it was followed directly by more of the
// same compound ("body.dark"), which then has to apply to the scope element.
function stripRoot(sel: string, root: RegExp): { rest: string; attached: boolean } | null {
  const m = sel.match(root);
  if (!m) return null;
  const rest = sel.slice(m[0].length);
  return { rest, attached: rest.length > 0 && !/^[\s>+~]/.test(rest) };
}

function scopeSelectorList(selectorText: string, scope: string): string {
  return splitTopLevel(selectorText)
    .map((sel) => {
      // Map the document roots an email stylesheet targets onto the block:
      // "body" -> scope, "html body .x" -> scope .x, "body.dark .x" -> scope.dark .x
      let rest = sel;
      let attached = false;
      for (const root of [/^(?::root|html)(?![\w-])/i, /^body(?![\w-])/i]) {
        const r = stripRoot(rest, root);
        if (!r) continue;
        if (r.attached) {
          rest = r.rest;
          attached = true;
          break;
        }
        rest = r.rest.replace(/^\s*>?\s*/, '');
      }
      rest = attached ? rest : rest.trim();
      if (!rest) return scope;
      return attached ? `${scope}${rest}` : `${scope} ${rest}`;
    })
    .join(', ');
}
