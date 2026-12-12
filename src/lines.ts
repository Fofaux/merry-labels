import type { Template } from './templates';
import type { LabelLine, Layout, Token } from './types';

let seq = 0;

export function uid(): string {
  seq += 1;
  return `line-${seq}-${Math.random().toString(36).slice(2, 7)}`;
}

export function headerKey(header: string): string {
  return header
    .toLowerCase()
    .replace(/\s*\(\d+\)\s*$/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function isZipHeader(header: string): boolean {
  return /^(zip|zip code|zipcode|postal|postal code|postalcode|postcode|post code)$/.test(headerKey(header));
}

/** Keep a short ZIP that Excel stored as a number, like 2134 → 02134. */
export function padZip(value: string): string {
  let v = value.replace(/\s+/g, ' ').trim();
  if (/^\d+\.0+$/.test(v)) v = v.replace(/\.0+$/, '');
  if (/^\d{1,4}$/.test(v)) return v.padStart(5, '0');
  return v;
}

export function cleanLine(raw: string): string {
  let s = raw.replace(/\s+/g, ' ').trim();
  s = s.replace(/(,\s*){2,}/g, ', ');
  s = s.replace(/\s+,/g, ',');
  s = s.replace(/,\s*/g, ', ');
  s = s.replace(/\s+/g, ' ').trim();
  s = s.replace(/^(,\s*)+/, '').replace(/(\s*,)+$/, '').trim();
  return s;
}

export function renderLine(line: LabelLine, record: Record<string, string>): string {
  let raw = '';
  for (const token of line.tokens) {
    raw += token.type === 'text' ? token.value : (record[token.header] ?? '');
  }
  return cleanLine(raw);
}

export function isBlankRecord(record: Record<string, string>): boolean {
  return Object.values(record).every((value) => value.trim() === '');
}

export function recordSummary(lines: LabelLine[], record: Record<string, string>): string {
  const parts = lines.map((line) => renderLine(line, record)).filter(Boolean);
  return parts.join(' · ') || 'Empty row';
}

function field(header: string): Token {
  return { type: 'field', header };
}

function text(value: string): Token {
  return { type: 'text', value };
}

export const DEFAULT_INK = '#241c16';

export const INK_SWATCHES: Array<{ name: string; hex: string }> = [
  { name: 'Black', hex: '#241c16' },
  { name: 'Dark gray', hex: '#5c534c' },
  { name: 'Navy', hex: '#1c3a5f' },
  { name: 'Dark green', hex: '#1e4d3a' },
  { name: 'Burgundy', hex: '#8f2d3a' },
  { name: 'Red', hex: '#c0392b' },
  { name: 'Gold', hex: '#8a6232' },
];

function makeLine(tokens: Token[], bold = false): LabelLine {
  return { id: uid(), tokens, bold, italic: false, color: DEFAULT_INK };
}

function findHeader(headers: string[], pattern: RegExp): string | undefined {
  return headers.find((header) => pattern.test(headerKey(header)));
}

const FIRST = /^(first|first name|fname|given|given name|firstname)$/;
const LAST = /^(last|last name|lname|surname|family|family name|lastname)$/;
const NAME = /^(name|full name|recipient|addressee|contact name|mailing name|recipient name|household|household name)$/;
const A1 = /^(address|address 1|address1|street|street address|street 1|street address 1|address line 1|addr|addr 1|line 1|mailing address)$/;
const A2 = /^(address 2|address2|street 2|street address 2|address line 2|addr 2|line 2|apt|apartment|suite|unit|apartment number)$/;
const CITY = /^(city|town)$/;
const STATE = /^(state|st|province|region|state province)$/;
const ZIP = /^(zip|zip code|zipcode|postal|postal code|postalcode|postcode|post code)$/;
const COUNTRY = /^(country|nation)$/;

export function guessLines(headers: string[]): LabelLine[] {
  const first = findHeader(headers, FIRST);
  const last = findHeader(headers, LAST);
  const name = findHeader(headers, NAME);
  const address1 = findHeader(headers, A1);
  const address2 = findHeader(headers, A2);
  const city = findHeader(headers, CITY);
  const state = findHeader(headers, STATE);
  const zip = findHeader(headers, ZIP);
  const country = findHeader(headers, COUNTRY);
  const lines: LabelLine[] = [];

  if (first || last) {
    const tokens: Token[] = [];
    if (first) tokens.push(field(first));
    if (first && last) tokens.push(text(' '));
    if (last) tokens.push(field(last));
    lines.push(makeLine(tokens, true));
  } else if (name) {
    lines.push(makeLine([field(name)], true));
  }

  if (address1) lines.push(makeLine([field(address1)]));
  if (address2) lines.push(makeLine([field(address2)]));

  if (city || state || zip) {
    const tokens: Token[] = [];
    if (city) tokens.push(field(city));
    if (city && (state || zip)) tokens.push(text(', '));
    if (state) tokens.push(field(state));
    if (state && zip) tokens.push(text(' '));
    if (zip) tokens.push(field(zip));
    lines.push(makeLine(tokens));
  }

  if (country) lines.push(makeLine([field(country)]));

  if (lines.length === 0) {
    headers.slice(0, 5).forEach((header, index) => {
      lines.push(makeLine([field(header)], index === 0));
    });
  }

  return lines;
}

export function linesCompatible(lines: LabelLine[], headers: string[]): boolean {
  if (lines.length === 0) return false;
  const known = new Set(headers);
  return lines.every((line) => line.tokens.every((token) => token.type !== 'field' || known.has(token.header)));
}

export function addField(line: LabelLine, header: string): LabelLine {
  const tokens = [...line.tokens];
  if (tokens.length > 0) {
    const last = tokens[tokens.length - 1];
    const endsWithSpace = last.type === 'text' && /\s$/.test(last.value);
    if (!endsWithSpace) tokens.push(text(' '));
  }
  tokens.push(field(header));
  return { ...line, tokens };
}

export function addComma(line: LabelLine): LabelLine {
  return { ...line, tokens: [...line.tokens, text(', ')] };
}

export function addWords(line: LabelLine, value: string): LabelLine {
  const trimmed = value.replace(/\s+/g, ' ').trim().slice(0, 80);
  if (!trimmed) return line;
  const tokens = [...line.tokens];
  if (tokens.length > 0) {
    const last = tokens[tokens.length - 1];
    const endsWithSpace = last.type === 'text' && /\s$/.test(last.value);
    if (!endsWithSpace) tokens.push(text(' '));
  }
  tokens.push(text(trimmed));
  return { ...line, tokens };
}

export function removeToken(line: LabelLine, index: number): LabelLine {
  const tokens = line.tokens.filter((_, i) => i !== index);
  const cleaned: Token[] = [];
  for (const token of tokens) {
    if (token.type === 'text' && token.value.trim() === '') {
      if (cleaned.length === 0) continue;
      const prev = cleaned[cleaned.length - 1];
      if (prev.type === 'text' && prev.value.trim() === '') continue;
    }
    cleaned.push(token);
  }
  while (cleaned.length > 0) {
    const last = cleaned[cleaned.length - 1];
    if (last.type === 'text' && last.value.trim() === '') cleaned.pop();
    else break;
  }
  return { ...line, tokens: cleaned };
}

export function defaultFontSize(heightIn: number): number {
  if (heightIn <= 0.55) return 7.5;
  if (heightIn <= 0.75) return 8.5;
  if (heightIn <= 1.05) return 11;
  if (heightIn <= 1.4) return 12;
  if (heightIn <= 2.2) return 14;
  return 18;
}

export function defaultPadding(heightIn: number): number {
  if (heightIn <= 0.55) return 0.03;
  if (heightIn <= 0.75) return 0.04;
  if (heightIn <= 1.05) return 0.07;
  return 0.1;
}

export function defaultLayout(template: Template): Layout {
  return {
    fontId: 'nunito',
    fontSize: defaultFontSize(template.heightIn),
    align: 'left',
    valign: 'middle',
    lineSpacing: template.heightIn < 0.8 ? 1.02 : 1.12,
    paddingIn: defaultPadding(template.heightIn),
    lines: [],
    icon: 'none',
  };
}

export function newLine(): LabelLine {
  return makeLine([]);
}
