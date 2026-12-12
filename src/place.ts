import type { Template } from './templates';

export const PAGE_WIDTH = 8.5 * 72;
export const PAGE_HEIGHT = 11 * 72;

export function bottomMarginIn(template: Template): number {
  return 11 - template.topIn - (template.rows - 1) * template.vPitchIn - template.heightIn;
}

/** Label rectangle in PDF points. Origin is the bottom-left of the page. */
export function labelBoxPoints(template: Template, indexOnPage: number): { x: number; y: number; width: number; height: number } {
  const col = indexOnPage % template.columns;
  const row = Math.floor(indexOnPage / template.columns);
  const width = template.widthIn * 72;
  const height = template.heightIn * 72;
  const x = (template.sideIn + col * template.hPitchIn) * 72;
  const yFromTop = (template.topIn + row * template.vPitchIn) * 72;
  const y = PAGE_HEIGHT - yFromTop - height;
  return { x, y, width, height };
}

export function placements(count: number, perSheet: number, startAt: number): Array<{ page: number; index: number }> {
  if (startAt < 1 || startAt > perSheet) {
    throw new Error('The starting label has to be on the first sheet.');
  }
  const out: Array<{ page: number; index: number }> = [];
  for (let i = 0; i < count; i += 1) {
    const slot = startAt - 1 + i;
    out.push({ page: Math.floor(slot / perSheet), index: slot % perSheet });
  }
  return out;
}

export function sheetCount(count: number, perSheet: number, startAt: number): number {
  if (count <= 0) return 0;
  const placed = placements(count, perSheet, startAt);
  return placed[placed.length - 1].page + 1;
}
