import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseCsv, parseSpreadsheet, parseWorkbookBuffer, tableToSheet } from '../../src/parseSheet';

const xlsx = readFileSync('public/sample-addresses.xlsx');
const csv = readFileSync('tests/fixtures/messy.csv', 'utf8');

function fileFrom(name: string, bytes: Uint8Array | string, type: string): File {
  const data = typeof bytes === 'string' ? bytes : bytes.slice();
  return new File([data], name, { type });
}

describe('spreadsheet parsing', () => {
  it('drops empty columns, trims cells, and keeps a lettered postal code', () => {
    const sheet = tableToSheet('Cards', [
      ['Name ', 'address', 'city', 'state', 'zip', '', ''],
      ['The Lee Family  ', '  9 Elm Street', 'Austin ', 'TX', '2134', '', ''],
      ['Pat Kim', '', 'Seattle', 'WA', 'A1A 1A1', '', ''],
    ]);
    expect(sheet.headers).toEqual(['Name', 'address', 'city', 'state', 'zip']);
    expect(sheet.records[0].Name).toBe('The Lee Family');
    expect(sheet.records[0].address).toBe('9 Elm Street');
    expect(sheet.records[0].zip).toBe('02134');
    expect(sheet.records[1].address).toBe('');
    expect(sheet.records[1].zip).toBe('A1A 1A1');
  });

  it('keeps CSV text, including a leading-zero ZIP', () => {
    const sheet = tableToSheet('Addresses', parseCsv(csv));
    expect(sheet.headers).toContain('Postal Code');
    expect(sheet.records[0].Name).toBe('Pat Lee');
    expect(sheet.records[0].City).toBe('Boston');
    expect(sheet.records[0]['Postal Code']).toBe('02134');
    expect(sheet.records[0].Apartment).toBe('');
  });

  it('parses quoted commas and escaped quotes', () => {
    const rows = parseCsv('Name,Note\n"Doe, Jane","Say ""hi"""\n');
    expect(rows).toEqual([
      ['Name', 'Note'],
      ['Doe, Jane', 'Say "hi"'],
    ]);
  });

  it('reads the sample workbook without dropping zeros or a second sheet', () => {
    const book = parseWorkbookBuffer(xlsx.buffer.slice(xlsx.byteOffset, xlsx.byteOffset + xlsx.byteLength));
    expect(book.sheets.map((sheet) => sheet.name)).toEqual(['Cards', 'Supplies']);
    const cards = book.sheets[0];
    const jane = cards.records[0];
    const mary = cards.records[2];
    const holly = cards.records[6];
    const sam = cards.records[7];
    expect(jane.ZIP).toBe('02134');
    expect(jane.Notes).toBe('Neighbor');
    expect(jane['Address 2']).toBe('Apt 4');
    expect(`${mary['First Name']} ${mary['Last Name']}`).toBe('Mary Ann Lee');
    expect(mary['Address 1']).toBe('9 Elm Street');
    expect(mary.City).toBe('Austin');
    expect(mary['Address 2']).toBe('');
    expect(holly.ZIP).toBe('02134');
    expect(sam.ZIP).toBe('02134-1234');
    expect(cards.records[5].ZIP).toBe('');
    expect(cards.records[4]['First Name']).toBe('Ana');
    expect(cards.records[4]['Last Name']).toBe('García');
  });

  it('opens xlsx and csv through the file picker path', async () => {
    const fromXlsx = await parseSpreadsheet(fileFrom('cards.xlsx', new Uint8Array(xlsx), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'));
    expect(fromXlsx.sheets[0].records[0].ZIP).toBe('02134');
    const fromCsv = await parseSpreadsheet(fileFrom('list.csv', csv, 'text/csv'));
    expect(fromCsv.sheets[0].records[0]['Postal Code']).toBe('02134');
  });

  it('reads the legacy .xls workbook the same way', async () => {
    const xls = readFileSync('tests/fixtures/messy.xls');
    const book = await parseSpreadsheet(fileFrom('cards.xls', new Uint8Array(xls), 'application/vnd.ms-excel'));
    expect(book.sheets[0].records[0].ZIP).toBe('02134');
    expect(book.sheets[0].records[6].ZIP).toBe('02134');
  });

  it('explains Numbers files instead of pretending to open them', async () => {
    const file = fileFrom('Christmas.numbers', 'not really', 'application/octet-stream');
    await expect(parseSpreadsheet(file)).rejects.toThrow(/Numbers/);
  });
});
