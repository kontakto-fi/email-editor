import { createContext, useContext } from 'react';

/**
 * Template-wide colours for links written in text and heading blocks. Set on
 * the EmailLayout block and read by the blocks that render markdown.
 */
export type LinkColors = {
  linkColor?: string;
  visitedLinkColor?: string;
};

const LinkColorsContext = createContext<LinkColors>({});

export const LinkColorsProvider = LinkColorsContext.Provider;

export function useLinkColors(): LinkColors {
  return useContext(LinkColorsContext);
}

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

/**
 * The colours end up in a style attribute and a <style> rule, and a document
 * handed to <Reader> is not necessarily schema-validated, so anything that is
 * not a plain hex colour is dropped.
 */
export function getLinkColors(props: { linkColor?: string | null; visitedLinkColor?: string | null }): LinkColors {
  const pick = (c: string | null | undefined) => (typeof c === 'string' && HEX_COLOR.test(c) ? c : undefined);
  return { linkColor: pick(props.linkColor), visitedLinkColor: pick(props.visitedLinkColor) };
}

/** Class on the element wrapping rendered markdown; the visited rule hangs off it. */
export const VISITED_LINKS_CLASS = 'ee-links';

/**
 * A visited colour cannot be set inline, so it needs a rule. `!important`
 * lets it win over the inline link colour, and the class keeps it away from
 * buttons, signatures and anything on a host page.
 */
export function getVisitedLinkCss({ visitedLinkColor }: LinkColors): string | null {
  if (!visitedLinkColor) return null;
  return `.${VISITED_LINKS_CLASS} a:visited{color:${visitedLinkColor} !important}`;
}
