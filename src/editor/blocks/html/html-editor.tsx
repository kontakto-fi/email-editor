import React, { useState, useEffect, CSSProperties, useMemo } from 'react';
import { HtmlProps } from '@blocks';
import { DISPLAY_CONTAINMENT_STYLE, sanitizeHtmlForDisplay } from '@blocks/helpers/sanitize-for-display';
import { useCurrentBlockId } from '@editor/editor-block';
import { setDocument, setLastFocusedEditable, useSelectedBlockId } from '@editor/editor-context';

export default function HtmlEditor({ style, props }: HtmlProps) {
  const blockId = useCurrentBlockId();
  const selectedBlockId = useSelectedBlockId();
  const isSelected = selectedBlockId === blockId;

  const contents = props?.contents ?? '';
  const [localContents, setLocalContents] = useState(contents);
  const displayHtml = useMemo(() => sanitizeHtmlForDisplay(contents, { styleBlocks: 'scope' }), [contents]);

  useEffect(() => {
    setLocalContents(contents);
  }, [contents]);

  const cssStyle: CSSProperties = {
    color: style?.color ?? undefined,
    backgroundColor: style?.backgroundColor ?? undefined,
    fontSize: style?.fontSize ?? undefined,
    textAlign: style?.textAlign ?? undefined,
    padding: style?.padding
      ? `${style.padding.top}px ${style.padding.right}px ${style.padding.bottom}px ${style.padding.left}px`
      : undefined,
  };

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const newContents = e.target.value;
    setLocalContents(newContents);
    setDocument({
      [blockId]: {
        type: 'Html',
        data: {
          style,
          props: {
            ...props,
            contents: newContents,
          },
        },
      },
    });
  };

  const adjustTextareaHeight = (element: HTMLTextAreaElement) => {
    if (element) {
      element.style.height = 'auto';
      element.style.height = `${element.scrollHeight}px`;
    }
  };

  if (isSelected) {
    const textareaStyle: CSSProperties = {
      ...cssStyle,
      fontFamily: '"Nimbus Mono PS", "Courier New", monospace',
      fontSize: 13,
      color: cssStyle.color ?? '#333',
      border: 'none',
      outline: 'none',
      resize: 'none',
      overflow: 'hidden',
      width: '100%',
      display: 'block',
      margin: 0,
      backgroundColor: 'transparent',
    };

    const trackFocus = (e: React.SyntheticEvent<HTMLTextAreaElement>) => {
      const el = e.currentTarget;
      setLastFocusedEditable({
        blockId,
        field: 'contents',
        selectionStart: el.selectionStart ?? el.value.length,
        selectionEnd: el.selectionEnd ?? el.value.length,
      });
    };

    return (
      <div style={cssStyle}>
        <textarea
          value={localContents}
          onChange={handleChange}
          onFocus={trackFocus}
          onSelect={trackFocus}
          onKeyUp={trackFocus}
          onClick={(e) => {
            e.stopPropagation();
            trackFocus(e);
          }}
          style={textareaStyle}
          rows={3}
          onInput={(e) => adjustTextareaHeight(e.target as HTMLTextAreaElement)}
          ref={(el) => el && adjustTextareaHeight(el)}
        />
      </div>
    );
  }

  if (!displayHtml) {
    return <div style={cssStyle} />;
  }
  // The canvas lives in the host page: show the author's HTML sanitised and
  // contained. The stored contents (and the exported email) stay as written.
  return <div style={{ ...cssStyle, ...DISPLAY_CONTAINMENT_STYLE }} dangerouslySetInnerHTML={{ __html: displayHtml }} />;
}
