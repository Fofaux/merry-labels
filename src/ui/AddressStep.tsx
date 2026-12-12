import { useState } from 'react';
import { isBlankRecord, recordSummary } from '../lines';
import type { ParsedBook } from '../parseSheet';
import type { Layout } from '../types';

const ACCEPT = '.csv,.xlsx,.xls,text/csv,text/comma-separated-values,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export function AddressStep({
  book,
  sheetIndex,
  fileLabel,
  layout,
  error,
  loading,
  onFile,
  onSample,
  onSheet,
}: {
  book: ParsedBook | null;
  sheetIndex: number;
  fileLabel: string;
  layout: Layout;
  error: string;
  loading: boolean;
  onFile: (file: File) => void;
  onSample: () => void;
  onSheet: (index: number) => void;
}) {
  const [ask, setAsk] = useState(false);
  const sheet = book?.sheets[sheetIndex] ?? null;
  const filled = sheet ? sheet.records.filter((record) => !isBlankRecord(record)).length : 0;
  const previews = sheet
    ? sheet.records.filter((record) => !isBlankRecord(record)).slice(0, 3)
    : [];

  return (
    <section>
      <h2>Add your addresses</h2>
      <p className="intro">Pick a spreadsheet from Files. Nothing is uploaded.</p>
      {error && <p className="alert" role="alert">{error}</p>}
      <div className="actions">
        <label className="btn primary full file-btn">
          Choose spreadsheet
          <input
            type="file"
            accept={ACCEPT}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (file) onFile(file);
            }}
          />
        </label>
        <button
          type="button"
          className="btn full"
          disabled={loading}
          onClick={() => {
            if (book) setAsk(true);
            else onSample();
          }}
        >
          {loading ? 'Opening sample…' : 'Try with sample data'}
        </button>
      </div>
      {ask && (
        <div className="callout">
          <strong>Replace the spreadsheet you already opened?</strong>
          <div className="row-tools">
            <button type="button" className="btn" onClick={() => { setAsk(false); onSample(); }}>
              Use the sample
            </button>
            <button type="button" className="btn" onClick={() => setAsk(false)}>
              Keep mine
            </button>
          </div>
        </div>
      )}
      {sheet && (
        <div className="panel">
          <p className="count">{fileLabel}</p>
          <p>{sheet.records.length} rows in {sheet.name}. {filled} look like addresses.</p>
          {book && book.sheets.length > 1 && (
            <div className="sheet-picks" role="group" aria-label="Worksheets">
              {book.sheets.map((item, index) => (
                <button key={item.name} type="button" aria-pressed={index === sheetIndex} onClick={() => onSheet(index)}>
                  {item.name}
                </button>
              ))}
            </div>
          )}
          <div className="columns" aria-label="Columns">
            {sheet.headers.map((header) => (
              <span key={header} className="pill">{header}</span>
            ))}
          </div>
          <div className="sample-card">
            {previews.map((record, index) => (
              <p key={index}>{recordSummary(layout.lines, record)}</p>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
