import { useEffect, useMemo, useState } from 'react';
import { fitLabel } from '../fit';
import { FONT_CATALOG, type FontGroup } from '../fontCatalog';
import { getFaces } from '../fonts';
import { INK_SWATCHES, addComma, addField, addWords, guessLines, newLine, removeToken, renderLine } from '../lines';
import type { Template } from '../templates';
import type { LabelLine, Layout } from '../types';
import { FontWheel } from './FontWheel';
import { LabelPreview } from './Preview';

const FONT_FILTERS: Array<'All' | FontGroup> = ['All', 'Serif', 'Sans', 'Script', 'Display', 'Mono'];

function near(a: number, b: number): boolean {
  return Math.abs(a - b) < 0.03;
}

function formatPt(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

export function DesignStep({
  template,
  layout,
  setLayout,
  headers,
  records,
  recordIndex,
  setRecordIndex,
  fontsReady,
}: {
  template: Template;
  layout: Layout;
  setLayout: (update: (current: Layout) => Layout) => void;
  headers: string[];
  records: Record<string, string>[];
  recordIndex: number;
  setRecordIndex: (index: number) => void;
  fontsReady: number;
}) {
  const [activeId, setActiveId] = useState(layout.lines[0]?.id ?? '');
  const [words, setWords] = useState('');
  const [fontGroup, setFontGroup] = useState<'All' | FontGroup>('All');
  const [fontScope, setFontScope] = useState<'all' | 'line'>('all');
  const record = records[recordIndex];

  useEffect(() => {
    if (!layout.lines.some((line) => line.id === activeId)) {
      setActiveId(layout.lines[0]?.id ?? '');
    }
  }, [layout.lines, activeId]);

  const fitted = useMemo(() => {
    if (!fontsReady || !record) return null;
    try {
      const ids = new Set<string>([layout.fontId]);
      for (const line of layout.lines) if (line.fontId) ids.add(line.fontId);
      const facesById = Object.fromEntries([...ids].map((id) => [id, getFaces(id)]));
      return fitLabel({ template, layout, record, facesById });
    } catch {
      return null;
    }
  }, [fontsReady, record, template, layout]);

  const used = new Set(
    layout.lines.flatMap((line) => line.tokens.filter((token) => token.type === 'field').map((token) => token.header)),
  );
  const active = layout.lines.find((line) => line.id === activeId) ?? layout.lines[0];

  function updateLine(id: string, recipe: (line: LabelLine) => LabelLine) {
    setLayout((current) => ({
      ...current,
      lines: current.lines.map((line) => (line.id === id ? recipe(line) : line)),
    }));
  }

  function move(id: string, direction: -1 | 1) {
    setLayout((current) => {
      const index = current.lines.findIndex((line) => line.id === id);
      const next = index + direction;
      if (index < 0 || next < 0 || next >= current.lines.length) return current;
      const lines = current.lines.slice();
      const [item] = lines.splice(index, 1);
      lines.splice(next, 0, item);
      return { ...current, lines };
    });
  }

  const maxPad = Math.min(0.16, template.heightIn * 0.2);
  const wheelFonts = fontGroup === 'All' ? FONT_CATALOG : FONT_CATALOG.filter((font) => font.group === fontGroup);
  const wheelValue = fontScope === 'line' ? (active?.fontId || layout.fontId) : layout.fontId;
  const fallback = record
    ? layout.lines
      .map((line) => ({
        text: renderLine(line, record),
        bold: line.bold,
        italic: line.italic,
        color: line.color,
        fontId: line.fontId || layout.fontId,
      }))
      .filter((line) => line.text)
    : [];

  function chooseFont(id: string) {
    setLayout((current) => {
      if (fontScope === 'line' && active) {
        return {
          ...current,
          lines: current.lines.map((line) => (line.id === active.id ? { ...line, fontId: id } : line)),
        };
      }
      return {
        ...current,
        fontId: id,
        lines: current.lines.map((line) => ({ ...line, fontId: undefined })),
      };
    });
  }

  return (
    <section className="design">
      <div className="design-preview">
        <h2>How should a label look?</h2>
        <p className="intro">Spin the wheel, then tap a column to drop it on the selected line.</p>
        <div className="chips" role="group" aria-label="Font kinds">
          {FONT_FILTERS.map((group) => (
            <button key={group} type="button" aria-pressed={fontGroup === group} onClick={() => setFontGroup(group)}>
              {group === 'Display' ? 'Holiday' : group}
            </button>
          ))}
        </div>
        <FontWheel fonts={wheelFonts} value={wheelValue} onChange={chooseFont} />
        <div className="seg" role="group" aria-label="Where the font applies">
          <button type="button" aria-pressed={fontScope === 'all'} onClick={() => setFontScope('all')}>Every line</button>
          <button type="button" aria-pressed={fontScope === 'line'} onClick={() => setFontScope('line')}>This line</button>
        </div>
        <LabelPreview template={template} layout={layout} fitted={fitted} fallback={fallback} />
        <div className="nav">
          <button type="button" className="btn" aria-label="Previous address" disabled={recordIndex <= 0} onClick={() => setRecordIndex(recordIndex - 1)}>
            Prev
          </button>
          <p className="counter" aria-live="polite" aria-label={`Address ${records.length === 0 ? 0 : recordIndex + 1} of ${records.length}`}>
            {records.length === 0 ? '0 of 0' : `${recordIndex + 1} of ${records.length}`}
          </p>
          <button type="button" className="btn" aria-label="Next address" disabled={recordIndex >= records.length - 1} onClick={() => setRecordIndex(recordIndex + 1)}>
            Next
          </button>
        </div>
      </div>
      <div className="design-lines">
        <fieldset>
          <legend>Lines</legend>
          <div className="stack">
            {layout.lines.map((line, index) => {
              const text = record ? renderLine(line, record) : '';
              return (
                <div key={line.id} className={line.id === active?.id ? 'line on' : 'line'}>
                  <div className="line-head">
                    <button type="button" className="btn" aria-pressed={line.id === active?.id} onClick={() => setActiveId(line.id)}>
                      Line {index + 1}
                    </button>
                  </div>
                  <div className="tokens">
                    {line.tokens.map((token, tokenIndex) => {
                      if (token.type === 'text' && token.value.trim() === '') return null;
                      const label = token.type === 'field' ? token.header : token.value.trim();
                      return (
                        <span key={`${line.id}-${tokenIndex}`} className={token.type === 'text' ? 'token comma-token' : 'token'}>
                          {label}
                          <button type="button" aria-label={`Remove ${label}`} onClick={() => updateLine(line.id, (current) => removeToken(current, tokenIndex))}>
                            ×
                          </button>
                        </span>
                      );
                    })}
                    {line.tokens.length === 0 && <span className="muted">Tap a column below to fill this line.</span>}
                    {line.tokens.length > 0 && !text && <span className="muted">Blank for this address, so it’s skipped.</span>}
                  </div>
                  <div className="swatches" role="group" aria-label={`Color for line ${index + 1}`}>
                    {INK_SWATCHES.map((swatch) => (
                      <button
                        key={swatch.hex}
                        type="button"
                        className="swatch"
                        aria-label={swatch.name}
                        aria-pressed={line.color.toLowerCase() === swatch.hex}
                        style={{ background: swatch.hex }}
                        onClick={() => updateLine(line.id, (current) => ({ ...current, color: swatch.hex }))}
                      />
                    ))}
                    <input
                      type="color"
                      aria-label={`Custom color for line ${index + 1}`}
                      value={/^#[0-9a-fA-F]{6}$/.test(line.color) ? line.color : '#241c16'}
                      onInput={(event) => updateLine(line.id, (current) => ({ ...current, color: event.currentTarget.value }))}
                    />
                  </div>
                  <div className="line-tools">
                    <button type="button" aria-pressed={line.bold} onClick={() => updateLine(line.id, (current) => ({ ...current, bold: !current.bold }))}>Bold</button>
                    <button type="button" aria-pressed={line.italic} onClick={() => updateLine(line.id, (current) => ({ ...current, italic: !current.italic }))}>Italic</button>
                    <button type="button" onClick={() => move(line.id, -1)} disabled={index === 0}>Up</button>
                    <button type="button" onClick={() => move(line.id, 1)} disabled={index === layout.lines.length - 1}>Down</button>
                    <button type="button" onClick={() => setLayout((current) => ({ ...current, lines: current.lines.filter((item) => item.id !== line.id) }))}>
                      Remove line
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="actions">
            <button
              type="button"
              className="btn full"
              onClick={() => {
                const line = newLine();
                setLayout((current) => ({ ...current, lines: [...current.lines, line] }));
                setActiveId(line.id);
              }}
            >
              Add a line
            </button>
          </div>
        </fieldset>

        <fieldset>
          <legend>Add a column to {active ? 'the selected line' : 'a new line'}</legend>
          <div className="chips">
            {headers.map((header) => (
              <button
                key={header}
                type="button"
                className={used.has(header) ? 'chip used' : 'chip'}
                onClick={() => {
                  if (!active) {
                    const line = addField(newLine(), header);
                    setLayout((current) => ({ ...current, lines: [...current.lines, line] }));
                    setActiveId(line.id);
                    return;
                  }
                  updateLine(active.id, (current) => addField(current, header));
                }}
              >
                {header}
              </button>
            ))}
          </div>
          <button type="button" className="btn" onClick={() => active && updateLine(active.id, (current) => addComma(current))} disabled={!active}>
            Add a comma
          </button>
          <form
            className="words"
            onSubmit={(event) => {
              event.preventDefault();
              if (!active) return;
              updateLine(active.id, (current) => addWords(current, words));
              setWords('');
            }}
          >
            <input
              aria-label="Add words to this line"
              placeholder="Add words, like Happy Holidays"
              value={words}
              onChange={(event) => setWords(event.target.value)}
            />
            <button type="submit" className="btn" disabled={!active || words.trim() === ''}>Add</button>
          </form>
        </fieldset>

        <fieldset>
          <legend>Type size</legend>
          <div className="stepper">
            <button type="button" aria-label="Smaller type" onClick={() => setLayout((current) => ({ ...current, fontSize: Math.max(6, Math.round((current.fontSize - 0.5) * 2) / 2) }))}>−</button>
            <span>{formatPt(layout.fontSize)} pt</span>
            <button type="button" aria-label="Larger type" onClick={() => setLayout((current) => ({ ...current, fontSize: Math.min(28, Math.round((current.fontSize + 0.5) * 2) / 2) }))}>+</button>
          </div>
        </fieldset>

        <fieldset>
          <legend>Alignment</legend>
          <div className="seg" role="group" aria-label="Horizontal alignment">
            {(['left', 'center', 'right'] as const).map((align) => (
              <button key={align} type="button" aria-pressed={layout.align === align} onClick={() => setLayout((current) => ({ ...current, align }))}>
                {align[0].toUpperCase() + align.slice(1)}
              </button>
            ))}
          </div>
          <div className="seg" role="group" aria-label="Vertical alignment" style={{ marginTop: 8 }}>
            {(['top', 'middle', 'bottom'] as const).map((valign) => (
              <button key={valign} type="button" aria-pressed={layout.valign === valign} onClick={() => setLayout((current) => ({ ...current, valign }))}>
                {valign[0].toUpperCase() + valign.slice(1)}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend>Spacing</legend>
          <div className="seg" role="group" aria-label="Line spacing">
            {([['Tight', 1.02], ['Normal', 1.12], ['Roomier', 1.28]] as const).map(([label, value]) => (
              <button key={label} type="button" aria-pressed={near(layout.lineSpacing, value)} onClick={() => setLayout((current) => ({ ...current, lineSpacing: value }))}>
                {label}
              </button>
            ))}
          </div>
          <div className="stepper" style={{ marginTop: 10 }}>
            <button type="button" aria-label="Less padding" onClick={() => setLayout((current) => ({ ...current, paddingIn: Math.max(0.02, Math.round((current.paddingIn - 0.01) * 100) / 100) }))}>−</button>
            <span>{layout.paddingIn.toFixed(2)} in padding</span>
            <button type="button" aria-label="More padding" onClick={() => setLayout((current) => ({ ...current, paddingIn: Math.min(maxPad, Math.round((current.paddingIn + 0.01) * 100) / 100) }))}>+</button>
          </div>
        </fieldset>

        <fieldset>
          <legend>Holiday mark</legend>
          <div className="icon-grid">
            {([
              ['none', 'None'],
              ['tree', 'Tree'],
              ['star', 'Star'],
              ['snowflake', 'Snowflake'],
            ] as const).map(([id, label]) => (
              <button key={id} type="button" aria-pressed={layout.icon === id} onClick={() => setLayout((current) => ({ ...current, icon: id }))}>
                {label}
              </button>
            ))}
          </div>
        </fieldset>

        <button
          type="button"
          className="btn full"
          onClick={() => setLayout((current) => ({ ...current, lines: guessLines(headers) }))}
        >
          Use the suggested layout
        </button>
      </div>
    </section>
  );
}
