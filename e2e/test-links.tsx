// Exposes the link URL normaliser and the export renderers so the spec can
// check button URLs and the template-wide link colours.
import { normalizeLinkUrl } from '../src/blocks/helpers/link-url';
import { renderToStaticMarkup, renderToText } from '../src/email-builder';

(window as unknown as { __links: unknown }).__links = {
  normalizeLinkUrl,
  renderHtml: (doc: Record<string, never>) => renderToStaticMarkup(doc, { rootBlockId: 'root' }),
  renderText: (doc: Record<string, never>) => renderToText(doc, { rootBlockId: 'root' }),
};
