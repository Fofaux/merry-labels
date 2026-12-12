import type { PDFFont } from 'pdf-lib';
import { renderLine } from './lines';
import type { Template } from './templates';
import type { Face, Layout, MarkId } from './types';

export const ICON_GAP_PT = 3;

export type FittedLine = {
  text: string;
  fontSize: number;
  bold: boolean;
  italic: boolean;
  color: string;
  fontId: string;
};

export type FittedLabel = {
  lines: FittedLine[];
  shrunk: boolean;
  tight: boolean;
  icon: MarkId;
  iconPt: number;
};

export function contentBox(template: Template, paddingIn: number): { pad: number; width: number; height: number } {
  const pad = Math.min(Math.max(0, paddingIn), template.heightIn * 0.22, template.widthIn * 0.18) * 72;
  return {
    pad,
    width: Math.max(8, template.widthIn * 72 - pad * 2),
    height: Math.max(8, template.heightIn * 72 - pad * 2),
  };
}

export function blockHeight(sizes: number[], spacing: number): number {
  return sizes.reduce((sum, size) => sum + size * spacing, 0);
}

export function faceFor(faces: Record<Face, PDFFont>, style: { bold: boolean; italic: boolean }): PDFFont {
  if (style.bold && style.italic) return faces.boldItalic;
  if (style.bold) return faces.bold;
  if (style.italic) return faces.italic;
  return faces.regular;
}

export function fitLabel(options: {
  template: Template;
  layout: Layout;
  record: Record<string, string>;
  faces?: Record<Face, PDFFont>;
  facesById?: Record<string, Record<Face, PDFFont>>;
}): FittedLabel {
  const { template, layout, record } = options;
  const facesFor = (fontId: string | undefined) => {
    const id = fontId || layout.fontId;
    return options.facesById?.[id] ?? options.faces;
  };
  const box = contentBox(template, layout.paddingIn);
  let boxH = box.height;
  let iconPt = 0;
  if (layout.icon !== 'none') {
    const proposed = Math.min(22, box.width * 0.34, box.height * 0.32);
    if (proposed >= 7 && box.height - proposed - ICON_GAP_PT >= 8) {
      iconPt = proposed;
      boxH -= proposed + ICON_GAP_PT;
    }
  }

  const rendered = layout.lines
    .map((line) => ({ line, text: renderLine(line, record) }))
    .filter((item) => item.text.length > 0);

  if (rendered.length === 0) {
    return { lines: [], shrunk: false, tight: false, icon: iconPt > 0 ? layout.icon : 'none', iconPt };
  }

  const requested = layout.fontSize;
  const widthAt = (index: number, size: number) => {
    const face = facesFor(rendered[index].line.fontId);
    if (!face) return size * rendered[index].text.length * 0.5;
    return faceFor(face, rendered[index].line).widthOfTextAtSize(rendered[index].text, size);
  };

  let sizes = rendered.map(() => requested);
  for (let i = 0; i < sizes.length; i += 1) {
    const width = widthAt(i, sizes[i]);
    if (width > box.width && width > 0) sizes[i] *= (box.width / width) * 0.985;
  }

  let guard = 0;
  while (blockHeight(sizes, layout.lineSpacing) > boxH && guard < 12) {
    const height = blockHeight(sizes, layout.lineSpacing);
    const factor = (boxH / height) * 0.985;
    sizes = sizes.map((size) => size * factor);
    for (let i = 0; i < sizes.length; i += 1) {
      const width = widthAt(i, sizes[i]);
      if (width > box.width && width > 0) sizes[i] *= (box.width / width) * 0.985;
    }
    guard += 1;
  }

  sizes = sizes.map((size) => (size >= requested - 0.01 ? requested : Math.max(1, Math.floor(size * 4) / 4)));

  const fittedHeight = blockHeight(sizes, layout.lineSpacing);
  if (fittedHeight > boxH && fittedHeight > 0) {
    const factor = (boxH / fittedHeight) * 0.98;
    sizes = sizes.map((size) => size * factor);
  }
  for (let i = 0; i < sizes.length; i += 1) {
    const width = widthAt(i, sizes[i]);
    if (width > box.width && width > 0) sizes[i] *= (box.width / width) * 0.985;
  }

  const shrunk = sizes.some((size) => size < requested - 0.3);
  const tight = sizes.some((size) => size < 6.5 || size < requested * 0.7);

  return {
    lines: rendered.map((item, index) => ({
      text: item.text,
      fontSize: sizes[index],
      bold: item.line.bold,
      italic: item.line.italic,
      color: item.line.color || '#241c16',
      fontId: item.line.fontId || layout.fontId,
    })),
    shrunk,
    tight,
    icon: iconPt > 0 ? layout.icon : 'none',
    iconPt,
  };
}
