import { useEffect, useRef, useState } from 'react';
import type { FittedLabel } from '../fit';
import { MARK_HEX, markShapes } from '../marks';
import type { Template } from '../templates';
import type { FontId, Layout } from '../types';

const FONT_CLASS: Record<FontId, string> = {
  nunito: 'font-nunito',
  franklin: 'font-franklin',
  baskerville: 'font-baskerville',
  caveat: 'font-caveat',
};

export function LabelPreview({
  template,
  layout,
  fitted,
}: {
  template: Template;
  layout: Layout;
  fitted: FittedLabel | null;
}) {
  const frameRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(280);

  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const measure = () => {
      const max = el.clientWidth;
      const ratio = template.heightIn / template.widthIn;
      const maxH = Math.min(window.innerHeight * 0.4, 460);
      const fromHeight = maxH / ratio;
      setWidth(Math.max(140, Math.min(max, fromHeight)));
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
        className={`label-sheet ${FONT_CLASS[layout.fontId]}`}
        data-preview
        aria-label={spoken}
        style={{ width, height }}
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
          {fitted == null && <div className="label-line">Getting type ready…</div>}
          {fitted?.lines.map((line) => (
            <div
              key={`${line.text}-${line.fontSize}`}
              className="label-line"
              style={{
                fontSize: `${(line.fontSize / 72) * pxPerIn}px`,
                fontWeight: line.bold ? 700 : 400,
                fontStyle: line.italic ? 'italic' : 'normal',
                lineHeight: layout.lineSpacing,
              }}
            >
              {line.text}
            </div>
          ))}
          {fitted && fitted.lines.length === 0 && <div className="label-line muted">Nothing on this label</div>}
        </div>
      </div>
      <p className="caption">Preview only. The outline does not print.</p>
      {fitted?.tight && <p className="warn" role="status">Type is very small on this label. A larger label will be easier to read.</p>}
      {fitted?.shrunk && !fitted.tight && <p className="warn" role="status">Type is a little smaller here so the line fits.</p>}
    </div>
  );
}
