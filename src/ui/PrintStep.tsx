import { useEffect, useMemo, useRef, useState } from 'react';
import { fitLabel } from '../fit';
import { getFaces } from '../fonts';
import { isBlankRecord, recordSummary } from '../lines';
import { buildAlignmentPdf, buildLabelsPdf } from '../pdf';
import { sheetCount } from '../place';
import { perSheet, type Template } from '../templates';
import type { Layout } from '../types';
import { Callout } from './chrome';

export function PrintStep({
  template,
  layout,
  records,
  included,
  setIncluded,
  startAt,
  setStartAt,
  fontsReady,
}: {
  template: Template;
  layout: Layout;
  records: Record<string, string>[];
  included: boolean[];
  setIncluded: (update: (current: boolean[]) => boolean[]) => void;
  startAt: number;
  setStartAt: (value: number) => void;
  fontsReady: number;
}) {
  const [query, setQuery] = useState('');
  const [showGrid, setShowGrid] = useState(false);
  const [busy, setBusy] = useState<'labels' | 'test' | null>(null);
  const [error, setError] = useState('');
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [pdfName, setPdfName] = useState('');
  const [kind, setKind] = useState<'labels' | 'test'>('labels');
  const [shareNote, setShareNote] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const urlRef = useRef<string | null>(null);
  const readyRef = useRef<HTMLHeadingElement>(null);
  const capacity = perSheet(template);
  const count = included.filter(Boolean).length;
  const sheets = sheetCount(count, capacity, startAt);
  const stamp = JSON.stringify({ id: template.id, startAt, included, layout, n: records.length });

  useEffect(() => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = null;
    setPdfUrl(null);
    setFile(null);
    setShareNote('');
  }, [stamp]);

  useEffect(() => () => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
  }, []);

  const warning = useMemo(() => {
    if (!fontsReady) return { shrunk: 0, tight: 0 };
    try {
      const ids = new Set<string>([layout.fontId]);
      for (const line of layout.lines) if (line.fontId) ids.add(line.fontId);
      const facesById = Object.fromEntries([...ids].map((id) => [id, getFaces(id)]));
      let shrunk = 0;
      let tight = 0;
      records.forEach((record, index) => {
        if (!included[index]) return;
        const fit = fitLabel({ template, layout, record, facesById });
        if (fit.tight) tight += 1;
        else if (fit.shrunk) shrunk += 1;
      });
      return { shrunk, tight };
    } catch {
      return { shrunk: 0, tight: 0 };
    }
  }, [fontsReady, records, included, layout, template]);

  const filtered = records
    .map((record, index) => ({ record, index, summary: recordSummary(layout.lines, record) }))
    .filter((item) => item.summary.toLowerCase().includes(query.trim().toLowerCase()));
  const shown = filtered.slice(0, 400);

  async function make(nextKind: 'labels' | 'test') {
    setBusy(nextKind);
    setError('');
    setShareNote('');
    await new Promise((resolve) => setTimeout(resolve, 30));
    try {
      const bytes = nextKind === 'test'
        ? await buildAlignmentPdf(template)
        : await buildLabelsPdf({ template, records, included, layout, startAt });
      const filename = nextKind === 'test' ? `merry-labels-${template.id}-test.pdf` : `merry-labels-${template.id}.pdf`;
      const copy = bytes.slice();
      const blob = new Blob([copy.buffer as ArrayBuffer], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      urlRef.current = url;
      setPdfUrl(url);
      setPdfName(filename);
      setKind(nextKind);
      setFile(new File([blob], filename, { type: 'application/pdf' }));
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      requestAnimationFrame(() => {
        readyRef.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
        readyRef.current?.focus();
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The PDF didn’t build.');
    } finally {
      setBusy(null);
    }
  }

  async function share() {
    if (!file) return;
    try {
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: file.name });
        return;
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
    }
    setShareNote('Sharing isn’t available from this browser. Use Open PDF, then the share or print button.');
  }

  return (
    <section>
      <h2>Print</h2>
      <p className="intro">Make a PDF, then print it at Actual size. {template.id}, {capacity} per sheet.</p>
      <Callout title="Print at Actual size.">
        In the print options, choose 100% or Actual size. Turn off Fit to Page, or the addresses drift off the labels.
      </Callout>
      <p className="count" data-print-summary>
        {count === 0
          ? 'No addresses selected.'
          : `${count} ${count === 1 ? 'address' : 'addresses'} on ${sheets} ${sheets === 1 ? 'sheet' : 'sheets'}.`}
      </p>
      <p>{startAt === 1 ? 'Starts at the top-left label.' : `Starts at label ${startAt}. The first ${startAt - 1} ${startAt - 1 === 1 ? 'label stays' : 'labels stay'} blank.`}</p>
      {warning.tight > 0 && <p className="warn">{warning.tight} {warning.tight === 1 ? 'address uses' : 'addresses use'} very small type. A larger label will read more easily.</p>}
      {warning.shrunk > 0 && <p className="warn">{warning.shrunk} {warning.shrunk === 1 ? 'address is' : 'addresses are'} set a little smaller so the lines fit.</p>}

      {pdfUrl && (
        <div className="ready">
          <h3 ref={readyRef} tabIndex={-1}>{kind === 'test' ? 'Test page ready' : 'Labels ready'}</h3>
          <p>Remember: Actual size, not Fit to Page. On iPhone, Share includes Print.</p>
          {shareNote && <p className="warn">{shareNote}</p>}
          <button type="button" className="btn primary full" onClick={() => void share()}>Share</button>
          <a className="btn full" href={pdfUrl} target="_blank" rel="noopener" download={pdfName}>Open PDF</a>
        </div>
      )}
      {error && <p className="alert" role="alert">{error}</p>}

      <div className="actions">
        <button type="button" className="btn primary full" disabled={busy !== null || count === 0 || !fontsReady} onClick={() => void make('labels')}>
          {busy === 'labels' ? 'Making the labels…' : 'Make the labels'}
        </button>
        <button type="button" className="btn full" disabled={busy !== null} onClick={() => void make('test')}>
          {busy === 'test' ? 'Making the test page…' : 'Print a test page'}
        </button>
      </div>

      <fieldset>
        <legend>Start on a partly used sheet</legend>
        <div className="stepper">
          <button type="button" aria-label="Earlier starting label" onClick={() => setStartAt(Math.max(1, startAt - 1))}>−</button>
          <span>Label {startAt}</span>
          <button type="button" aria-label="Later starting label" onClick={() => setStartAt(Math.min(capacity, startAt + 1))}>+</button>
        </div>
        <button type="button" className="btn show-grid" aria-expanded={showGrid} onClick={() => setShowGrid((value) => !value)}>
          {showGrid ? 'Hide the sheet' : 'Show the sheet'}
        </button>
        {showGrid && (
          <div className="pos-grid" style={{ gridTemplateColumns: `repeat(${template.columns}, minmax(0, 1fr))` }}>
            {Array.from({ length: capacity }, (_, index) => {
              const n = index + 1;
              return (
                <button
                  key={n}
                  type="button"
                  aria-label={`Start at label ${n}`}
                  aria-pressed={n === startAt}
                  className={n < startAt ? 'skip' : undefined}
                  onClick={() => setStartAt(n)}
                >
                  {n}
                </button>
              );
            })}
          </div>
        )}
      </fieldset>

      <fieldset>
        <legend>Which addresses to include</legend>
        <div className="filter">
          <input
            type="search"
            aria-label="Find an address"
            placeholder="Find a name or city"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        <div className="row-tools">
          <button type="button" className="btn" onClick={() => setIncluded(() => records.map((record) => !isBlankRecord(record)))}>Select addresses</button>
          <button type="button" className="btn" onClick={() => setIncluded(() => records.map(() => false))}>Select none</button>
        </div>
        <div className="check-list">
          {shown.map((item) => (
            <label key={item.index} className="check-row">
              <input
                type="checkbox"
                checked={Boolean(included[item.index])}
                onChange={() => setIncluded((current) => current.map((on, index) => (index === item.index ? !on : on)))}
              />
              <span>{item.summary}</span>
            </label>
          ))}
        </div>
        {filtered.length > shown.length && <p className="muted">Showing the first {shown.length}. Search to find the others. Select addresses still applies to the whole list.</p>}
      </fieldset>
    </section>
  );
}
