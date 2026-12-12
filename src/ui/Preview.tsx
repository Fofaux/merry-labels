import { useEffect, useRef, useState } from 'react';
import type { FittedLabel } from '../fit';
import { getFontMeta } from '../fonts';
import { MARK_HEX, markShapes } from '../marks';
import type { Template } from '../templates';
import type { Layout } from '../types';

export function LabelPreview({
  template,
  layout,
  fitted,
  fallback,
}: {
  template: Template;
  layout: Layout;
  fitted: FittedLabel | null;
  fallback?: Array<{ text: string; bold: boolean; italic: boolean; color: string; fontId: string }>;
}) {
  const frameRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(280);

  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const measure = () => {
      const max = el.clientWidth;
      const ratio = template.heightIn / template.widthIn;
      const flexing = Number.parseFloat(getComputedStyle(el).flexGrow) > 0 && el.clientHeight > 90;
      const maxH = flexing ? Math.max(72, el.clientHeight - 36) : Math.min(window.innerHeight * 0.34, 300);
      const fromHeight = maxH / ratio;
      setWidth(Math.max(120, Math.min(max, fromHeight)));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [template.heightIn, template.widthIn]);

  const pxPerIn = width / template.widthIn;
  const height = template.heightIn * pxPerIn;
  const pad = layout.paddingIn * pxPerIn;
  const justify = layout.valign === 'top' ? 'flex-start' : layout.valign === 'bottom' ? 'flex-end' : 'center';
  const spoken = fitted?.lines.map((line) => line.text).join(', ') || 'Empty label';

  return (
    <div className="preview-frame" ref={frameRef}>
      <div
        className="label-sheet"
        data-preview
        data-font={layout.fontId}
        aria-label={spoken}
        style={{ width, height, fontFamily: getFontMeta(layout.fontId).cssFamily }}
      >
        <div className="label-inner" style={{ padding: pad, textAlign: layout.align, justifyContent: justify }}>
          {fitted?.icon && fitted.icon !== 'none' && fitted.iconPt > 0 && (
            <svg
              className="mark"
              viewBox="0 0 100 100"
              width={(fitted.iconPt / 72) * pxPerIn}
              height={(fitted.iconPt / 72) * pxPerIn}
              aria-hidden="true"
              style={{ alignSelf: 'center' }}
            >
              {markShapes(fitted.icon).map((shape) => (
                <path key={shape.d.slice(0, 24)} d={shape.d} fill={MARK_HEX[shape.fill]} />
              ))}
            </svg>
          )}
          {(fitted?.lines ?? fallback ?? []).map((line, index) => {
            const live = fallback?.[index];
            const fontId = live?.fontId || line.fontId || layout.fontId;
            const color = live?.color || line.color;
            const sizePt = 'fontSize' in line && typeof line.fontSize === 'number' ? line.fontSize : layout.fontSize;
            return (
            <div
              key={`${index}-${line.text}`}
              className="label-line"
              style={{
                fontFamily: getFontMeta(fontId).cssFamily,
                fontSize: `${(sizePt / 72) * pxPerIn}px`,
                fontWeight: (live?.bold ?? line.bold) ? 700 : 400,
                fontStyle: (live?.italic ?? line.italic) ? 'italic' : 'normal',
                lineHeight: layout.lineSpacing,
                color,
              }}
            >
              {line.text}
            </div>
            );
          })}
          {fitted == null && !fallback?.length && <div className="label-line">Getting type ready…</div>}
          {fitted && fitted.lines.length === 0 && <div className="label-line muted">Nothing on this label</div>}
        </div>
      </div>
      <p className="caption">Preview only. The outline does not print.</p>
      {fitted?.tight && <p className="warn" role="status">Type is very small on this label. A larger label will be easier to read.</p>}
      {fitted?.shrunk && !fitted.tight && <p className="warn" role="status">Type is a little smaller here so the line fits.</p>}
    </div>
  );
}
