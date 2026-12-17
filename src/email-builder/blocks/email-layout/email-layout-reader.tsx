import React from 'react';

import { getLinkColors, getVisitedLinkCss, LinkColorsProvider } from '@blocks/helpers/link-colors';
import { ReaderBlock } from '@email-builder/reader/core';

import { EmailLayoutProps } from './email-layout-props-schema';

/**
 * EmailLayout Reader component
 *
 * This is the top-level component for email templates.
 * It provides the overall structure and styling for emails,
 * including responsiveness and proper email client support.
 */

function getFontFamily(fontFamily: EmailLayoutProps['fontFamily']) {
  const f = fontFamily ?? 'MODERN_SANS';
  switch (f) {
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
}

function getBorder({ borderColor }: EmailLayoutProps) {
  if (!borderColor) {
    return undefined;
  }
  return `1px solid ${borderColor}`;
}

export default function EmailLayoutReader(props: EmailLayoutProps) {
  const childrenIds = props.childrenIds ?? [];
  const baseStyle = {
    color: props.textColor ?? '#262626',
    fontFamily: getFontFamily(props.fontFamily),
    fontSize: '16px',
    fontWeight: '400',
    letterSpacing: '0.15008px',
    lineHeight: '1.5',
    margin: '0',
  };

  const linkColors = getLinkColors(props);
  const visitedLinkCss = getVisitedLinkCss(linkColors);
  const visitedLinkStyle = visitedLinkCss ? <style>{visitedLinkCss}</style> : null;

  if (props.backdropDisabled) {
    return (
      <LinkColorsProvider value={linkColors}>
        <div style={baseStyle}>
          {visitedLinkStyle}
          {childrenIds.map((childId) => (
            <ReaderBlock key={childId} id={childId} />
          ))}
        </div>
      </LinkColorsProvider>
    );
  }

  return (
    <LinkColorsProvider value={linkColors}>
      <div
        style={{
          ...baseStyle,
          backgroundColor: props.backdropColor ?? '#F5F5F5',
          padding: '32px 0',
          minHeight: '100%',
          width: '100%',
        }}
      >
        {visitedLinkStyle}
        <table
          align="center"
          width="100%"
          style={{
            margin: '0 auto',
            maxWidth: '600px',
            backgroundColor: props.canvasColor ?? '#FFFFFF',
            borderRadius: props.borderRadius ?? undefined,
            overflow: props.borderRadius ? 'hidden' : undefined,
            border: getBorder(props),
          }}
          role="presentation"
          cellSpacing="0"
          cellPadding="0"
          border={0}
        >
          <tbody>
            <tr style={{ width: '100%' }}>
              <td>
                {childrenIds.map((childId) => (
                  <ReaderBlock key={childId} id={childId} />
                ))}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </LinkColorsProvider>
  );
}
