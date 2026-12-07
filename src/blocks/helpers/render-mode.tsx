import { createContext, useContext } from 'react';

import { canSanitizeForDisplay } from './sanitize-for-display';

/**
 * How blocks render author-controlled markup and URLs.
 *
 * - 'display' (default): the output goes into a live browser DOM (editor
 *   canvas, editor preview, a host mounting <Reader>), on the host's origin.
 *   Html block contents and markdown are sanitised, link URLs are checked and
 *   the block box contains its contents.
 * - 'export': the output is a string that becomes the email
 *   (renderToStaticMarkup) or is shown in a sandboxed iframe. The author's
 *   HTML is emitted as is.
 *
 * What is displayed in a browser is sanitised; what is exported is the
 * author's HTML.
 */
export type BlockRenderMode = 'display' | 'export';

const BlockRenderModeContext = createContext<BlockRenderMode>('display');

export const BlockRenderModeProvider = BlockRenderModeContext.Provider;

/**
 * True when the current render should be sanitised for display: 'display'
 * mode and a DOM to sanitise with. Server rendering without a DOM (and any
 * 'export' render) emits the author's markup unchanged.
 */
export function useSanitizeForDisplay(): boolean {
  return useContext(BlockRenderModeContext) === 'display' && canSanitizeForDisplay();
}
