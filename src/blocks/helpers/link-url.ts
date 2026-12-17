// A link typed without a scheme ("www.example.com", "example.com/page") is
// resolved by browsers and mail clients against whatever page shows the email,
// so it leads somewhere else entirely. Treat such a value as a web address.

const SCHEME = /^[a-z][a-z0-9+.-]*:/i;
// "example.com:8080/path" and "localhost:3000" look like "scheme:" but are host:port.
const HOST_AND_PORT = /^(?:localhost|[^\s/?#@:]+\.[^\s/?#@:]+):\d{1,5}(?:[/?#]|$)/i;
// Deliberately relative or in-page targets, and template expressions whose
// value is only known when the email is sent.
const LEAVE_AS_IS = /^(?:[#/?]|\.\.?\/|\{\{)/;
const EMAIL_ADDRESS = /^[^\s/?#@:]+@[^\s/?#@:]+\.[^\s/?#@:]+$/;

/**
 * Adds the missing scheme to a link target: `www.example.com` becomes
 * `https://www.example.com` and `jane@example.com` becomes
 * `mailto:jane@example.com`. URLs that already have a scheme (`https:`,
 * `mailto:`, `tel:`, ...), anchors, relative paths and values starting with a
 * `{{variable}}` are returned unchanged.
 */
export function normalizeLinkUrl<T extends string | null | undefined>(url: T): T | string {
  if (typeof url !== 'string') return url;
  const trimmed = url.trim();
  if (!trimmed || LEAVE_AS_IS.test(trimmed)) return url;
  if (SCHEME.test(trimmed) && !HOST_AND_PORT.test(trimmed)) return url;
  if (EMAIL_ADDRESS.test(trimmed)) return `mailto:${trimmed}`;
  return `https://${trimmed}`;
}
