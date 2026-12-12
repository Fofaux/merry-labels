import { describe, expect, it } from 'vitest';
import { getTemplate, sizeLine, TEMPLATES } from '../../src/templates';
import { bottomMarginIn } from '../../src/place';

/**
 * Independent of src/templates.ts. These are the Avery fractions the PDF
 * must hit. See the comment at the top of templates.ts for the sources.
 */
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

describe('Avery sheet geometry', () => {
  it('covers every template the app offers', () => {
    expect(TEMPLATES.map((template) => template.id).sort()).toEqual(SPECS.map((spec) => spec.id).sort());
  });

  it.each(SPECS)('$id matches the published fractions and tiles US Letter', (spec) => {
    const template = getTemplate(spec.id);
    expect(template.heightIn).toBeCloseTo(spec.heightIn, 8);
    expect(template.widthIn).toBeCloseTo(spec.widthIn, 8);
    expect(template.columns).toBe(spec.columns);
    expect(template.rows).toBe(spec.rows);
    expect(template.topIn).toBeCloseTo(spec.topIn, 8);
    expect(template.sideIn).toBeCloseTo(spec.sideIn, 8);
    expect(template.hPitchIn).toBeCloseTo(spec.hPitchIn, 8);
    expect(template.vPitchIn).toBeCloseTo(spec.vPitchIn, 8);

    const right = 8.5 - template.sideIn - (template.columns - 1) * template.hPitchIn - template.widthIn;
    const bottom = bottomMarginIn(template);
    expect(right).toBeCloseTo(template.sideIn, 6);
    expect(bottom).toBeCloseTo(template.topIn, 6);
    expect(template.hPitchIn + 1e-9).toBeGreaterThanOrEqual(template.widthIn);
    expect(template.vPitchIn + 1e-9).toBeGreaterThanOrEqual(template.heightIn);
  });

  it('shows inches with millimetres for the common address label', () => {
    expect(sizeLine(getTemplate('5160'))).toBe('1″ tall × 2⅝″ wide (25.4 × 66.7 mm)');
    expect(sizeLine(getTemplate('5162'))).toBe('1⅓″ tall × 4″ wide (33.9 × 101.6 mm)');
    expect(sizeLine(getTemplate('5167'))).toBe('½″ tall × 1¾″ wide (12.7 × 44.5 mm)');
    expect(sizeLine(getTemplate('5195'))).toBe('⅔″ tall × 1¾″ wide (16.9 × 44.5 mm)');
    expect(sizeLine(getTemplate('5395'))).toBe('2⅓″ tall × 3⅜″ wide (59.3 × 85.7 mm)');
    expect(sizeLine(getTemplate('22805'))).toBe('1½″ tall × 1½″ wide (38.1 × 38.1 mm)');
  });

  it('finds inkjet twins by their own numbers', () => {
    expect(getTemplate('8160').id).toBe('5160');
    expect(getTemplate('18160').id).toBe('5160');
    expect(getTemplate('8167').id).toBe('5167');
    expect(getTemplate('8195').id).toBe('5195');
    expect(getTemplate('8395').id).toBe('5395');
  });
});
