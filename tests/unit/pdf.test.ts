import { readFile } from 'node:fs/promises';
import { beforeAll, describe, expect, it } from 'vitest';
import { create } from '@pdf-lib/fontkit';
import {
  PDFArray,
  PDFDocument,
  PDFName,
  PDFRawStream,
  decodePDFRawStream,
  rgb,
} from 'pdf-lib';
import { fitLabel } from '../../src/fit';
import { FONT_CATALOG } from '../../src/fontCatalog';
import { getFaces, getFontBytes, loadFontsFromBytes } from '../../src/fonts';
import { guessLines } from '../../src/lines';
import { buildAlignmentPdf, buildLabelsPdf } from '../../src/pdf';
import { getTemplate } from '../../src/templates';
import type { Layout } from '../../src/types';

const SPECS = [
  { id: '5160', heightIn: 1, widthIn: 2.625, columns: 3, rows: 10, topIn: 0.5, sideIn: 0.1875, hPitchIn: 2.75, vPitchIn: 1 },
  { id: '5161', heightIn: 1, widthIn: 4, columns: 2, rows: 10, topIn: 0.5, sideIn: 0.15625, hPitchIn: 4.1875, vPitchIn: 1 },
  { id: '5162', heightIn: 4 / 3, widthIn: 4, columns: 2, rows: 7, topIn: 5 / 6, sideIn: 0.15625, hPitchIn: 4.1875, vPitchIn: 4 / 3 },
  { id: '5163', heightIn: 2, widthIn: 4, columns: 2, rows: 5, topIn: 0.5, sideIn: 0.15625, hPitchIn: 4.1875, vPitchIn: 2 },
  { id: '5164', heightIn: 10 / 3, widthIn: 4, columns: 2, rows: 3, topIn: 0.5, sideIn: 0.15625, hPitchIn: 4.1875, vPitchIn: 10 / 3 },
  { id: '5167', heightIn: 0.5, widthIn: 1.75, columns: 4, rows: 20, topIn: 0.5, sideIn: 0.3, hPitchIn: 2.05, vPitchIn: 0.5 },
  { id: '5195', heightIn: 2 / 3, widthIn: 1.75, columns: 4, rows: 15, topIn: 0.5, sideIn: 0.3, hPitchIn: 2.05, vPitchIn: 2 / 3 },
  { id: '22805', heightIn: 1.5, widthIn: 1.5, columns: 4, rows: 6, topIn: 0.5, sideIn: 0.78125, hPitchIn: 1.8125, vPitchIn: 1.7 },
  { id: '5395', heightIn: 7 / 3, widthIn: 3.375, columns: 2, rows: 4, topIn: 7 / 12, sideIn: 0.6875, hPitchIn: 3.75, vPitchIn: 2.5 },
] as const;

type Rect = { x: number; y: number; w: number; h: number };

function expectedRect(spec: (typeof SPECS)[number], index: number): Rect {
  const col = index % spec.columns;
  const row = Math.floor(index / spec.columns);
  const w = spec.widthIn * 72;
  const h = spec.heightIn * 72;
  const x = (spec.sideIn + col * spec.hPitchIn) * 72;
  const y = (11 - (spec.topIn + row * spec.vPitchIn) - spec.heightIn) * 72;
  return { x, y, w, h };
}

async function pageText(bytes: Uint8Array, pageIndex: number): Promise<string> {
  const doc = await PDFDocument.load(bytes);
  const page = doc.getPage(pageIndex);
  const contents = page.node.Contents();
  if (!contents) return '';
  const streams: PDFRawStream[] = [];
  if (contents instanceof PDFArray) {
    for (let i = 0; i < contents.size(); i += 1) {
      const looked = doc.context.lookup(contents.get(i));
      if (looked instanceof PDFRawStream) streams.push(looked);
    }
  } else if (contents instanceof PDFRawStream) {
    streams.push(contents);
  }
  return streams.map((stream) => {
    const filter = stream.dict.get(PDFName.of('Filter'));
    let decoded = stream.contents;
    if (filter && String(filter).includes('FlateDecode')) {
      decoded = decodePDFRawStream(stream).decode();
    }
    return new TextDecoder().decode(decoded);
  }).join('\n');
}

