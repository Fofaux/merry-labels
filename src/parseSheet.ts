import * as XLSX from 'xlsx';
import { isZipHeader, padZip } from './lines';

export type ParsedSheet = {
  name: string;
  headers: string[];
  records: Record<string, string>[];
};

export type ParsedBook = {
  sheets: ParsedSheet[];
};

export function parseCsv(text: string): string[][] {
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  const rows: string[][] = [];
  let row: string[] = [];
  let cur = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          cur += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cur += c;
      }
      continue;
    }
    if (c === '"') {
      inQuotes = true;
      continue;
    }
    if (c === ',') {
      row.push(cur);
      cur = '';
      continue;
    }
    if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i += 1;
      row.push(cur);
      rows.push(row);
      row = [];
      cur = '';
      continue;
    }
    cur += c;
  }

  if (cur.length > 0 || row.length > 0) {
    row.push(cur);
    rows.push(row);
  }
  while (rows.length > 0 && rows[rows.length - 1].every((cell) => cell === '')) rows.pop();
  return rows;
}

function uniqueHeaders(raw: string[]): string[] {
  const seen = new Map<string, number>();
  return raw.map((header, index) => {
    let name = header.replace(/\s+/g, ' ').trim();
    if (!name) name = `Column ${index + 1}`;
    const count = seen.get(name) ?? 0;
    seen.set(name, count + 1);
    return count === 0 ? name : `${name} (${count + 1})`;
  });
}

/** Drop columns that are blank from the header through the last row. */
export function dropEmptyColumns(rows: string[][]): string[][] {
  const width = rows.reduce((max, row) => Math.max(max, row.length), 0);
  const keep: number[] = [];
  for (let c = 0; c < width; c += 1) {
    if (rows.some((row) => (row[c] ?? '').trim() !== '')) keep.push(c);
  }
  if (keep.length === width) return rows;
  return rows.map((row) => keep.map((c) => row[c] ?? ''));
}

export function tableToSheet(name: string, rows: string[][]): ParsedSheet {
  const trimmed = dropEmptyColumns(rows.map((row) => row.map((cell) => cell ?? '')));
  while (trimmed.length > 0 && trimmed[trimmed.length - 1].every((cell) => cell.trim() === '')) trimmed.pop();
  if (trimmed.length === 0) throw new Error('That sheet is empty.');
  const headerRow = trimmed[0].map((cell) => cell.replace(/\s+/g, ' ').trim());
  if (headerRow.every((cell) => cell === '')) {
    throw new Error('The first row should be column names, like Name and Address.');
  }
  const headers = uniqueHeaders(headerRow);
  const zipCols = headers.map((header) => isZipHeader(header));
  const records: Record<string, string>[] = [];
  for (let r = 1; r < trimmed.length; r += 1) {
    const record: Record<string, string> = {};
    headers.forEach((header, c) => {
      let value = (trimmed[r][c] ?? '').replace(/\s+/g, ' ').trim();
      if (zipCols[c]) value = padZip(value);
      record[header] = value;
    });
    records.push(record);
  }
  return { name, headers, records };
}

function cellToString(cell: XLSX.CellObject | undefined): string {
  if (!cell || cell.v == null || cell.v === '') return '';
  if (cell.t === 'e') return '';
  if (cell.t === 'b') return cell.v ? 'TRUE' : 'FALSE';
  if (cell.t === 'd' || cell.v instanceof Date) {
    const date = cell.v instanceof Date ? cell.v : new Date(String(cell.v));
    if (Number.isNaN(date.getTime())) return String(cell.w ?? cell.v);
    return `${date.getMonth() + 1}/${date.getDate()}/${date.getFullYear()}`;
  }
  if (typeof cell.w === 'string' && cell.w.trim() !== '') return cell.w;
  if (typeof cell.v === 'number' && Number.isFinite(cell.v)) {
    return Number.isInteger(cell.v) ? String(cell.v) : String(cell.v);
  }
  return String(cell.v);
}

function sheetMatrix(sheet: XLSX.WorkSheet): string[][] {
  const ref = sheet['!ref'];
  if (!ref) return [];
  const range = XLSX.utils.decode_range(ref);
  const rows: string[][] = [];
  for (let r = range.s.r; r <= range.e.r; r += 1) {
    const row: string[] = [];
    for (let c = range.s.c; c <= range.e.c; c += 1) {
      const cell = sheet[XLSX.utils.encode_cell({ r, c })] as XLSX.CellObject | undefined;
      row.push(cellToString(cell));
    }
    rows.push(row);
  }
  return rows;
}

export function parseWorkbookBuffer(buf: ArrayBuffer): ParsedBook {
  let workbook: XLSX.WorkBook;
  try {
    workbook = XLSX.read(buf, { type: 'array', cellDates: true });
  } catch {
    throw new Error('That spreadsheet didn’t open. If it is a Numbers file, export it to Excel or CSV first.');
  }
  const sheets: ParsedSheet[] = [];
  for (const name of workbook.SheetNames) {
    const matrix = sheetMatrix(workbook.Sheets[name]);
    if (matrix.length === 0) continue;
    try {
      sheets.push(tableToSheet(name, matrix));
    } catch {
      // Skip a sheet that has no column names. Another sheet may be fine.
    }
  }
  if (sheets.length === 0) {
    throw new Error('No sheet with column names was found. The first row of the sheet should be the column names.');
  }
  return { sheets };
}

function decodeText(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
    return new TextDecoder('utf-16le').decode(buf);
  }
  return new TextDecoder('utf-8').decode(buf);
}

function stripExt(name: string): string {
  return name.replace(/\.[^.]+$/, '') || 'Addresses';
}

export async function parseSpreadsheet(file: File): Promise<ParsedBook> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.numbers')) {
    throw new Error('Numbers files need to be exported first. In Numbers, choose File → Export To → Excel or CSV, then open that file.');
  }
  const buf = await file.arrayBuffer();
  if (lower.endsWith('.csv') || lower.endsWith('.txt')) {
    return { sheets: [tableToSheet(stripExt(file.name), parseCsv(decodeText(buf)))] };
  }
  if (lower.endsWith('.xlsx') || lower.endsWith('.xls') || lower.endsWith('.xlsm') || lower.endsWith('.ods')) {
    return parseWorkbookBuffer(buf);
  }
  const bytes = new Uint8Array(buf.slice(0, 8));
  const zip = bytes[0] === 0x50 && bytes[1] === 0x4b;
  const ole = bytes[0] === 0xd0 && bytes[1] === 0xcf;
  if (zip || ole) return parseWorkbookBuffer(buf);
  const text = decodeText(buf);
  if (!text.includes('\u0000')) {
    return { sheets: [tableToSheet('Addresses', parseCsv(text))] };
  }
  throw new Error('Choose an Excel file (.xlsx or .xls) or a CSV.');
}

export async function loadSampleWorkbook(): Promise<ParsedBook> {
  const base = import.meta.env.BASE_URL;
  const res = await fetch(`${base}sample-addresses.xlsx`);
  if (!res.ok) throw new Error('The sample spreadsheet didn’t load. Try again in a moment.');
  return parseWorkbookBuffer(await res.arrayBuffer());
}
