import { useEffect, useState } from 'react';
import { ensureFont } from './fonts';
import { defaultLayout, guessLines, isBlankRecord, linesCompatible } from './lines';
import { loadSampleWorkbook, parseSpreadsheet, type ParsedBook } from './parseSheet';
import { buildAlignmentPdf } from './pdf';
import { getTemplate } from './templates';
import type { Layout } from './types';
import { loadSaved, saveSaved } from './storage';
import { AddressStep } from './ui/AddressStep';
import { Dock, Holly, Stepper } from './ui/chrome';
import { DesignStep } from './ui/DesignStep';
import { PrintStep } from './ui/PrintStep';
import { SheetStep } from './ui/SheetStep';

type Step = 0 | 1 | 2 | 3;

function initialChoice(): { templateId: string; layout: Layout } {
  const saved = loadSaved();
  if (!saved) {
    const template = getTemplate('5160');
    return { templateId: template.id, layout: defaultLayout(template) };
  }
  return saved;
}

export function App() {
  const initial = initialChoice();
  const [step, setStep] = useState<Step>(0);
  const [templateId, setTemplateId] = useState(initial.templateId);
  const [layout, setLayoutState] = useState<Layout>(initial.layout);
  const [book, setBook] = useState<ParsedBook | null>(null);
  const [sheetIndex, setSheetIndex] = useState(0);
  const [fileLabel, setFileLabel] = useState('');
  const [included, setIncluded] = useState<boolean[]>([]);
  const [recordIndex, setRecordIndex] = useState(0);
  const [startAt, setStartAt] = useState(1);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [fontsReady, setFontsReady] = useState(0);
  const [fontError, setFontError] = useState('');
  const [testBusy, setTestBusy] = useState(false);
  const [testPdf, setTestPdf] = useState<{ url: string; name: string } | null>(null);

  const template = getTemplate(templateId);
  const sheet = book?.sheets[sheetIndex] ?? null;

  useEffect(() => {
    saveSaved(templateId, layout);
  }, [templateId, layout]);

  useEffect(() => {
    let cancel = false;
    const ids = new Set<string>([layout.fontId]);
    for (const line of layout.lines) {
      if (line.fontId) ids.add(line.fontId);
    }
    // Wait out a spin so measuring every face that passes the center does not hitch the drum.
    const timer = window.setTimeout(() => {
      Promise.all([...ids].map((id) => ensureFont(id)))
        .then(() => { if (!cancel) setFontsReady((ready) => ready + 1); })
        .catch((err: unknown) => {
          if (!cancel) setFontError(err instanceof Error ? err.message : 'The typefaces didn’t load.');
        });
    }, 160);
    return () => {
      cancel = true;
      window.clearTimeout(timer);
    };
  }, [layout.fontId, layout.lines]);

  useEffect(() => () => {
    if (testPdf) URL.revokeObjectURL(testPdf.url);
  }, [testPdf]);

  function setLayout(update: (current: Layout) => Layout) {
    setLayoutState((current) => update(current));
  }

  function chooseTemplate(id: string) {
    if (id === templateId) return;
    const next = getTemplate(id);
    setTemplateId(id);
    setLayoutState((current) => ({
      ...current,
      fontSize: defaultLayout(next).fontSize,
      paddingIn: defaultLayout(next).paddingIn,
      lineSpacing: defaultLayout(next).lineSpacing,
    }));
    setStartAt(1);
  }

  function applySheet(nextBook: ParsedBook, index: number, label: string, preferSaved: boolean) {
    const nextSheet = nextBook.sheets[index];
    setBook(nextBook);
    setSheetIndex(index);
    setFileLabel(label);
    setRecordIndex(0);
    setStartAt(1);
    setIncluded(nextSheet.records.map((record) => !isBlankRecord(record)));
    setLayoutState((current) => {
      if (preferSaved && linesCompatible(current.lines, nextSheet.headers)) return current;
      return { ...current, lines: guessLines(nextSheet.headers) };
    });
    setError('');
  }

  async function onFile(file: File) {
    setLoading(true);
    setError('');
    try {
      const next = await parseSpreadsheet(file);
      applySheet(next, 0, file.name, true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'That file didn’t open.');
    } finally {
      setLoading(false);
    }
  }

  async function onSample() {
    setLoading(true);
    setError('');
    try {
      const next = await loadSampleWorkbook();
      applySheet(next, 0, 'Sample addresses', true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The sample didn’t open.');
    } finally {
      setLoading(false);
    }
  }

  function onSheet(index: number) {
    if (!book) return;
    applySheet(book, index, fileLabel, false);
  }

  async function onTestPage() {
    setTestBusy(true);
    try {
      const bytes = await buildAlignmentPdf(template);
      const copy = bytes.slice();
      const blob = new Blob([copy.buffer as ArrayBuffer], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      setTestPdf((previous) => {
        if (previous) URL.revokeObjectURL(previous.url);
        return { url, name: `merry-labels-${template.id}-test.pdf` };
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The test page didn’t build.');
    } finally {
      setTestBusy(false);
    }
  }

  const hasAddresses = Boolean(sheet && sheet.records.some((record) => !isBlankRecord(record)));
  function canOpen(index: number): boolean {
    if (index <= 1) return true;
    return hasAddresses;
  }
  const canContinue = step === 0 || (step === 1 && hasAddresses) || (step === 2 && layout.lines.some((line) => line.tokens.some((token) => token.type === 'field' || (token.type === 'text' && token.value.trim() !== ''))));

  return (
    <>
      <a className="skip" href="#main">Skip to the steps</a>
      <div className="app">
        <header className="top">
          <div className="brand">
            <Holly />
            <div>
              <h1>Merry Labels</h1>
              <p>Christmas-card addresses. They stay on this phone.</p>
            </div>
          </div>
        </header>
        <Stepper step={step} canOpen={canOpen} onStep={(index) => { if (canOpen(index)) setStep(index as Step); }} />
        {fontError && <p className="alert" role="alert">{fontError}</p>}
        <main id="main">
          {step === 0 && (
            <SheetStep template={template} onSelect={chooseTemplate} onTestPage={() => void onTestPage()} testBusy={testBusy} />
          )}
          {step === 0 && testPdf && (
            <div className="ready">
              <h3>Test page ready</h3>
              <p>Print it at Actual size, then hold it up to a sheet of labels.</p>
              <a className="btn primary full" href={testPdf.url} target="_blank" rel="noopener" download={testPdf.name}>Open test PDF</a>
            </div>
          )}
          {step === 1 && (
            <AddressStep
              book={book}
              sheetIndex={sheetIndex}
              fileLabel={fileLabel}
              layout={layout}
              error={error}
              loading={loading}
              onFile={(file) => void onFile(file)}
              onSample={() => void onSample()}
              onSheet={onSheet}
            />
          )}
          {step === 2 && sheet && (
            <DesignStep
              template={template}
              layout={layout}
              setLayout={setLayout}
              headers={sheet.headers}
              records={sheet.records}
              recordIndex={Math.min(recordIndex, Math.max(0, sheet.records.length - 1))}
              setRecordIndex={setRecordIndex}
              fontsReady={fontsReady}
            />
          )}
          {step === 3 && sheet && (
            <PrintStep
              template={template}
              layout={layout}
              records={sheet.records}
              included={included}
              setIncluded={setIncluded}
              startAt={Math.min(startAt, perSheetSafe(template))}
              setStartAt={setStartAt}
              fontsReady={fontsReady}
            />
          )}
        </main>
      </div>
      <Dock>
        {step > 0 && (
          <button type="button" className="btn" onClick={() => setStep((step - 1) as Step)}>Back</button>
        )}
        {step < 3 && (
          <button type="button" className="btn primary" disabled={!canContinue} onClick={() => setStep((step + 1) as Step)}>
            Continue
          </button>
        )}
      </Dock>
    </>
  );
}

function perSheetSafe(template: ReturnType<typeof getTemplate>): number {
  return template.columns * template.rows;
}