function rectsIn(text: string, spec: { widthIn: number; heightIn: number }): Rect[] {
  // pdf-lib draws a rectangle as a translated path, not an `re` operator:
  // `1 0 0 1 x y cm` then `0 0 m / 0 h l / w h l / w 0 l`.
  const found: Rect[] = [];
  const re = /1 0 0 1 (-?\d*\.?\d+) (-?\d*\.?\d+) cm\s+(?:1 0 0 1 0 0 cm\s+)*0 0 m\s+0 (-?\d*\.?\d+) l\s+(-?\d*\.?\d+) \3 l\s+\4 0 l/g;
  let match: RegExpExecArray | null;
  const width = spec.widthIn * 72;
  const height = spec.heightIn * 72;
  while ((match = re.exec(text))) {
    const rect = { x: Number(match[1]), y: Number(match[2]), h: Number(match[3]), w: Number(match[4]) };
    if (Math.abs(rect.w - width) < 0.25 && Math.abs(rect.h - height) < 0.25) found.push(rect);
  }
  found.sort((a, b) => Math.round(b.y * 100) - Math.round(a.y * 100) || a.x - b.x);
  return found;
}

async function loadFamily(id: string) {
  const meta = FONT_CATALOG.find((font) => font.id === id);
  if (!meta) throw new Error(id);
  const face = async (name: string) => new Uint8Array(await readFile(`public/fonts/${name}`));
  await loadFontsFromBytes({
    [id]: {
      regular: await face(meta.regular),
      bold: await face(meta.bold),
      italic: await face(meta.italic),
      boldItalic: await face(meta.boldItalic),
    },
  });
}

async function loadFonts() {
  await loadFamily('nunito');
}

function layoutFor(headers: string[], fontSize = 11): Layout {
  return {
    fontId: 'nunito',
    fontSize,
    align: 'left',
    valign: 'middle',
    lineSpacing: 1.12,
    paddingIn: 0.07,
    lines: guessLines(headers),
    icon: 'none',
  };
}

