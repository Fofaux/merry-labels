import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import { ICON_GAP_PT, blockHeight, contentBox, faceFor, fitLabel } from './fit';
import { ensureFont, getFontBytes, registerFontkit } from './fonts';
import { MARK_HEX, markShapes, type MarkFill } from './marks';
import { PAGE_HEIGHT, PAGE_WIDTH, bottomMarginIn, labelBoxPoints, placements } from './place';
import { perSheet, type Template } from './templates';
import type { Face, Layout, MarkId } from './types';

const INK = rgb(0.14, 0.1, 0.08);

function inkColor(hex: string) {
  const match = /^#?([0-9a-fA-F]{6})$/.exec(hex.trim());
  if (!match) return INK;
  const value = parseInt(match[1], 16);
  return rgb(((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255);
}

function fontsUsed(layout: Layout): string[] {
  const ids = new Set<string>([layout.fontId]);
  for (const line of layout.lines) {
    if (line.fontId) ids.add(line.fontId);
  }
  return [...ids];
}
const GUIDE = rgb(0.25, 0.22, 0.2);

function pdfColor(fill: MarkFill) {
  const hex = MARK_HEX[fill];
  return rgb(
    parseInt(hex.slice(1, 3), 16) / 255,
    parseInt(hex.slice(3, 5), 16) / 255,
    parseInt(hex.slice(5, 7), 16) / 255,
  );
}

function drawMark(page: PDFPage, icon: Exclude<MarkId, 'none'>, left: number, top: number, size: number): void {
  // drawSvgPath flips the SVG y axis (scale y is negative), so a y-down
  // path in a 100×100 box lands with its top at `top`.
  for (const shape of markShapes(icon)) {
    page.drawSvgPath(shape.d, {
      x: left,
      y: top,
      scale: size / 100,
      color: pdfColor(shape.fill),
    });
  }
}

function selectedRecords(records: Record<string, string>[], included: boolean[]): Record<string, string>[] {
  return records.filter((_, index) => included[index]);
}

export async function buildLabelsPdf(options: {
  template: Template;
  records: Record<string, string>[];
  included: boolean[];
  layout: Layout;
  startAt: number;
  outline?: boolean;
}): Promise<Uint8Array> {
  const chosen = selectedRecords(options.records, options.included);
  if (chosen.length === 0) throw new Error('Choose at least one address.');

  const ids = fontsUsed(options.layout);
  await Promise.all(ids.map((id) => ensureFont(id)));
  const doc = await PDFDocument.create();
  registerFontkit(doc);
  doc.setTitle(`Merry Labels ${options.template.id}`);
  doc.setCreator('Merry Labels');
  doc.setProducer('Merry Labels');

  const facesById: Record<string, Record<Face, PDFFont>> = {};
  for (const id of ids) {
    const library = getFontBytes(id);
    facesById[id] = {
      regular: await doc.embedFont(library.regular),
      bold: await doc.embedFont(library.bold),
      italic: await doc.embedFont(library.italic),
      boldItalic: await doc.embedFont(library.boldItalic),
    };
  }

  const slots = placements(chosen.length, perSheet(options.template), options.startAt);
  const pages: PDFPage[] = [];
  const ensurePage = (index: number) => {
    while (pages.length <= index) {
      const page = doc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
      page.setCropBox(0, 0, PAGE_WIDTH, PAGE_HEIGHT);
      page.setTrimBox(0, 0, PAGE_WIDTH, PAGE_HEIGHT);
      pages.push(page);
    }
    return pages[index];
  };

  chosen.forEach((record, i) => {
    const slot = slots[i];
    const page = ensurePage(slot.page);
    const box = labelBoxPoints(options.template, slot.index);
    if (options.outline) {
      page.drawRectangle({
        x: box.x,
        y: box.y,
        width: box.width,
        height: box.height,
        borderWidth: 0.6,
        borderColor: GUIDE,
      });
    }
    drawRecord(page, options.template, options.layout, record, facesById, box);
  });

  if (pages.length === 0) ensurePage(0);
  const saved = await doc.save();
  return saved.slice();
}

function drawRecord(
  page: PDFPage,
  template: Template,
  layout: Layout,
  record: Record<string, string>,
  facesById: Record<string, Record<Face, PDFFont>>,
  box: { x: number; y: number; width: number; height: number },
): void {
  const fitted = fitLabel({ template, layout, record, facesById });
  const content = contentBox(template, layout.paddingIn);
  const contentLeft = box.x + content.pad;
  const contentTop = box.y + box.height - content.pad;
  const contentBottom = box.y + content.pad;
  const contentW = content.width;
  const contentH = content.height;
  const textH = blockHeight(
    fitted.lines.map((line) => line.fontSize),
    layout.lineSpacing,
  );
  const iconBlock = fitted.iconPt > 0 ? fitted.iconPt + ICON_GAP_PT : 0;
  const total = textH + iconBlock;
  let stackTop = contentTop;
  if (layout.valign === 'middle') stackTop = contentTop - (contentH - total) / 2;
  if (layout.valign === 'bottom') stackTop = contentBottom + total;

  if (fitted.icon !== 'none' && fitted.iconPt > 0) {
    const left = contentLeft + (contentW - fitted.iconPt) / 2;
    drawMark(page, fitted.icon, left, stackTop, fitted.iconPt);
  }

  let cursor = stackTop - iconBlock;
  for (const line of fitted.lines) {
    const face = faceFor(facesById[line.fontId] ?? facesById[layout.fontId], line);
    const lineBox = line.fontSize * layout.lineSpacing;
    const ascent = face.heightAtSize(line.fontSize, { descender: false });
    const em = face.heightAtSize(line.fontSize);
    const extra = Math.max(0, lineBox - em);
    const baseline = cursor - extra / 2 - ascent;
    const width = face.widthOfTextAtSize(line.text, line.fontSize);
    let x = contentLeft;
    if (layout.align === 'center') x = contentLeft + (contentW - width) / 2;
    if (layout.align === 'right') x = contentLeft + contentW - width;
    try {
      page.drawText(line.text, { x, y: baseline, size: line.fontSize, font: face, color: inkColor(line.color) });
    } catch {
      // A character this typeface can’t draw is skipped rather than failing the sheet.
    }
    cursor -= lineBox;
  }
}

export async function buildAlignmentPdf(template: Template): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(`Merry Labels test ${template.id}`);
  doc.setCreator('Merry Labels');
  doc.setProducer('Merry Labels');
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const page = doc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  page.setCropBox(0, 0, PAGE_WIDTH, PAGE_HEIGHT);
  page.setTrimBox(0, 0, PAGE_WIDTH, PAGE_HEIGHT);

  if (template.topIn >= 0.4) {
    drawCentered(page, `Merry Labels test · ${template.id} · print at 100% (Actual size)`, font, 9, PAGE_HEIGHT - 16);
  }
  if (bottomMarginIn(template) >= 0.35) {
    drawCentered(page, 'Hold this page up to a sheet of labels. Each box should sit on a label.', font, 8, 14);
  }

  const count = perSheet(template);
  for (let index = 0; index < count; index += 1) {
    const box = labelBoxPoints(template, index);
    page.drawRectangle({
      x: box.x,
      y: box.y,
      width: box.width,
      height: box.height,
      borderWidth: 0.6,
      borderColor: GUIDE,
    });
    const tick = Math.min(6, box.width / 5, box.height / 5);
    const midX = box.x + box.width / 2;
    const midY = box.y + box.height / 2;
    page.drawLine({ start: { x: midX, y: box.y + box.height }, end: { x: midX, y: box.y + box.height - tick }, thickness: 0.4, color: GUIDE });
    page.drawLine({ start: { x: midX, y: box.y }, end: { x: midX, y: box.y + tick }, thickness: 0.4, color: GUIDE });
    page.drawLine({ start: { x: box.x, y: midY }, end: { x: box.x + tick, y: midY }, thickness: 0.4, color: GUIDE });
    page.drawLine({ start: { x: box.x + box.width, y: midY }, end: { x: box.x + box.width - tick, y: midY }, thickness: 0.4, color: GUIDE });

    const label = String(index + 1);
    const size = Math.min(9, box.height * 0.45);
    const width = font.widthOfTextAtSize(label, size);
    page.drawText(label, {
      x: box.x + (box.width - width) / 2,
      y: box.y + (box.height - size) / 2,
      size,
      font,
      color: INK,
    });
  }

  const saved = await doc.save();
  return saved.slice();
}

function drawCentered(page: PDFPage, text: string, font: PDFFont, size: number, y: number): void {
  let used = size;
  let width = font.widthOfTextAtSize(text, used);
  while (width > PAGE_WIDTH - 36 && used > 6) {
    used -= 0.5;
    width = font.widthOfTextAtSize(text, used);
  }
  page.drawText(text, {
    x: (PAGE_WIDTH - width) / 2,
    y,
    size: used,
    font,
    color: INK,
  });
}
