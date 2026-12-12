import { mkdirSync, writeFileSync } from 'node:fs';
import * as XLSX from 'xlsx';

const headers = ['First Name', 'Last Name', 'Address 1', 'Address 2', 'City', 'State', 'ZIP', 'Country', 'Notes'];

const cards = [
  headers,
  ['Jane', 'Doe', '123 Main Street', 'Apt 4', 'Boston', 'MA', '02134', '', 'Neighbor'],
  ['John', 'Smith', '500 Oak Avenue', '', 'Portland', 'OR', '97205', '', ''],
  ['  Mary   Ann ', '  Lee ', '  9  Elm Street ', '   ', '  Austin ', ' TX ', '78701', '', ''],
  ['Bartholomew Christopher', 'Worthington-Smythe', '10000 Extremely Long Avenue Name That Will Not Fit', 'Building 12', 'San Francisco', 'CA', '94107', '', ''],
  ['Ana', 'García', '88 Paseo de la Reforma', '', 'Mexico City', 'CDMX', '06600', 'Mexico', ''],
  ['', '', '', '', '', '', '', '', ''],
  ['Holly', 'Jolly', '1 North Pole Lane', '', 'Cambridge', 'MA', 2134, '', ''],
  ['Sam', 'Patel', '10 King Street', 'Suite 200', 'Cambridge', 'MA', '02134-1234', '', ''],
];

const supplies = [
  ['Item', 'Qty'],
  ['Ornaments', 12],
];

function sheetFromRows(rows) {
  const sheet = {};
  const width = rows.reduce((max, row) => Math.max(max, row.length), 0);
  rows.forEach((row, r) => {
    row.forEach((value, c) => {
      if (value === '' || value == null) return;
      const addr = XLSX.utils.encode_cell({ r, c });
      if (typeof value === 'number') sheet[addr] = { t: 'n', v: value };
      else sheet[addr] = { t: 's', v: String(value) };
    });
  });
  sheet['!ref'] = XLSX.utils.encode_range({
    s: { r: 0, c: 0 },
    e: { r: rows.length - 1, c: width - 1 },
  });
  return sheet;
}

const book = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(book, sheetFromRows(cards), 'Cards');
XLSX.utils.book_append_sheet(book, sheetFromRows(supplies), 'Supplies');

mkdirSync('public', { recursive: true });
mkdirSync('tests/fixtures', { recursive: true });
XLSX.writeFile(book, 'public/sample-addresses.xlsx');
XLSX.writeFile(book, 'tests/fixtures/messy.xlsx');

const csv = [
  'Name,Street,Apartment,City,State,Postal Code',
  '"  Pat   Lee  ",123 Main St,," Boston ",MA,02134',
  '"Jo Kim",9 Short Rd,Unit 2,Seattle,WA,98101',
].join('\n');
writeFileSync('tests/fixtures/messy.csv', `${csv}\n`);

try {
  XLSX.writeFile(book, 'tests/fixtures/messy.xls', { bookType: 'xls' });
  console.log('wrote xls');
} catch (error) {
  console.log('xls not written:', error instanceof Error ? error.message : error);
}

console.log('wrote sample workbook');