describe('print geometry', () => {
  beforeAll(async () => {
    await loadFonts();
  }, 30000);

  it('keeps García and digits in the Nunito subset', () => {
    const font = create(getFontBytes('nunito').regular);
    const glyphs = font.glyphsForString('García 02134, Apt');
    expect(glyphs.some((glyph) => glyph.id === 0)).toBe(false);
  });

  it('flips SVG paths into PDF space', async () => {
    const doc = await PDFDocument.create();
    const page = doc.addPage([612, 792]);
    page.drawSvgPath('M 0 0 L 10 0 L 10 10 L 0 10 Z', {
      x: 100,
      y: 200,
      scale: 2,
      borderColor: rgb(0, 0, 0),
      borderWidth: 1,
    });
    const bytes = (await doc.save()).slice();
    const text = await pageText(bytes, 0);
    expect(text, text.slice(0, 500)).toMatch(/1 0 0 1 100 200 cm/);
    expect(text).toMatch(/2 0 0 -2 0 0 cm/);
  });

  it.each(SPECS)('places every $id label on the test page', async (spec) => {
    const bytes = await buildAlignmentPdf(getTemplate(spec.id));
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBe(1);
    expect(doc.getPage(0).getWidth()).toBe(612);
    expect(doc.getPage(0).getHeight()).toBe(792);
    const text = await pageText(bytes, 0);
    const rects = rectsIn(text, spec);
    expect(rects.length, text.slice(0, 400)).toBe(spec.columns * spec.rows);
    rects.forEach((rect, index) => {
      const expected = expectedRect(spec, index);
      expect(Math.abs(rect.x - expected.x)).toBeLessThan(0.05);
      expect(Math.abs(rect.y - expected.y)).toBeLessThan(0.05);
      expect(Math.abs(rect.w - expected.w)).toBeLessThan(0.05);
      expect(Math.abs(rect.h - expected.h)).toBeLessThan(0.05);
    });
  });

  it('starts later on the sheet and continues at the top of the next page', async () => {
    const template = getTemplate('5160');
    const headers = ['First Name', 'Last Name', 'Address 1', 'City', 'State', 'ZIP'];
    const layout = layoutFor(headers);
    const records = Array.from({ length: 3 }, (_, index) => ({
      'First Name': 'Ada',
      'Last Name': String(index + 1),
      'Address 1': '1 State Street',
      City: 'Boston',
      State: 'MA',
      ZIP: '02134',
    }));
    const bytes = await buildLabelsPdf({
      template,
      records,
      included: [true, true, true],
      layout,
      startAt: 29,
      outline: true,
    });
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBe(2);
    const spec = SPECS[0];
    const first = rectsIn(await pageText(bytes, 0), spec);
    const second = rectsIn(await pageText(bytes, 1), spec);
    expect(first).toHaveLength(2);
    expect(second).toHaveLength(1);
    const at = (rect: Rect, index: number) => {
      const expected = expectedRect(spec, index);
      expect(Math.abs(rect.x - expected.x)).toBeLessThan(0.05);
      expect(Math.abs(rect.y - expected.y)).toBeLessThan(0.05);
    };
    at(first[0], 28);
    at(first[1], 29);
    at(second[0], 0);
  });

  it('shrinks a long name on a 5160 label and skips a blank line', () => {
    const template = getTemplate('5160');
    const headers = ['First Name', 'Last Name', 'Address 1', 'Address 2', 'City', 'State', 'ZIP'];
    const layout = layoutFor(headers);
    const faces = getFaces('nunito');
    const long = fitLabel({
      template,
      layout,
      faces,
      record: {
        'First Name': 'Bartholomew Christopher',
        'Last Name': 'Worthington-Smythe',
        'Address 1': '10000 Extremely Long Avenue Name That Will Not Fit',
        'Address 2': '',
        City: 'San Francisco',
        State: 'CA',
        ZIP: '94107',
      },
    });
    expect(long.lines.some((line) => line.text.includes('Worthington-Smythe'))).toBe(true);
    expect(long.lines.some((line) => line.fontSize < layout.fontSize - 0.3)).toBe(true);
    expect(long.shrunk || long.tight).toBe(true);
    expect(long.lines.some((line) => line.text === '')).toBe(false);

    const short = fitLabel({
      template,
      layout,
      faces,
      record: {
        'First Name': 'Jane',
        'Last Name': 'Doe',
        'Address 1': '123 Main Street',
        'Address 2': 'Apt 4',
        City: 'Boston',
        State: 'MA',
        ZIP: '02134',
      },
    });
    expect(short.lines.map((line) => line.text)).toEqual([
      'Jane Doe',
      '123 Main Street',
      'Apt 4',
      'Boston, MA 02134',
    ]);
    expect(short.lines.every((line) => line.fontSize === layout.fontSize)).toBe(true);
  });

  it('embeds a script font and the line color', async () => {
    await loadFamily('great-vibes');
    const layout = layoutFor(['Name']);
    layout.fontId = 'great-vibes';
    layout.lines[0].color = '#8f2d3a';
    const bytes = await buildLabelsPdf({
      template: getTemplate('5160'),
      records: [{ Name: 'Ada' }],
      included: [true],
      layout,
      startAt: 1,
    });
    const text = await pageText(bytes, 0);
    expect(text).toMatch(/0\.56\d* 0\.176\d* 0\.227\d* rg/);
    const docForNames = await PDFDocument.load(bytes);
    const decoded = docForNames.context.enumerateIndirectObjects().map(([, object]) => {
      if (!(object instanceof PDFRawStream)) return '';
      try {
        return new TextDecoder('latin1').decode(decodePDFRawStream(object).decode());
      } catch {
        return new TextDecoder('latin1').decode(object.contents);
      }
    }).join('\n');
    expect(decoded.replace(/\0/g, '')).toMatch(/Great ?Vibes/i);
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPage(0).getWidth()).toBe(612);
    expect(doc.getPage(0).getHeight()).toBe(792);
  });

  it('draws a holiday mark without throwing', async () => {
    const template = getTemplate('5160');
    const layout: Layout = { ...layoutFor(['Name']), icon: 'tree' };
    const bytes = await buildLabelsPdf({
      template,
      records: [{ Name: 'Ada' }],
      included: [true],
      layout,
      startAt: 1,
    });
    expect(bytes.byteLength).toBeGreaterThan(1000);
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPage(0).getWidth()).toBe(612);
  });
});
