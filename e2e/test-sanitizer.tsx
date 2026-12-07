// Exposes the display sanitiser and the code highlighter to the spec, which
// runs them in a real browser DOM (DOMPurify needs one).
import { html as highlightHtml } from '../src/app/email-canvas/helper/highlighters';
import { sanitizeHtmlForDisplay, sanitizeUrlForDisplay } from '../src/blocks/helpers/sanitize-for-display';
import { renderMarkdownString } from '../src/blocks/text';

import { installHostBar } from './test-host-bar';

installHostBar();

Object.assign(window, {
  __ee: { sanitizeHtmlForDisplay, sanitizeUrlForDisplay, renderMarkdownString, highlightHtml },
});
