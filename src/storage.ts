import { isFontId } from './fonts';
import { DEFAULT_INK, defaultFontSize, defaultPadding } from './lines';
import { getTemplate } from './templates';
import type { Align, LabelLine, Layout, MarkId, Token, VAlign } from './types';

const KEY = 'merry-labels-v1';
const ALIGNS: Align[] = ['left', 'center', 'right'];
const VALIGNS: VAlign[] = ['top', 'middle', 'bottom'];
const ICONS: MarkId[] = ['none', 'tree', 'star', 'snowflake'];

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object';
}

function sanitizeLine(value: unknown): LabelLine | null {
  if (!isRecord(value) || !Array.isArray(value.tokens)) return null;
  const tokens: Token[] = [];
  for (const token of value.tokens) {
    if (!isRecord(token)) continue;
    if (token.type === 'field' && typeof token.header === 'string' && token.header.trim()) {
      tokens.push({ type: 'field', header: token.header.slice(0, 80) });
    } else if (token.type === 'text' && typeof token.value === 'string') {
      tokens.push({ type: 'text', value: token.value.slice(0, 80) });
    }
  }
  const id = typeof value.id === 'string' && value.id ? value.id.slice(0, 40) : `saved-${tokens.length}-${Math.random().toString(36).slice(2, 6)}`;
  const color = typeof value.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(value.color) ? value.color.toLowerCase() : DEFAULT_INK;
  const fontId = typeof value.fontId === 'string' && isFontId(value.fontId) ? value.fontId : undefined;
  return { id, tokens, bold: value.bold === true, italic: value.italic === true, color, fontId };
}

export function sanitizeLayout(value: unknown, templateId: string): Layout {
  const template = getTemplate(templateId);
  const raw = isRecord(value) ? value : {};
  const fontId = typeof raw.fontId === 'string' && isFontId(raw.fontId) ? raw.fontId : 'nunito';
  const align = ALIGNS.includes(raw.align as Align) ? (raw.align as Align) : 'left';
  const valign = VALIGNS.includes(raw.valign as VAlign) ? (raw.valign as VAlign) : 'middle';
  const icon = ICONS.includes(raw.icon as MarkId) ? (raw.icon as MarkId) : 'none';
  const fontSize = typeof raw.fontSize === 'number' && raw.fontSize >= 6 && raw.fontSize <= 28
    ? raw.fontSize
    : defaultFontSize(template.heightIn);
  const paddingIn = typeof raw.paddingIn === 'number' && raw.paddingIn >= 0.01 && raw.paddingIn <= 0.2
    ? raw.paddingIn
    : defaultPadding(template.heightIn);
  const lineSpacing = typeof raw.lineSpacing === 'number' && raw.lineSpacing >= 0.9 && raw.lineSpacing <= 1.6
    ? raw.lineSpacing
    : template.heightIn < 0.8 ? 1.02 : 1.12;
  const lines = Array.isArray(raw.lines) ? raw.lines.map(sanitizeLine).filter((line): line is LabelLine => line !== null) : [];
  return { fontId, fontSize, align, valign, lineSpacing, paddingIn, lines, icon };
}

export function loadSaved(): { templateId: string; layout: Layout } | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!isRecord(parsed) || typeof parsed.templateId !== 'string') return null;
    getTemplate(parsed.templateId);
    return { templateId: parsed.templateId, layout: sanitizeLayout(parsed.layout, parsed.templateId) };
  } catch {
    return null;
  }
}

export function saveSaved(templateId: string, layout: Layout): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ templateId, layout }));
  } catch {
    // Private mode and full storage still let the current session work.
  }
}
