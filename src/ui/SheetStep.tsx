import { useState } from 'react';
import { CATEGORIES, perSheet, productNumbers, searchTemplates, sizeLine, type Category, type Template } from '../templates';

export function SheetStep({
  template,
  onSelect,
  onTestPage,
  testBusy,
}: {
  template: Template;
  onSelect: (id: string) => void;
  onTestPage: () => void;
  testBusy: boolean;
}) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<Category | 'All'>('All');
  const results = searchTemplates(query, category);

  return (
    <section>
      <h2>Which labels do you have?</h2>
      <p className="intro">Match the number on the box. Every sheet here is US Letter.</p>
      <div className="search">
        <input
          type="text"
          inputMode="search"
          role="searchbox"
          enterKeyHint="search"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          placeholder="Search 8160, shipping, return…"
          aria-label="Search label types"
          value={query}
          onInput={(event) => {
            const next = event.currentTarget.value;
            setQuery(next);
            if (next.trim()) setCategory('All');
          }}
        />
        {query && (
          <button type="button" aria-label="Clear search" onClick={() => setQuery('')}>
            ×
          </button>
        )}
      </div>
      <div className="chips" role="group" aria-label="Label kinds">
        {CATEGORIES.map((item) => (
          <button key={item} type="button" aria-pressed={item === category} onClick={() => setCategory(item)}>
            {item}
          </button>
        ))}
      </div>
      <div className="stack">
        <p className="meta" role="status">{results.length} {results.length === 1 ? 'sheet' : 'sheets'}</p>
        {results.length === 0 && <p>No label matches that. Try 8160, shipping, or return.</p>}
        {results.map((item) => {
          const selected = item.id === template.id;
          const numbers = productNumbers(item);
          return (
            <button key={item.id} type="button" className="template" aria-pressed={selected} onClick={() => onSelect(item.id)}>
              <div className="sku">
                <strong>{numbers.join(' · ')}</strong>
              </div>
              <div>{item.blurb}</div>
              <div className="size">{sizeLine(item)}</div>
              <div className="meta">{item.category} · {perSheet(item)} on a sheet · {item.columns} across · {item.rows} down</div>
              {selected && <p className="layout-plain">{item.layoutPlain}</p>}
            </button>
          );
        })}
      </div>
      <div className="actions">
        <button type="button" className="btn full" onClick={onTestPage} disabled={testBusy}>
          {testBusy ? 'Making the test page…' : 'Print a test page'}
        </button>
      </div>
      <details className="install">
        <summary>Add to your Home Screen</summary>
        <p>On iPhone or iPad, tap Share, then Add to Home Screen. It opens like an app, and your addresses still stay on the device.</p>
      </details>
    </section>
  );
}
